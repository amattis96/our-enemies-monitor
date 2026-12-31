import { isDeepStrictEqual } from "node:util";
import { hasAiVerificationNote, isPolicyId, releaseNote } from "../model/index.ts";
import { type ArticleSide, articleIdOf, articleSide } from "./article-diff.ts";
import type { ArticleFile } from "./articles.ts";
import { releaseBatch } from "./batch-release.ts";
import type { Flag } from "./diff.ts";

const verified = (side: ArticleSide) => side.it?.front.review.status === "ai_verified";
const notesOf = (side: ArticleSide) => side.it?.front.review.notes ?? [];

/** IDs whose AI verification is new, or rests on other notes than before. */
export function releasedArticles(before: ArticleFile[], after: ArticleFile[]): string[] {
  return [...new Set(after.flatMap((f) => articleIdOf(f.path) ?? []))].filter((id) => {
    const [was, is] = [articleSide(before, id, true), articleSide(after, id)];
    return verified(is) && !(verified(was) && isDeepStrictEqual(notesOf(was), notesOf(is)));
  });
}

/** Transition rules of an article released with the two-provider note. None can be waived. */
export function articleReleaseFlags(
  branch: string,
  before: ArticleFile[],
  after: ArticleFile[],
  /** File at a commit of this branch, or null when the commit is not an ancestor of HEAD. */
  at: (sha: string, path: string) => string | null,
  withheld: (id: string) => readonly string[],
): Flag[] {
  const flags: Flag[] = [];
  const batch = releaseBatch(branch);
  for (const id of releasedArticles(before, after)) {
    const block = (message: string) =>
      flags.push({ id, message, severity: "error", waivable: false });
    const front = articleSide(after, id).it?.front;
    if (!front) continue;
    // The validator binds a dossier to its verification; here only the outcome matters.
    if (isPolicyId(id)) {
      const reasons = withheld(id);
      if (reasons.length > 0)
        block(`The released dossier would stay withheld: ${reasons.join(", ")}`);
      continue;
    }
    const taskC = hasAiVerificationNote(front.review.notes);
    if (!batch) {
      // The Task C route keeps its own rules, in diffArticles.
      if (!taskC || front.review.notes.some((n) => n.startsWith("AI-Release:")))
        block("A two-provider article release needs a programme branch");
      continue;
    }
    const note = releaseNote(front);
    if (!note || taskC || !batch.accepts(id)) {
      block("Article release requires a two-provider note and the article of this branch's list");
      continue;
    }
    const files = ["it", "en"].flatMap((lang) => {
      const path = `content/articles/${id}.${lang}.md`;
      const text = at(note.head, path);
      return text === null ? [] : [{ path, text }];
    });
    const [examined, now] = [articleSide(files, id), articleSide(after, id)];
    if (!examined.it || !examined.en || !now.en) {
      block("reviewed_head must be a commit of this branch with the Italian and English files");
      continue;
    }
    const old = examined.it.front;
    if (old.review.status !== "needs_review") {
      block("The examined version must be a needs_review draft");
      continue;
    }
    const expected = {
      ...old,
      review: {
        ...old.review,
        status: "ai_verified",
        notes: [...old.review.notes, front.review.notes.at(-1)],
      },
    };
    if (
      !isDeepStrictEqual(front, expected) ||
      examined.it.body !== now.it?.body ||
      examined.en.text !== now.en.text
    ) {
      block("The article differs from the examined commit beyond its status and note");
      continue;
    }
    const reasons = withheld(id);
    if (reasons.length > 0)
      block(`The released article would stay withheld: ${reasons.join(", ")}`);
  }
  return flags;
}
