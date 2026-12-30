import type { Language, LocalizedText } from "../../../src/model/index.ts";
import { pick } from "../../../src/site/i18n.ts";

/** Island version of PersonNotices.astro: status of the persons on an edge. */
export function PersonNotices({
  persons,
  lang,
}: {
  persons?: readonly LocalizedText[] | undefined;
  lang: Language;
}) {
  return (persons ?? []).map((text) => (
    <p className="board-caveat" key={text.it}>
      {pick(text, lang).value}
    </p>
  ));
}
