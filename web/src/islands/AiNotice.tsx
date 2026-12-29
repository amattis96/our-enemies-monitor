import type { Language, Relationship } from "../../../src/model/index.ts";
import { REVIEW_STATUS_LABELS } from "../../../src/site/format.ts";
import { REVIEW_ICON } from "../../../src/site/visual.ts";

/** Island version of AiNotice.astro: the label of a relationship verified by AI alone. */
export function AiNotice({
  status,
  lang,
  sprite,
}: {
  status?: Relationship["review"]["status"] | undefined;
  lang: Language;
  sprite: string;
}) {
  if (status !== "ai_verified") return null;
  return (
    <span className="status status-caution">
      <svg className="icon" aria-hidden="true">
        <use href={`${sprite}#${REVIEW_ICON[status]}`} />
      </svg>
      {REVIEW_STATUS_LABELS[status][lang]}
    </span>
  );
}
