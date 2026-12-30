import { dossierMarkdown } from "../../../../src/site/episodes.ts";
import { getDossiers, getModel } from "../../lib/model.ts";

/** Markdown representation of every public dossier. */
export function getStaticPaths() {
  return getDossiers().map((dossier) => ({
    params: { id: dossier.id },
    props: { text: dossierMarkdown(dossier, getModel()) },
  }));
}

export function GET({ props }: { props: { text: string } }) {
  return new Response(props.text, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
