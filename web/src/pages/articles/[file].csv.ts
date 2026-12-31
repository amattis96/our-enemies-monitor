import { dossierFigures } from "../../../../src/pipeline/figures.ts";
import { articleLanguages, figureCsv, figureCsvPath } from "../../../../src/site/articles.ts";
import { getArticles } from "../../lib/model.ts";

/** Data of each figure of a policy dossier: `articles/<ID>-figure-<n>.<lang>.csv`. */
export function getStaticPaths() {
  return getArticles()
    .filter((article) => article.policy)
    .flatMap((article) =>
      articleLanguages(article).flatMap((lang) =>
        dossierFigures(article.body[lang] ?? "").map((figure, i) => {
          const file = figureCsvPath(article.id, i, lang).replace(/^articles\/|\.csv$/g, "");
          return { params: { file }, props: { text: figureCsv(figure, lang) } };
        }),
      ),
    );
}

export function GET({ props }: { props: { text: string } }) {
  return new Response(props.text, { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
