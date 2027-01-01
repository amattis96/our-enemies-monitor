import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The libraries block of README.md: every package this repository declares,
 * with its link, licence and use. Names come from package.json, licences from
 * the installed packages. A library without a line here, a line without its
 * library, or a licence that is not open makes `pnpm check:readme` fail.
 */
type Entry = { url: string; use: string };
const D3 = (name: string, use: string): Entry => ({ url: `https://d3js.org/${name}`, use });

export const LIBRARIES: Readonly<Record<string, Entry>> = {
  "@astrojs/react": { url: "https://docs.astro.build", use: "React islands in the site" },
  "@astrojs/sitemap": { url: "https://docs.astro.build", use: "Sitemap" },
  "@biomejs/biome": { url: "https://biomejs.dev", use: "Lint and formatting" },
  "@fontsource-variable/ibm-plex-sans": {
    url: "https://fontsource.org/fonts/ibm-plex-sans",
    use: "Interface typeface (IBM Plex Sans)",
  },
  "@fontsource-variable/newsreader": {
    url: "https://fontsource.org/fonts/newsreader",
    use: "Reading typeface (Newsreader)",
  },
  "@fontsource/ibm-plex-mono": {
    url: "https://fontsource.org/fonts/ibm-plex-mono",
    use: "Typeface of codes (IBM Plex Mono)",
  },
  "@tailwindcss/vite": { url: "https://tailwindcss.com", use: "Tailwind in the site build" },
  astro: { url: "https://astro.build", use: "Static site generator" },
  "circle-flags": {
    url: "https://github.com/HatScripts/circle-flags",
    use: "Small country flags of the atlas",
  },
  "csv-parse": { url: "https://csv.js.org/parse", use: "Reading of the original CSV files" },
  "d3-contour": D3("d3-contour", "Contour lines of the article covers"),
  "d3-delaunay": D3("d3-delaunay", "Meshes and mosaics of the article covers"),
  "d3-force": D3("d3-force", "Layout of the network graphs"),
  "d3-geo": D3("d3-geo", "Map projection of the atlas"),
  "d3-selection": D3("d3-selection", "Interaction with graphs and maps"),
  "d3-transition": D3("d3-transition", "Movement of graphs and maps"),
  "d3-zoom": D3("d3-zoom", "Zoom of graphs and maps"),
  "fast-xml-parser": {
    url: "https://github.com/NaturalIntelligence/fast-xml-parser",
    use: "Checks on the XML exports",
  },
  micromark: { url: "https://github.com/micromark/micromark", use: "Markdown of the articles" },
  "micromark-extension-gfm": {
    url: "https://github.com/micromark/micromark-extension-gfm",
    use: "Tables and links in Markdown",
  },
  pagefind: { url: "https://pagefind.app", use: "Search in the site" },
  react: { url: "https://react.dev", use: "Interactive parts of the site" },
  "react-dom": { url: "https://react.dev", use: "Interactive parts of the site" },
  sharp: {
    url: "https://sharp.pixelplumbing.com",
    use: "Checks on the rendered article covers (with libvips, LGPL-3.0)",
  },
  "simplex-noise": {
    url: "https://github.com/jwagner/simplex-noise.js",
    use: "Terrain and texture of the article covers",
  },
  svgo: { url: "https://svgo.dev", use: "Smaller SVG in the article covers" },
  tailwindcss: { url: "https://tailwindcss.com", use: "Styles" },
  three: { url: "https://threejs.org", use: "Geometry and camera of the article covers" },
  "topojson-client": {
    url: "https://github.com/topojson/topojson-client",
    use: "Reading of the map shapes",
  },
  typescript: { url: "https://www.typescriptlang.org", use: "Type checking" },
  vitest: { url: "https://vitest.dev", use: "Tests" },
  "world-atlas": {
    url: "https://github.com/topojson/world-atlas",
    use: "Country shapes, from Natural Earth (public domain)",
  },
  yaml: { url: "https://eemeli.org/yaml", use: "Front matter of the articles" },
  zod: { url: "https://zod.dev", use: "Data model and validation" },
};

const OPEN_LICENCES = ["MIT", "ISC", "Apache-2.0", "MIT OR Apache-2.0", "OFL-1.1", "BSD-3-Clause"];
const TYPES = "@types/";
type Manifest = { dependencies?: object; devDependencies?: object };

/** The packages that a package.json declares, in alphabetical order. */
export function declaredLibraries({ dependencies, devDependencies }: Manifest): string[] {
  return [...Object.keys(dependencies ?? {}), ...Object.keys(devDependencies ?? {})].sort((a, b) =>
    a.replace(/^@/, "").localeCompare(b.replace(/^@/, ""), "en"),
  );
}

export function renderLibraries(
  declared: readonly string[],
  licence: (name: string) => string,
  known: Readonly<Record<string, Entry>> = LIBRARIES,
): string {
  const named = declared.filter((name) => !name.startsWith(TYPES));
  const missing = named.filter((name) => !known[name]);
  if (missing.length)
    throw new Error(`no line in src/audit/libraries.ts for ${missing.join(", ")}`);
  const unused = Object.keys(known).filter((name) => !declared.includes(name));
  if (unused.length) throw new Error(`src/audit/libraries.ts lists unused ${unused.join(", ")}`);
  for (const name of declared)
    if (!OPEN_LICENCES.includes(licence(name)))
      throw new Error(`${name} has the licence ${licence(name)}, not in the open list`);
  const rows = named.map(
    (name) => `| [${name}](${known[name]?.url}) | ${licence(name)} | ${known[name]?.use} |`,
  );
  if (declared.length > named.length)
    rows.push(
      "| [@types/*](https://github.com/DefinitelyTyped/DefinitelyTyped) | MIT | Type definitions of the libraries above |",
    );
  return ["| Library | Licence | Use |", "| --- | --- | --- |", ...rows].join("\n");
}

/** The block for this checkout: needs the installed packages. */
export function librariesBlock(root: string): string {
  const read = (...parts: string[]) => JSON.parse(readFileSync(path.join(root, ...parts), "utf8"));
  return renderLibraries(declaredLibraries(read("package.json")), (name) =>
    String(read("node_modules", name, "package.json").license),
  );
}
