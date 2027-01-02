/**
 * Browser side of PodcastCard.astro. One audio element serves the play button,
 * the landscape (podcast-ridges.ts), the range input and, when the reader
 * prefers it, the browser's own controls (kept in localStorage).
 *
 * Before the first play the card rests like a cover: mountain in the middle,
 * marked ridge whole. Then the mountain stands where the listener is, and the
 * marked ridge is coloured up to there. It moves only while the sound plays and
 * the card is on screen; with reduced motion it only follows the position.
 *
 * A listener who comes back finds the place where they stopped (podcast-resume.ts).
 * Nothing starts or loads by itself: the sound moves there once its length is known.
 */

import { podcastResume } from "./podcast-resume.ts";
import { RIDGE_INSET, type RidgeView, ridgeArea, ridgeLine } from "./podcast-ridges.ts";
import { swapIcon } from "./swap-icon.ts";

const STORAGE_KEY = "oem-podcast-player";
const RATES = [1, 1.25, 1.5, 2] as const;
/** Seconds of the skip buttons of iOS, which writes 10 on them for every web page. */
const SYSTEM_SKIP = 10;
const FRAME_MS = 1000 / 30;

type Labels = Record<
  "play" | "resume" | "pause" | "rate" | "toNative" | "toCompact" | "error",
  string
>;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  const tail = `${pad(safe % 60)}`;
  return hours > 0 ? `${hours}:${pad(minutes)}:${tail}` : `${minutes}:${tail}`;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function startPodcastPlayers() {
  for (const root of document.querySelectorAll<HTMLElement>("[data-podcast-player]")) {
    wirePlayer(root);
  }
}

