import { countryIndexMarkdown, countryMarkdown } from "../../../../src/site/countries.ts";
import { exportCommit } from "../../../../src/site/exports.ts";
import { getCountries, getModel } from "../../lib/model.ts";

/** Bilingual Markdown alternates of the country pages (public projection only). */
export function getStaticPaths() {
  const asOf = exportCommit().commit_date?.slice(0, 10) ?? null;
  return [
    { params: { file: "index" }, props: { text: countryIndexMarkdown(getCountries()) } },
    ...getCountries().map((page) => ({
      params: { file: page.code },
      props: { text: countryMarkdown(page, getModel(), asOf) },
    })),
  ];
}

export function GET({ props }: { props: { text: string } }) {
  return new Response(props.text, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
