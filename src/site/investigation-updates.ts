import type { InvestigationUpdate } from "../editorial/investigation-updates.ts";

/** What a review is, next to every review shown. */
export const UPDATES_NOTICE = {
  it: "La domanda, il limite attuale e le prove necessarie della scheda restano quelli originali. I riesami sono datati e raccontano che cosa hanno aggiunto le fonti successive. Non cambiano lo stato dell'ipotesi, che resta aperta (E5).",
  en: "The question, current limit and evidence needed in the record keep their original wording. The reviews are dated and tell what later sources added. They do not change the status of the hypothesis, which stays open (E5).",
} as const;

/** Text version of the same section; empty when no review is public. */
export function updatesMarkdown(updates: readonly InvestigationUpdate[]): string[] {
  if (updates.length === 0) return [];
  const list = (title: string, items: InvestigationUpdate["new_evidence"]) =>
    items.length === 0
      ? []
      : [
          `#### ${title}`,
          "",
          ...items.flatMap((s) => [
            `- **it**: ${s.text.it}`,
            `- **en**: ${s.text.en}`,
            `  - Sources: ${s.sources.join(", ")}`,
            ...(s.events.length > 0 ? [`  - Events: ${s.events.join(", ")}`] : []),
          ]),
          "",
        ];
  return [
    "## Investigation Updates",
    "",
    UPDATES_NOTICE.en,
    "",
    ...updates.flatMap((u) => [
      `### ${u.date}`,
      "",
      `- **it**: ${u.summary.it}`,
      `- **en**: ${u.summary.en}`,
      `- **Review**: AI verification, not a human approval. Written by ${u.proposed_by}, verified by ${u.verification?.by} on ${u.verification?.on}.`,
      "",
      ...list("New evidence", u.new_evidence),
      ...list("Counterevidence", u.counterevidence),
      "#### What remains to be proven",
      "",
      ...u.limits.flatMap((l) => [`- **it**: ${l.it}`, `- **en**: ${l.en}`]),
      "",
    ]),
  ];
}