function wirePlayer(root: HTMLElement) {
  const find = <T extends Element>(name: string): T => {
    const element = root.querySelector<T>(`[data-podcast-${name}]`);
    if (!element) throw new Error(`Podcast player: missing ${name}`);
    return element;
  };
  const audio = find<HTMLAudioElement>("audio");
  const playBtn = find<HTMLButtonElement>("play");
  const toggleBtn = find<HTMLButtonElement>("toggle");
  const modeBtn = find<HTMLButtonElement>("mode");
  const rateBtn = find<HTMLButtonElement>("rate");
  const scene = find<HTMLElement>("scene");
  const range = find<HTMLInputElement>("range");
  const tip = find<HTMLElement>("tip");
  const clock = find<HTMLElement>("clock");
  const error = find<HTMLElement>("error");
  const restartBtn = find<HTMLButtonElement>("restart");
  const labels = JSON.parse(root.dataset.labels ?? "{}") as Labels;
  const fallbackDuration = Number(root.dataset.duration ?? 0);

  const duration = () =>
    Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDuration;
  const playing = () => !audio.paused && !audio.ended;
  const started = () => "started" in root.dataset;

  const resume = podcastResume(() => localStorage, root.dataset.resumeKey ?? "");
  resume.forgetOlder();
  /** Saved position that waits for the metadata of the sound. */
  let pending = resume.read(fallbackDuration);
  const position = () => pending ?? audio.currentTime;
  /** A page where nothing was played must not erase the position of another tab. */
  const save = () => {
    if (pending === null && started() && audio.readyState > 0)
      resume.save(audio.currentTime, duration());
  };
  if (pending !== null) {
    root.dataset.started = "";
    restartBtn.hidden = false;
  }

  const landscape = drawLandscape(root, scene, find<SVGSVGElement>("ridges"), {
    playing,
    /** Share already heard, or `null` before the first play. */
    ratio: () => (started() ? clamp(position() / duration(), 0, 1) : null),
  });

  const syncTime = () => {
    const total = duration();
    const now = clamp(position(), 0, total);
    const text = `${formatClock(now)} / ${formatClock(total)}`;
    if (started()) clock.textContent = text;
    range.max = String(Math.floor(total));
    range.value = String(Math.floor(now));
    range.setAttribute("aria-valuetext", text);
    landscape.update();
  };

  const syncPlay = () => {
    const on = playing();
    const start = pending === null ? labels.play : `${labels.resume} ${formatClock(pending)}`;
    playBtn.setAttribute("aria-label", on ? labels.pause : start);
    swapIcon(playBtn, on ? "ui-pause" : "ui-play");
    if (!on) delete root.dataset.waiting;
    landscape.update();
  };

  const seek = (seconds: number) => {
    root.dataset.started = "";
    pending = null;
    audio.currentTime = clamp(seconds, 0, duration());
    syncTime();
    if (!playing()) syncPlay();
  };

  const play = () => {
    error.textContent = "";
    audio.play().catch((reason: unknown) => {
      // A pause pressed before the sound arrives is not a failure.
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      fail();
    });
  };
  const fail = () => {
    delete root.dataset.waiting;
    setOpen(true);
    error.textContent = labels.error;
  };

  playBtn.addEventListener("click", () => {
    if (playing()) audio.pause();
    else play();
  });
  for (const button of root.querySelectorAll<HTMLButtonElement>("[data-podcast-skip]")) {
    button.addEventListener("click", () =>
      seek(position() + Number(button.dataset.podcastSkip ?? 0)),
    );
  }
  restartBtn.addEventListener("click", () => {
    seek(0);
    resume.clear();
    playBtn.focus();
    restartBtn.hidden = true;
  });
  range.addEventListener("input", () => seek(Number(range.value)));
  rateBtn.addEventListener("click", () => {
    const next = RATES[(RATES.indexOf(audio.playbackRate as 1) + 1) % RATES.length] ?? 1;
    audio.playbackRate = next;
  });
  audio.addEventListener("ratechange", () => {
    rateBtn.textContent = `${audio.playbackRate}×`;
    rateBtn.setAttribute("aria-label", `${labels.rate}: ${audio.playbackRate}×`);
  });

  // Pointer: aim while it is down, jump when it is lifted. A vertical swipe on
  // a phone scrolls the page, cancels the pointer and leaves the position alone.
  const ratioAt = (event: PointerEvent) => {
    const box = scene.getBoundingClientRect();
    return clamp((event.clientX - box.left - RIDGE_INSET) / (box.width - 2 * RIDGE_INSET), 0, 1);
  };
  let held: number | null = null;
  const aim = (event: PointerEvent) => {
    const ratio = ratioAt(event);
    const width = scene.clientWidth;
    scene.dataset.aiming = "";
    tip.textContent = formatClock(ratio * duration());
    const x = RIDGE_INSET + ratio * (width - 2 * RIDGE_INSET) - tip.offsetWidth / 2;
    tip.style.transform = `translateX(${clamp(x, 4, width - tip.offsetWidth - 4)}px)`;
    if (held !== null) landscape.aim(ratio);
  };
  const release = () => {
    held = null;
    delete scene.dataset.aiming;
    landscape.aim(null);
  };
  scene.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    held = event.pointerId;
    scene.setPointerCapture(event.pointerId);
    aim(event);
  });
  scene.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || held !== null) aim(event);
  });
  scene.addEventListener("pointerup", (event) => {
    if (held !== event.pointerId) return;
    const ratio = ratioAt(event);
    release();
    seek(ratio * duration());
  });
  scene.addEventListener("pointercancel", release);
  scene.addEventListener("pointerleave", () => {
    if (held === null) release();
  });

  // Title, cover and buttons of the player that the system shows outside the page.
  const describeToSystem = () => {
    if (!("mediaSession" in navigator)) return;
    const { mediaSession } = navigator;
    mediaSession.metadata = new MediaMetadata(
      JSON.parse(root.dataset.media ?? "{}") as MediaMetadataInit,
    );
    const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", play],
      ["pause", () => audio.pause()],
      ["seekbackward", (by) => seek(position() - (by.seekOffset ?? SYSTEM_SKIP))],
      ["seekforward", (by) => seek(position() + (by.seekOffset ?? SYSTEM_SKIP))],
      ["seekto", (to) => seek(to.seekTime ?? position())],
    ];
    for (const [action, handler] of actions) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // An action this browser does not know: its own button stays.
      }
    }
  };

  audio.addEventListener("play", () => {
    root.dataset.started = "";
    describeToSystem();
    window.dispatchEvent(new CustomEvent("oem:podcast-play"));
    syncPlay();
    syncTime();
  });
  audio.addEventListener("pause", () => {
    syncPlay();
    save();
  });
  audio.addEventListener("waiting", () => {
    root.dataset.waiting = "";
  });
  audio.addEventListener("playing", () => {
    delete root.dataset.waiting;
  });
  audio.addEventListener("error", fail);
  audio.addEventListener("ended", () => {
    resume.clear();
    restartBtn.hidden = true;
    syncPlay();
  });
  audio.addEventListener("loadedmetadata", () => {
    if (pending !== null) {
      // The real length decides: a position too close to the end starts again.
      const at = resume.read(duration());
      pending = null;
      if (at !== null) audio.currentTime = at;
      else restartBtn.hidden = true;
    }
    syncPlay();
    syncTime();
  });
  audio.addEventListener("timeupdate", () => {
    syncTime();
    if (playing() && resume.due()) save();
  });
  audio.addEventListener("seeked", syncTime);
  // Phones may close a hidden page without any other event.
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
  });
  window.addEventListener("oem:tts-play", () => audio.pause());

  const setOpen = (open: boolean) => {
    root.toggleAttribute("data-open", open);
    toggleBtn.setAttribute("aria-expanded", String(open));
  };
  toggleBtn.addEventListener("click", () => setOpen(!root.hasAttribute("data-open")));

  const setNative = (native: boolean) => {
    root.toggleAttribute("data-native", native);
    // Nothing is asked of the host of the sound before the reader wants it.
    if (native) audio.preload = "metadata";
    modeBtn.textContent = native ? labels.toCompact : labels.toNative;
  };
  try {
    setNative(localStorage.getItem(STORAGE_KEY) === "native");
  } catch {}
  modeBtn.addEventListener("click", () => {
    const native = !root.hasAttribute("data-native");
    setNative(native);
    try {
      localStorage.setItem(STORAGE_KEY, native ? "native" : "compact");
    } catch {}
  });

  if (pending !== null) {
    syncPlay();
    syncTime();
  }

  const openOnHash = () => {
    if (location.hash === `#${root.id}`) setOpen(true);
  };
  openOnHash();
  window.addEventListener("hashchange", openOnHash);
}

