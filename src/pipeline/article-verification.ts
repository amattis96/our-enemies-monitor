import {
  type ArticleReference,
  hasAiVerificationNote,
  type ReleaseNote,
  releaseNote,
  type Source,
} from "../model/index.ts";
import { independentSources } from "./source-independence.ts";

type VerifiedArticle = {
  id: string;
  references: readonly ArticleReference[];
  review: { notes: readonly string[] };
};

/** Reference `R<n>` of the note, as a source record: registered, or built from its URL. */
function referencedSource(
  article: VerifiedArticle,
  code: string,
  sources: ReadonlyMap<string, Source>,
): Source | null {
  const reference = article.references[Number(/^R([1-9]\d?)$/.exec(code)?.[1] ?? 0) - 1];
  if (!reference) return null;
  if ("source" in reference) return sources.get(reference.source) ?? null;
  const registered = [...sources.values()].find((s) => s.urls.includes(reference.url));
  return (
    registered ?? {
      id: reference.url,
      type: "external_reference",
      title: { it: reference.title },
      publisher: reference.publisher,
      files: [],
      urls: [reference.url],
      cited_in: [],
      review: { status: "needs_review", notes: [] },
      provenance: [],
    }
  );
}

function independentReferences(
  article: VerifiedArticle,
  note: ReleaseNote,
  sources: readonly Source[],
): boolean {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const primary = referencedSource(article, note.primary, byId);
  const other = referencedSource(article, note.crosscheck, byId);
  const url = primary?.urls.find((u) => u.startsWith("https://"));
  return !!primary && !!other && !!url && independentSources(primary, other, url, byId);
}

/** The article carries the Task C note, or a two-provider note backed by two independent references. */
export function aiArticleVerified(article: VerifiedArticle, sources: readonly Source[]): boolean {
  if (hasAiVerificationNote(article.review.notes)) return true;
  const note = releaseNote(article);
  return note !== null && independentReferences(article, note, sources);
}
