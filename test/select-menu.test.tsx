import { globSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { filterOptions, SelectMenu } from "../web/src/islands/SelectMenu.tsx";

const options = [
  { value: "", label: "Tutti i temi" },
  { value: "a", label: "Società e identità" },
  { value: "b", label: "Energia, porti e materie prime" },
];

describe("select menu", () => {
  it("matches every typed word, ignoring case and accents", () => {
    expect(filterOptions(options, "SOCIETA").map((o) => o.value)).toEqual(["a"]);
    expect(filterOptions(options, "prime porti").map((o) => o.value)).toEqual(["b"]);
    expect(filterOptions(options, " ")).toEqual(options);
    expect(filterOptions(options, "zzz")).toEqual([]);
  });

  it("names the control and its current value", () => {
    const html = renderToStaticMarkup(
      <SelectMenu
        label="Tema"
        value="b"
        options={options}
        onChange={() => {}}
        sprite="/s.svg"
        searchLabel="Cerca"
        emptyLabel="Nessuna voce"
      />,
    );
    expect(html).toContain('aria-label="Tema: Energia, porti e materie prime"');
    expect(html).toContain('aria-expanded="false"');
  });

  it("is the only select of the site", () => {
    const native = globSync("web/src/**/*.{astro,tsx}").filter((file) =>
      /<select\b/.test(readFileSync(file, "utf8")),
    );
    expect(native).toEqual([]);
  });
});
