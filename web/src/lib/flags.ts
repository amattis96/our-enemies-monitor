import { existsSync, readFileSync } from "node:fs";
import { EU_MEMBER_STATES } from "../../../src/pipeline/baseline/places.ts";
import { repoPath } from "../../../src/pipeline/paths.ts";
import { atlasRows } from "../../../src/site/read-model.ts";
import { getModel } from "./model.ts";

/** Round flags of circle-flags (MIT), copied into the site: no request to other servers. */
const file = (code: string) =>
  repoPath(`node_modules/circle-flags/flags/${code.toLowerCase()}.svg`);

export const flagSvg = (code: string) => readFileSync(file(code), "utf8");

let codes: Set<string> | undefined;

/**
 * Codes with a flag file in the site: the states of the atlas and of the country
 * pages, and the European Union. Any other place has a name and no flag.
 */
export function flagCodes(): Set<string> {
  codes ??= new Set(
    ["EU", ...EU_MEMBER_STATES, ...atlasRows(getModel()).map((row) => row.code)].filter((code) =>
      existsSync(file(code)),
    ),
  );
  return codes;
}
