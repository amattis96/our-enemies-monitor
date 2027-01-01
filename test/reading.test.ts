import { describe, expect, it } from "vitest";
import {
  isRecordCode,
  localVoice,
  readingMinutes,
  readingProgress,
  sentencesOf,
  speechText,
  wordsIn,
} from "../src/site/reading.ts";

describe("reading time", () => {
  it("counts the words of the text, not tags, source codes or loose dashes", () => {
    expect(wordsIn("<p>Una <b>prova</b> — breve [R1] [R12].</p>")).toBe(3);
    expect(readingMinutes("<p>Breve.</p>")).toBe(1);
    expect(readingMinutes(`<p>${"parola ".repeat(1100)}</p>`)).toBe(5);
  });
});

describe("reading progress", () => {
  it("goes from the first line under the header to the last line on screen", () => {
    expect(readingProgress(500, 3000, 800, 60)).toBe(0);
    expect(readingProgress(60, 2540, 800, 60)).toBe(0);
    expect(readingProgress(-810, 1670, 800, 60)).toBe(50);
    expect(readingProgress(-1680, 800, 800, 60)).toBe(100);
    // Linked records and citations follow: the text is finished all the same.
    expect(readingProgress(-3000, -520, 800, 60)).toBe(100);
  });
  it("handles a text shorter than the window", () => {
    expect(readingProgress(700, 900, 800, 60)).toBe(0);
    expect(readingProgress(300, 500, 800, 60)).toBe(100);
  });
});

describe("listening", () => {
  it("drops source codes and the brackets and spaces they leave", () => {
    expect(speechText("Accordo [R3] e voto [R6] [R7].")).toBe("Accordo e voto.");
    expect(speechText("gestito da EMA ( ,  ), dalla rete")).toBe("gestito da EMA, dalla rete");
    expect(speechText("di EMA (, HEALTH)")).toBe("di EMA (HEALTH)");
    expect(speechText("Vedi (EMA) https://example.org/a oggi")).toBe("Vedi (EMA) oggi");
    expect(speechText("Costa 1,5 miliardi.")).toBe("Costa 1,5 miliardi.");
  });
  it("tells a record code from a word written as code", () => {
    for (const code of ["EXT-082", "G-0445", "S03", "WEB-EXT-005"])
      expect(isRecordCode(code)).toBe(true);
    for (const word of ["EMA", "HEALTH", "IP/26/1798", "AboutPharma"])
      expect(isRecordCode(word)).toBe(false);
  });
  it("splits sentences without breaking decimals", () => {
    expect(sentencesOf("Vale 1.100 tonnellate. Poi basta!", "it")).toEqual([
      "Vale 1.100 tonnellate.",
      "Poi basta!",
    ]);
  });
  it("never picks a remote voice", () => {
    const remote = { lang: "it-IT", localService: false, default: true };
    const swiss = { lang: "it-CH", localService: true, default: false };
    const italian = { lang: "it_IT", localService: true, default: false };
    expect(localVoice([remote], "it")).toBeUndefined();
    expect(localVoice([remote, swiss, italian], "it")).toBe(italian);
    expect(localVoice([italian], "en")).toBeUndefined();
  });
});
