import { type ArticleFile, articleHashes, splitFrontMatter } from "../../src/pipeline/articles.ts";

type Options = {
  status?: string;
  notes?: string[];
  verdict?: string;
  evidence?: string;
  alternative?: string | null;
  verifier?: string | null;
  fingerprint?: string;
  updated?: string | null;
  body?: string;
  englishValues?: string;
  /** Extra YAML of the measure and of the policy block, Italian then English. */
  measure?: [string, string];
  policy?: [string, string];
};

const figure = (title: string, names: string, values: string) =>
  `\`\`\`chart\ntype: bar\ntitle: ${title}\nunit: TWh\nsources: [R1]\nx: ${names}\nseries: [{ name: s, values: ${values} }]\n\`\`\``;

/** The two files of a small but complete dossier, with hashes already right. */
export function policyFiles(options: Options = {}): ArticleFile[] {
  const {
    status = "needs_review",
    notes = [],
    verdict = "likely_harm",
    evidence = "[R1, R2]",
    alternative = "Alternativa",
    verifier = null,
    fingerprint = "0".repeat(64),
    updated = null,
    body = "Testo [R1].",
    englishValues = "[10, 20]",
    measure = ["", ""],
    policy = ["", ""],
  } = options;
  const verification = verifier
    ? `{ author: anthropic/claude-opus-5-6, verifier: ${verifier}, date: "2026-12-03", fingerprint: "${fingerprint}", basis: "Riaperte le due fonti e ricalcolate le cifre.", limits: "Nessun accesso ai microdati." }`
    : "null";
  const it = `---
id: POL-0001
lang: it
fixture: false
title: Una misura di prova
summary: Una frase sola.
date: "2026-12-01"
updated: ${JSON.stringify(updated)}
generated_by: { kind: ai, tool: test, run_date: null }
links: { events: [], entities: [], relationships: [], hypotheses: [] }
references:
  - { url: "https://one.example/a", title: Uno, publisher: Primo Istituto, published: "2025", accessed: "2026-12-01" }
  - { url: "https://two.example/b", title: Due, publisher: Seconda Agenzia, published: "2025", accessed: "2026-12-01" }
policy:
  commissioned: "2026-12-01"
  request: Una richiesta
  question: Una domanda?
  refutation: [Un risultato contrario]
  measures:
    - { measure: Misura, goal: Obiettivo, reason: "Motivo [R1]", objection: Obiezione, alternative: ${JSON.stringify(alternative)}, verdict: ${verdict}, evidence: ${evidence}${measure[0]} }
  foreign_gain: null${policy[0]}
  verification: ${verification}
review: { status: ${status}, notes: ${JSON.stringify(notes)} }
---
## Dati

${body}

${figure("Produzione", "[Francia, Italia]", "[10, 20]")}
`;
  const english = (source: string, target: string) => `---
id: POL-0001
lang: en
title: A test measure
summary: One sentence.
policy:
  request: A request
  question: A question?
  refutation: [A contrary finding]
  measures:
    - { measure: Measure, goal: Goal, reason: "Reason [R1]", objection: Objection, alternative: ${alternative === null ? "null" : "Alternative"}${measure[1]} }
  foreign_gain: null${policy[1]}
translation: { status: machine, source_hash: "${source}", target_hash: "${target}" }
---
## Data

Text [R1].

${figure("Output", "[France, Italy]", englishValues)}
`;
  const [a, b] = [splitFrontMatter(it), splitFrontMatter(english("0".repeat(16), "0".repeat(16)))];
  const hashes = articleHashes(
    { ...(a?.data as Parameters<typeof articleHashes>[0]), body: a?.body ?? "" },
    { ...(b?.data as Parameters<typeof articleHashes>[1]), body: b?.body ?? "" },
  );
  return [
    { path: "content/articles/POL-0001.it.md", text: it },
    {
      path: "content/articles/POL-0001.en.md",
      text: english(hashes.source_hash, hashes.target_hash),
    },
  ];
}
