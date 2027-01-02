import { ARTWORK_SIZE, socialImage } from "../../../../src/site/cover-social.ts";
import { getCovers, getPodcasts } from "../../lib/model.ts";

export const getStaticPaths = () =>
  [...new Set(getPodcasts().map((episode) => episode.article_id))].map((id) => ({
    params: { id },
  }));

/** The cover of an article with a podcast, for the player of the system (lock screen). */
export async function GET({ params }: { params: { id: string } }): Promise<Response> {
  const cover = (await getCovers()).get(params.id);
  if (!cover) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await socialImage(cover, ARTWORK_SIZE)), {
    headers: { "Content-Type": "image/jpeg" },
  });
}
