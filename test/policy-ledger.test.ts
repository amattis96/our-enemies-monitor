import { describe, expect, it } from "vitest";
import {
  absoluteClaims,
  type Block,
  calculate,
  dossierBlocks,
  type LedgerRow,
  languageDifferences,
  ledgerProblems,
  numbersIn,
  parseLedger,
  recheckScope,
} from "../src/pipeline/policy-ledger.ts";
import { policyFiles } from "./helpers/policy-dossier.ts";

const italian = (body: string, edit: Parameters<typeof policyFiles>[0] = {}) =>
  policyFiles({ ...edit, body })[0]?.text ?? "";
const row = (edit: Partial<LedgerRow> = {}): LedgerRow => ({
  ref: "R1",
  claim: "Una cifra",
  values: [],
  unit: null,
  period: "2050",
  scope: "Solo questa misura",
  where: "p. 41",
  passage: "Riga della tabella",
  read: "full",
  against: "nothing found",
  calc: null,
  check: null,
  ...edit,
});
const both = [row(), row({ ref: "R2" })];

describe("evidence register of a policy dossier", () => {
  it("reads numbers as each language writes them, without years, codes and law numbers", () => {
    expect(numbersIn("Nel 2050 1.064,5 milioni e -2,9% [R12], p. 43, legge 335", "it")).toEqual([
      1064.5, 2.9,
    ]);
    expect(numbersIn("1,064.5 million in 2050, law 21 [R3]", "en")).toEqual([1064.5]);
    expect(numbersIn("294.2 billion", "en")).toEqual([294.2]);
  });

  it("calculates plain arithmetic and nothing else", () => {
    expect(calculate("(39739 - 477654 * 0.06) * 0.1")).toBeCloseTo(1107.976);
    expect(calculate("1476 - 153")).toBe(1323);
    for (const wrong of ["", "2 +", "(1", "1 / 0", "process.exit()", "2 ** 3"])
      expect(calculate(wrong), wrong).toBeNull();
  });

  it("asks for scope, period and what the same document says against the claim", () => {
    const { rows, problems } = parseLedger(
      `- { ref: R1, claim: Una cifra, values: [1], where: p. 1, passage: Testo, read: full }`,
    );
    expect(rows).toEqual([]);
    for (const field of ["period", "scope", "against"])
      expect(problems.join("\n")).toContain(`row 1: ${field}`);
    expect(parseLedger("a: [").problems[0]).toContain("invalid YAML");
    expect(parseLedger("").problems).toHaveLength(1);
  });

  it("finds a figure that no row of its own references supports", () => {
    const file = italian("Lo Stato trasferisce oltre 100 miliardi [R1].");
    expect(ledgerProblems(file, both).join()).toContain("no row of R1 has 100");
    const exact = (ref: string) => [...both, row({ ref, values: [99.315] })];
    expect(ledgerProblems(file, exact("R1")).join()).toContain("has 100");
    const right = italian("Lo Stato trasferisce circa 99,3 miliardi [R1].");
    expect(ledgerProblems(right, exact("R1"))).toEqual([]);
    expect(ledgerProblems(right, exact("R2")).join()).toContain("no row of R1 has 99.3");
  });

  it("finds a sum that does not add up", () => {
    const sum = (value: number) => [
      ...both,
      row({ ref: null, values: [value], calc: "1476 - 153" }),
    ];
    expect(ledgerProblems(italian("Testo [R1]."), sum(1323))).toEqual([]);
    expect(ledgerProblems(italian("Testo [R1]."), sum(1332)).join()).toContain("= 1323, not 1332");
  });

  it("wants the evidence of a verdict in the register, and one source read in full", () => {
    const problems = ledgerProblems(italian("Testo."), [row({ read: "summary" })]).join("\n");
    expect(problems).toContain("card 1: no row for R2");
    expect(problems).toContain("card 1: no evidence of the verdict was opened in full");
  });

  it("does not call a register verified when a row was skipped or failed", () => {
    const verified = (check: LedgerRow["check"]) =>
      ledgerProblems(italian("Testo."), [row({ check }), row({ ref: "R2", check: "held" })], {
        verified: true,
      }).join();
    expect(verified(null)).toContain("not checked by the verifier");
    expect(verified("failed")).toContain("failed the check");
    expect(verified("held")).toBe("");
    expect(verified("blocked")).toBe("");
  });

  it("shows where the two languages cite or count differently", () => {
    const [it, en] = policyFiles({ body: "Sono 1.064,5 milioni [R1]." });
    const blocks = [
      dossierBlocks(it?.text ?? "", "it"),
      dossierBlocks((en?.text ?? "").replace("Text [R1].", "They are 1,064.5 million [R2]."), "en"),
    ] as const;
    expect(languageDifferences(...blocks)).toEqual(["«Dati», block 1: references R1 / R2"]);
  });

  it("lists sentences that claim more than a search can show", () => {
    const file = italian("Costa 2 miliardi. È l’unica stima. Non abbiamo trovato altro.");
    expect(absoluteClaims(dossierBlocks(file, "it"))).toEqual([
      "«Dati», block 1: È l’unica stima.",
    ]);
  });

  it("limits the recheck to what changed and to what repeats its figures", () => {
    const blocks = (first: string): Block[] =>
      dossierBlocks(
        italian(`${first}\n\nIl deficit sale di 3,8 punti [R1].\n\nAltro: 12 posti [R2].`),
        "it",
      );
    const { changed, related } = recheckScope(
      blocks("Perdono tutti: 3,8 punti [R1]."),
      blocks("Perdono i nati dal 1983 [R1]."),
    );
    expect(changed.map((c) => c.slice(0, 1))).toEqual(["+", "-"]);
    // The old figure survives elsewhere: this is the place a correction forgets.
    expect(related).toEqual(["«Dati», block 2: Il deficit sale di 3,8 punti [R1]."]);
    expect(recheckScope(blocks("Uguale."), blocks("Uguale."))).toEqual({
      changed: [],
      related: [],
    });
  });
});
