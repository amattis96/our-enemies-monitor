import { readFileSync } from "node:fs";
import { z } from "zod";
import type { Source } from "../model/index.ts";
import { repoPath } from "./paths.ts";

/**
 * Register of editorial groups (programme job G2D): who owns each publisher and
 * which sources reprint another one. Unregistered publishers are unknown.
 */
export const EDITORIAL_REGISTER_PATH = "docs/audit/programme-2026-12/editori/publishers.v1.json";

const Register = z.object({
  publishers: z.array(
    z.object({ raw_publishers: z.array(z.string()), owner_group: z.string().nullable() }),
  ),
  reprise_of: z.record(z.string(), z.object({ original_owner_group: z.string().nullable() })),
});

let register: { owners: Map<string, string | null>; originals: Map<string, string | null> };
function readRegister() {
  if (register) return register;
  const raw = Register.parse(JSON.parse(readFileSync(repoPath(EDITORIAL_REGISTER_PATH), "utf8")));
  register = {
    owners: new Map(
      raw.publishers.flatMap((p) => p.raw_publishers.map((name) => [name, p.owner_group])),
    ),
    originals: new Map(
      Object.entries(raw.reprise_of).map(([id, r]) => [id, r.original_owner_group]),
    ),
  };
  return register;
}

type Named = Pick<Source, "id" | "publisher" | "editorial_group">;

/** Known groups behind a source: its owner, its declared group and, for a reprint, the original's. */
export function editorialGroups(source: Named): ReadonlySet<string> {
  const { owners, originals } = readRegister();
  const groups = [
    owners.get(source.publisher ?? ""),
    originals.get(source.id),
    source.editorial_group && `code:${source.editorial_group}`,
  ];
  return new Set(groups.filter((group) => !!group) as string[]);
}
