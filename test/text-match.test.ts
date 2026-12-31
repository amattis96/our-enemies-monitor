import { describe, expect, it } from "vitest";
import { matchesWords, queryWords } from "../src/site/text-match.ts";

const finds = (query: string, text: string) => matchesWords(text, queryWords(query));

describe("free-text matching", () => {
  it("finds the words in any order, without accents and in the other number", () => {
    expect(finds("cavi Baltico", "Nel mar Baltico due cavi danneggiati")).toBe(true);
    expect(finds("droni in Polonia", "Un drone sulla Polonia")).toBe(true);
    expect(finds("l'attività", "Attivita di influenza")).toBe(true);
    expect(finds("cavi Baltico", "Cavi nel Mar Rosso")).toBe(false);
  });

  it("looks for short words at the start of a word and keeps codes whole", () => {
    expect(finds("UE", "Sanzioni della UE")).toBe(true);
    expect(finds("UE", "Danneggiati due cavi")).toBe(false);
    expect(finds("EXT-044", "EXT-045 altro")).toBe(false);
  });

  it("treats a blank query as no filter and never breaks on symbols", () => {
    expect(queryWords("  ")).toEqual([]);
    expect(finds("", "testo")).toBe(true);
    expect(finds("(a+", "a+ (b)")).toBe(true);
  });
});
