import type { Language } from "../../../src/model/index.ts";
import {
  isRecordCode,
  localVoice,
  readingProgress,
  sentencesOf,
  speechText,
  TEXT_SIZES,
} from "../../../src/site/reading.ts";

/** Browser side of ReadingTools.astro: progress, text size, share, listening. */

/** The text of an article or of a dossier, without hero, sources and linked records. */
const TEXT = ".answer, .verdicts, .foreign-gain, .article > .article-body";
const OPENING = ".article-title, .article-dek, .dossier-hero h1, .dossier-dek";
/** Parts of the text that make no sense when spoken. */
const SILENT =
  "table, .table-wrap, figure, .figure, pre, button, svg, .cite, .verdict-tally, .sr-only, [aria-hidden='true']";
const BLOCKS = "h1, h2, h3, h4, p, li, blockquote, dt, dd, .verdict > summary";

type Words = Record<
  "listen" | "pause" | "resume" | "failed" | "size" | "copied" | "copyFailed" | "copy" | "progress",
  string
>;
type Sentence = { block: HTMLElement; text: string; lang: string };

const all = <T extends HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];
const fill = (template: string, n: number) => template.replace("{n}", String(n));

export function startReadingTools() {
  const tools = document.querySelector<HTMLElement>("[data-reading-tools]");
  if (!tools) return;
  const words = JSON.parse(tools.dataset.text ?? "{}") as Words;
  const status = tools.querySelector<HTMLElement>("[data-reading-status]");
  const say = (message: string) => {
    if (status) status.textContent = message;
  };
  progress(words);
  textSize(tools, words, say);
  share(tools, words, say);
  listen(tools, words, say);
}

/** A line on the lower edge of the site header and the number inside it: nothing covers the text. */
function progress(words: Words) {
  const header = document.querySelector<HTMLElement>(".site-header");
  const line = document.querySelector<HTMLElement>("[data-reading-progress]");
  const number = document.querySelector<HTMLElement>("[data-reading-percent]");
  const first = document.querySelector(TEXT);
  const last = all(TEXT).at(-1);
  if (!header || !line || !number || !first || !last) return;
  header.append(line);
  header.querySelector(".site-tools")?.prepend(number);
  let frame = 0;
  const update = () => {
    frame = 0;
    const value = readingProgress(
      first.getBoundingClientRect().top,
      last.getBoundingClientRect().bottom,
      window.innerHeight,
      header.offsetHeight,
    );
    line.hidden = number.hidden = value === 0;
    line.style.setProperty("--read", String(value / 100));
    line.setAttribute("aria-valuenow", String(value));
    line.setAttribute("aria-valuetext", fill(words.progress, value));
    number.textContent = `${value}%`;
  };
  const later = () => {
    if (frame === 0) frame = requestAnimationFrame(update);
  };
  addEventListener("scroll", later, { passive: true });
  addEventListener("resize", later);
  // Opening a detail or enlarging the text changes the length.
  new ResizeObserver(later).observe(document.body);
  update();
}

function textSize(tools: HTMLElement, words: Words, say: (message: string) => void) {
  const group = tools.querySelector<HTMLElement>("[data-text-size]");
  if (!group) return;
  const root = document.documentElement;
  const buttons = [...group.querySelectorAll<HTMLButtonElement>("[data-size-step]")];
  const now = () =>
    Math.max(
      0,
      TEXT_SIZES.findIndex((s) => String(s) === root.style.getPropertyValue("--reading-scale")),
    );
  const target = (button: HTMLButtonElement) => TEXT_SIZES[now() + Number(button.dataset.sizeStep)];
  const sync = () => {
    for (const b of buttons) b.setAttribute("aria-disabled", String(target(b) === undefined));
  };
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const size = target(button);
      if (size === undefined) return;
      root.style.setProperty("--reading-scale", String(size));
      try {
        if (size === 1) localStorage.removeItem("oem-text-size");
        else localStorage.setItem("oem-text-size", String(size));
      } catch {
        // Storage unavailable: the size lasts for this page only.
      }
      say(fill(words.size, Math.round(size * 100)));
      sync();
    });
  }
  sync();
  group.hidden = false;
}

