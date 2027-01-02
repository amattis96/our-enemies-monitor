import { readFileSync } from "node:fs";
import sharp from "sharp";
import { repoPath } from "../pipeline/paths.ts";
import { designToken } from "./cover-social.ts";
import { SITE_NAME, SITE_NAME_SHORT } from "./page-metadata.ts";

/**
 * Raster icons of the site, drawn at build time from the two marks in
 * docs/design/assets/. Phones, launchers and lock screens do not read the SVG
 * favicon: without these files they enlarge a 32-pixel one.
 */
type Icon = {
  /** Pixels per side. */
  size: number;
  /** Share of the side taken by the mark: a system mask may cut the rest. */
  mark: number;
  purpose?: "any" | "maskable";
};

export const APP_ICONS = {
  // iOS cuts the corners itself and turns transparency black: paper up to the edge.
  "apple-touch-icon": { size: 180, mark: 0.8 },
  "icon-192": { size: 192, mark: 0.86, purpose: "any" },
  "icon-512": { size: 512, mark: 0.86, purpose: "any" },
  // Android keeps only a central circle of 80%.
  "icon-maskable-512": { size: 512, mark: 0.64, purpose: "maskable" },
} satisfies Record<string, Icon>;
export type AppIconName = keyof typeof APP_ICONS;

/** One of the two marks in the light colours, without its own style sheet. */
function mark(file: "favicon.svg" | "logo-mark.svg"): string {
  return readFileSync(repoPath(`docs/design/assets/${file}`), "utf8")
    .replace(/<style>.*?<\/style>/s, "")
    .replaceAll("currentColor", designToken("ink"))
    .replace(/var\(--signal, (#[0-9a-f]{6})\)/g, "$1");
}

async function draw(svg: string, size: number): Promise<Buffer> {
  const side = Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1] ?? size);
  return sharp(Buffer.from(svg), { density: (72 * size) / side })
    .resize(size, size)
    .png()
    .toBuffer();
}

export async function appIcon(name: AppIconName): Promise<Buffer> {
  const { size, mark: share } = APP_ICONS[name];
  return sharp({
    create: { width: size, height: size, channels: 3, background: designToken("paper") },
  })
    .composite([{ input: await draw(mark("logo-mark.svg"), Math.round(size * share)) }])
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const ICO_SIZES = [16, 32, 48];

/** `favicon.ico` with PNG pictures, for the programs that do not read the SVG. */
export async function faviconIco(): Promise<Buffer> {
  const pictures = await Promise.all(ICO_SIZES.map((size) => draw(mark("favicon.svg"), size)));
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(pictures.length, 4);
  let offset = head.length;
  pictures.forEach((picture, i) => {
    const entry = 6 + 16 * i;
    const size = ICO_SIZES[i] ?? 0;
    head.writeUInt8(size, entry);
    head.writeUInt8(size, entry + 1);
    head.writeUInt16LE(1, entry + 4); // colour planes
    head.writeUInt16LE(32, entry + 6); // bits per pixel
    head.writeUInt32LE(picture.length, entry + 8);
    head.writeUInt32LE(offset, entry + 12);
    offset += picture.length;
  });
  return Buffer.concat([head, ...pictures]);
}

/** Name and icons for a saved site. `browser` keeps the address and the back button. */
export function webManifest(asset: (path: string) => string) {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME_SHORT,
    id: asset(""),
    start_url: asset(""),
    scope: asset(""),
    display: "browser",
    background_color: designToken("paper"),
    theme_color: designToken("paper"),
    icons: Object.entries(APP_ICONS).flatMap(([name, icon]) =>
      "purpose" in icon
        ? [
            {
              src: asset(`${name}.png`),
              sizes: `${icon.size}x${icon.size}`,
              type: "image/png",
              purpose: icon.purpose,
            },
          ]
        : [],
    ),
  };
}
