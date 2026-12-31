import { dossierFigures, figureRows } from "../../../../src/pipeline/figures.ts";
import { articleLanguages, figureCsvPath } from "../../../../src/site/articles.ts";
import { toCsv } from "../../../../src/site/csv.ts";
import { figureWords } from "../../../../src/site/figures.ts";
import { getArticles } from "../../lib/model.ts";

/** Data of each figure of a policy dossier: `articles/<ID>-figure-<n>.<lang>.csv`. */
export function getStaticPaths() {
  return getArticles()
    .filter((article) => article.policy)
    .flatMap((article) =>
      articleLanguages(article).flatMap((lang) =>
        dossierFigures(article.body[lang] ?? "").map((figure, i) => {
          const [head = [], ...rows] = figureRows(figure, figureWords(lang));
          const file = figureCsvPath(article.id, i, lang).replace(/^articles\/|\.csv$/g, "");
          const columns = head.map((name, k) => ({
            name: String(name ?? ""),
            value: (row: (string | number | null)[]) => row[k],
          }));
          return { params: { file }, props: { text: toCsv(columns, rows) } };
        }),
      ),
    );
}

export function GET({ props }: { props: { text: string } }) {
  return new Response(props.text, { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
