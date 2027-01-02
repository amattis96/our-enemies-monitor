import { APP_ICONS, type AppIconName, appIcon } from "../../../src/site/app-icons.ts";

export const getStaticPaths = () => Object.keys(APP_ICONS).map((icon) => ({ params: { icon } }));

/** Apple touch icon and icons of the web manifest. */
export async function GET({ params }: { params: { icon: AppIconName } }): Promise<Response> {
  return new Response(new Uint8Array(await appIcon(params.icon)), {
    headers: { "Content-Type": "image/png" },
  });
}
