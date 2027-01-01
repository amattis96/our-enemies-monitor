/**
 * Free-text matching shared by the MCP search and the site timeline: every
 * word must appear, in any order. Matching the whole phrase made «cavi
 * Baltico» return nothing while «cavi» and «Baltico» both had results.
 */

const SMALL_WORDS = new Set(
  "a al alla alle ai agli da dal dalla dalle dei degli del della delle di e ed i il in la le lo gli nel nella nelle nei o per su sul sulla sulle tra fra un una con and at by for from of on or the to with".split(
    " ",
  ),
);

/** Lowercase without accents, with straight apostrophes. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’`]/g, "'").toLowerCase();
}

/** `droni` also finds `drone`: a long plain word loses its last vowel. Codes stay whole. */
function stem(word: string): string {
  return /^[a-z]{5,}$/.test(word) ? word.replace(/[aeio]$/, "") : word;
}

/** The words to look for; empty when the query is blank. */
export function queryWords(query: string): string[] {
  const words = fold(query)
    .split(/[\s,;:"«»()]+/)
    .map((w) => w.replace(/^(?:[a-z]{1,5})'(?=[a-z])/, "").replace(/^'+|[.'?!]+$/g, ""))
    .filter((w) => w !== "");
  const telling = words.filter((w) => !SMALL_WORDS.has(w));
  return [...new Set((telling.length > 0 ? telling : words).map(stem))];
}

/**
 * How many words of the query the text contains. A short word must begin a
 * word of the text, so «UE» is not found inside «due».
 */
export function countWords(text: string, words: readonly string[]): number {
  const hay = fold(text);
  return words.filter((word) =>
    word.length > 3
      ? hay.includes(word)
      : new RegExp(`(?<![a-z0-9])${word.replace(/[^a-z0-9]/g, "\\$&")}`).test(hay),
  ).length;
}

export function matchesWords(text: string, words: readonly string[]): boolean {
  return countWords(text, words) === words.length;
}
