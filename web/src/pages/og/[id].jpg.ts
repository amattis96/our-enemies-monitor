import { socialImage } from "../../../../src/site/cover-social.ts";
import { getArticles, getCovers } from "../../lib/model.ts";

export const getStaticPaths = () => getArticles().map(({ id }) => ({ params: { id } }));

/** The cover of an article for link previews. */
export async function GET({ params }: { params: { id: string } }): Promise<Response> {
  const cover = (await getCovers()).get(params.id);
  if (!cover) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await socialImage(cover)), {
    headers: { "Content-Type": "image/jpeg" },
  });
}
