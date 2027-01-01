import type { Language } from "../model/index.ts";

/**
 * Pure rules of the reading tools (time, progress, listening). The page scripts
 * in `web/src/components/Reading*.astro` only connect them to the document.
 */

/** Words per minute of a reader who follows an informative text without hurry. */
const WORDS_PER_MINUTE = 220;

/** Words of rendered text. Source codes such as `[R3]` are not read as words. */
export const wordsIn = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\[R\d+\]/g, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

export const minutesOf = (words: number) => Math.round(words / WORDS_PER_MINUTE);

/** Minutes to read a rendered text: never zero. */
export const readingMinutes = (html: string) => Math.max(1, minutesOf(wordsIn(html)));

/**
 * Share of the text already read, 0 to 100. Starts when the first line reaches
 * the top of the free area and ends when the last line is on screen.
 * All positions are relative to the top of the window.
 */
export function readingProgress(
  textTop: number,
  textBottom: number,
  windowHeight: number,
  header: number,
): number {
  const distance = textBottom - textTop - (windowHeight - header);
  // A text that fits the window is read when its end is visible.
  if (distance <= 0) return textBottom <= windowHeight ? 100 : 0;
  return Math.round(Math.min(1, Math.max(0, (header - textTop) / distance)) * 100);
}

/** An ID of a record (`EXT-082`, `G-0445`, `S03`): a code to look at, not to hear. */
export const isRecordCode = (text: string) => /^(?:[A-Z]+-)*[A-Z]{1,4}-?\d{2,4}$/.test(text.trim());

/** Text as it should be spoken: no source codes, addresses or brackets left empty by them. */
export const speechText = (text: string) =>
  text
    .replace(/\[R\d+\]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\((?:[\s,;·–-]|\be\b|\band\b)*\)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\([\s,;]+/g, "(")
    .replace(/(?:\s*,)*\s+(?=[.,;:!?)])/g, "")
    .replace(/([.!?])(?:\s*\.)+/g, "$1")
    .trim();

/** One utterance per sentence: a pause resumes from the sentence, in every browser. */
export const sentencesOf = (text: string, lang: Language) =>
  [...new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)]
    .map(({ segment }) => segment.trim())
    .filter((sentence) => /[\p{L}\p{N}]/u.test(sentence));

type Voice = { lang: string; localService: boolean; default: boolean };

/**
 * The voice for a language, only among those the browser declares local: a remote
 * voice would send the text, and so what is being read, to its provider.
 */
export function localVoice<V extends Voice>(voices: readonly V[], lang: string): V | undefined {
  const regions: Record<string, string> = { it: "it-it", en: "en-gb" };
  const own = voices.filter(
    (v) => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === lang,
  );
  return (
    own.find((v) => v.default) ??
    own.find((v) => v.lang.toLowerCase().replace("_", "-") === regions[lang]) ??
    own[0]
  );
}

/** Sizes of the text, as a factor of the normal one. */
export const TEXT_SIZES = [1, 1.15, 1.3, 1.5] as const;