/** The share sheet of the system where the browser has one, else the link in the clipboard. */
function share(tools: HTMLElement, words: Words, say: (message: string) => void) {
  const button = tools.querySelector<HTMLButtonElement>("[data-share]");
  const label = button?.querySelector<HTMLElement>("[data-share-label]");
  if (!button || !label) return;
  const data = { title: button.dataset.title ?? document.title, url: button.dataset.url ?? "" };
  const native = typeof navigator.share === "function" && (navigator.canShare?.(data) ?? true);
  if (!native && !navigator.clipboard) return;
  if (!native) label.textContent = words.copy;
  const rest = label.textContent;
  let timer = 0;
  const copy = async () => {
    let message = words.copied;
    try {
      await navigator.clipboard.writeText(data.url);
    } catch {
      message = words.copyFailed;
    }
    label.textContent = message;
    say(message);
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      label.textContent = rest;
      say("");
    }, 2500);
  };
  button.addEventListener("click", async () => {
    if (!native) return copy();
    try {
      await navigator.share(data);
    } catch (error) {
      // Closing the sheet is a choice, not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  });
  button.hidden = false;
}

/** Own text of a block, without nested blocks, codes, tables and charts. */
function spoken(block: HTMLElement): string {
  const copy = block.cloneNode(true) as HTMLElement;
  for (const code of copy.querySelectorAll("code"))
    if (isRecordCode(code.textContent ?? "")) code.remove();
  for (const part of copy.querySelectorAll(`${SILENT}, ${BLOCKS}, ul, ol`)) part.remove();
  // A verdict follows its measure without punctuation: a pause, when spoken.
  for (const verdict of copy.querySelectorAll(".verdict-name"))
    verdict.replaceWith(`. ${verdict.textContent?.trim()}. `);
  return speechText(copy.textContent ?? "");
}

/** What is open on the page, in reading order. Closed details stay silent. */
function sentences(): Sentence[] {
  const blocks = [
    ...all(OPENING),
    ...all(TEXT).flatMap((region) => [...region.querySelectorAll<HTMLElement>(BLOCKS)]),
  ];
  return blocks.flatMap((block) => {
    if (block.closest(SILENT)) return [];
    const closed = block.closest("details:not([open])");
    if (closed && !(block.parentElement === closed && block.matches(".verdict > summary")))
      return [];
    // «Sources» with codes only: neither the label nor the codes.
    const value = block.matches("dt") ? block.nextElementSibling : null;
    if (value instanceof HTMLElement && !spoken(value) && !value.querySelector(BLOCKS)) return [];
    const lang = block.closest<HTMLElement>("[lang]")?.lang === "en" ? "en" : "it";
    return sentencesOf(spoken(block), lang as Language).map((text) => ({ block, text, lang }));
  });
}

/**
 * Listening with the speech synthesis of the browser, only through voices it
 * declares local. Pause stops and remembers the sentence: `pause()` of the
 * browser does not work on Android.
 */
function listen(tools: HTMLElement, words: Words, say: (message: string) => void) {
  const synth = window.speechSynthesis;
  const bar = document.querySelector<HTMLElement>("[data-listen-bar]");
  const main = tools.querySelector<HTMLButtonElement>("[data-listen]");
  if (!synth || typeof SpeechSynthesisUtterance !== "function" || !bar || !main) return;
  const toggles = all<HTMLButtonElement>("[data-listen]");
  const stops = all<HTMLButtonElement>("[data-listen-stop]");
  // Kept here: a browser may drop an utterance nobody refers to, and never end it.
  let current: SpeechSynthesisUtterance | null = null;
  let queue: Sentence[] = [];
  let at = 0;
  let state: "idle" | "playing" | "paused" = "idle";
  let toolsVisible = true;
  let heard = false;

  const show = () => {
    for (const toggle of toggles) {
      const label = toggle.querySelector("[data-listen-label]");
      if (label)
        label.textContent =
          state === "idle" ? words.listen : state === "playing" ? words.pause : words.resume;
      const use = toggle.querySelector("use");
      const icon = state === "idle" ? "ui-listen" : state === "playing" ? "ui-pause" : "ui-play";
      use?.setAttribute("href", (use.getAttribute("href") ?? "").replace(/#.*$/, `#${icon}`));
    }
    for (const stop of stops) stop.hidden = state === "idle";
    bar.hidden = state === "idle" || toolsVisible;
    for (const block of all("[data-speaking]")) delete block.dataset.speaking;
    const sentence = queue[at];
    if (state !== "idle" && sentence) sentence.block.dataset.speaking = "";
  };
  const silence = () => {
    current = null;
    synth.cancel();
  };
  const stop = () => {
    // The bar goes away: the focus returns to the tools, without moving the page.
    const inBar = bar.contains(document.activeElement);
    silence();
    state = "idle";
    at = 0;
    show();
    if (inBar) main.focus({ preventScroll: true });
  };
  const fail = () => {
    stop();
    say(words.failed);
    const label = main.querySelector("[data-listen-label]");
    if (label) label.textContent = words.failed;
  };
  const speak = () => {
    const sentence = queue[at];
    if (!sentence) return stop();
    const voice = localVoice(synth.getVoices(), sentence.lang);
    if (!voice) {
      at += 1;
      return speak();
    }
    const utterance = new SpeechSynthesisUtterance(sentence.text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onstart = () => {
      heard = true;
    };
    utterance.onend = () => {
      if (current !== utterance) return;
      // Some embedded browsers end at once without a sound: do not race to the last line.
      if (!heard) return fail();
      at += 1;
      speak();
    };
    utterance.onerror = () => {
      if (current === utterance) fail();
    };
    current = utterance;
    show();
    synth.speak(utterance);
  };
  const toggle = () => {
    say("");
    if (state === "playing") {
      silence();
      state = "paused";
      return show();
    }
    if (state === "idle") {
      queue = sentences();
      at = 0;
      heard = false;
    }
    state = "playing";
    window.dispatchEvent(new CustomEvent("oem:tts-play"));
    synth.cancel();
    speak();
  };

  for (const button of toggles) button.addEventListener("click", toggle);
  for (const button of stops) button.addEventListener("click", stop);
  addEventListener("oem:podcast-play", () => {
    if (state === "playing") {
      silence();
      state = "paused";
      show();
    }
  });
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || state === "idle" || event.defaultPrevented) return;
    // Escape closes an open dialog or menu first.
    if (!document.querySelector("dialog[open], .export-menu[open]")) stop();
  });
  addEventListener("pagehide", stop);
  new IntersectionObserver(
    ([entry]) => {
      toolsVisible = entry?.isIntersecting ?? true;
      show();
    },
    // Behind the site header they are out of sight too.
    { rootMargin: "-70px 0px 0px" },
  ).observe(tools);

  // Voices may arrive later. No local voice for the language of the text: no button.
  const body = document.querySelector<HTMLElement>(".article > .article-body");
  const lang = body?.closest<HTMLElement>("[lang]")?.lang === "en" ? "en" : "it";
  const offer = () => {
    main.hidden = !localVoice(synth.getVoices(), lang);
  };
  offer();
  synth.addEventListener?.("voiceschanged", offer);
}