/** Keeps the ridges, the coloured part and the needle on the right moment. */
function drawLandscape(
  root: HTMLElement,
  scene: HTMLElement,
  svg: SVGSVGElement,
  state: { playing: () => boolean; ratio: () => number | null },
) {
  const clip = svg.querySelector<SVGRectElement>("[data-podcast-clip]");
  const needle = scene.querySelector<HTMLElement>("[data-podcast-needle]");
  const rows = [...svg.querySelectorAll<SVGGElement>(".podcast-ridge")].map((group, row) => ({
    areas: [
      group.querySelector(".podcast-ridge-area"),
      ...svg.querySelectorAll(`[data-wash="${row}"]`),
    ],
    lines: group.querySelectorAll(".podcast-ridge-line, .podcast-ridge-played"),
  }));
  const peaks = JSON.parse(root.dataset.peaks ?? "[]") as number[];
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let width = 0;
  let height = 0;
  let visible = true;
  let aimed: number | null = null;
  let time = 0;
  let frame = 0;
  let last = 0;
  // Shares of the width, so that a new size needs no new animation.
  const shown = { center: 0.5, heard: 1, lift: 1 };

  const target = () => {
    const ratio = aimed ?? state.ratio();
    if (ratio === null) return { center: 0.5, heard: 1, lift: 1 };
    const inset = width > 0 ? RIDGE_INSET / width : 0;
    const at = inset + ratio * (1 - 2 * inset);
    // A slow breath, like phrases and pauses; it does not measure the sound.
    const breath = 0.86 + 0.14 * Math.sin(time * 1.7) * Math.sin(time * 0.6 + 1);
    return { center: at, heard: at, lift: state.playing() && !still.matches ? breath : 0.72 };
  };

  const draw = () => {
    if (width <= 0) return;
    const view: RidgeView = {
      width,
      height,
      center: shown.center * width,
      lift: shown.lift,
      time,
      peaks,
    };
    rows.forEach(({ areas, lines }, row) => {
      const line = ridgeLine(view, row);
      const area = ridgeArea(line, view);
      for (const path of areas) path?.setAttribute("d", area);
      for (const path of lines) path.setAttribute("d", line);
    });
    const x = shown.heard * width;
    clip?.setAttribute("width", x.toFixed(1));
    if (needle) needle.style.transform = `translateX(${x.toFixed(1)}px)`;
  };

  /** Moves towards the target; `true` when it is there. */
  const approach = (share: number) => {
    const to = target();
    let arrived = true;
    for (const key of ["center", "heard", "lift"] as const) {
      const gap = to[key] - shown[key];
      if (Math.abs(gap) < 0.0005) shown[key] = to[key];
      else {
        shown[key] += gap * share;
        arrived = false;
      }
    }
    return arrived;
  };

  const tick = (now: number) => {
    frame = 0;
    const elapsed = now - last;
    if (elapsed < FRAME_MS - 2) {
      frame = requestAnimationFrame(tick);
      return;
    }
    last = now;
    const seconds = Math.min(elapsed, 100) / 1000;
    if (state.playing()) time += seconds;
    const arrived = approach(1 - Math.exp(-seconds * (aimed === null ? 5 : 18)));
    draw();
    if (visible && (state.playing() || !arrived)) frame = requestAnimationFrame(tick);
  };

  const update = () => {
    if (still.matches) {
      approach(1);
      draw();
    } else if (visible && frame === 0) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  new ResizeObserver(() => {
    width = scene.clientWidth;
    height = scene.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.querySelector("[data-podcast-clip]")?.setAttribute("height", String(height));
    if (still.matches) approach(1);
    draw();
  }).observe(scene);
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible) update();
  }).observe(scene);

  return {
    update,
    aim: (ratio: number | null) => {
      aimed = ratio;
      update();
    },
  };
}
