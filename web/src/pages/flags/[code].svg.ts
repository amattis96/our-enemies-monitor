import type { APIContext } from "astro";
import { flagCodes, flagSvg } from "../../lib/flags.ts";

export const getStaticPaths = () =>
  [...flagCodes()].map((code) => ({ params: { code: code.toLowerCase() } }));

/** A small round flag, from the circle-flags package. */
export function GET({ params }: APIContext): Response {
  return new Response(flagSvg(params.code ?? ""), {
    headers: { "Content-Type": "image/svg+xml" },
  });
}
