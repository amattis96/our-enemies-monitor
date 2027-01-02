import { globSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  APP_ICONS,
  type AppIconName,
  appIcon,
  faviconIco,
  webManifest,
} from "../src/site/app-icons.ts";

const names = Object.keys(APP_ICONS) as AppIconName[];

describe("site icons", () => {
  it("draws every icon at its size, without transparency", async () => {
    for (const name of names) {
      const { width, height, format, hasAlpha } = await sharp(await appIcon(name)).metadata();
      const { size } = APP_ICONS[name];
      expect({ width, height, format, hasAlpha }, name).toEqual({
        width: size,
        height: size,
        format: "png",
        hasAlpha: false,
      });
    }
  });

  it("writes an .ico whose entries point to real pictures", async () => {
    const ico = await faviconIco();
    const count = ico.readUInt16LE(4);
    expect(count).toBe(3);
    for (let i = 0; i < count; i++) {
      const entry = 6 + 16 * i;
      const start = ico.readUInt32LE(entry + 12);
      const picture = ico.subarray(start, start + ico.readUInt32LE(entry + 8));
      const { width, format } = await sharp(picture).metadata();
      expect({ width, format }).toEqual({ width: ico.readUInt8(entry), format: "png" });
    }
  });

  it("lists in the manifest only icons that exist, one of them maskable", () => {
    const { icons, start_url } = webManifest((path) => `/base/${path}`);
    expect(start_url).toBe("/base/");
    for (const { src } of icons) expect(names.map((name) => `/base/${name}.png`)).toContain(src);
    expect(icons.filter((icon) => icon.purpose === "maskable")).toHaveLength(1);
  });

  it("links the icons from every page", () => {
    const head = readFileSync("web/src/layouts/Base.astro", "utf8");
    for (const file of ["favicon.ico", "favicon.svg", "apple-touch-icon.png", "site.webmanifest"])
      expect(head).toContain(`assetHref("${file}")`);
  });

  it("never changes the address of an icon on the page", () => {
    // Safari would load the sprite again, and show nothing without a network.
    for (const file of globSync("web/src/**/*.{ts,tsx,astro}"))
      expect(readFileSync(file, "utf8"), file).not.toMatch(/use\??\.setAttribute\(\s*"href"/);
  });
});
