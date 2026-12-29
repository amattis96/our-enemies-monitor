import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { diffEngineManifests, writeEngineChangelog } from "../engine/changelog.ts";
import {
  checkEngineManifestCoherence,
  DEFAULT_ENGINE_MANIFEST_PATH,
  engineCadences,
  readEngineManifest,
} from "../engine/manifest.ts";
import { readTaskCadences } from "../runs/cadences.ts";

function usage(): string {
  return [
    "Usage: node src/cli/check-engine-manifest.ts [options]",
    "",
    "Options:",
    "  --manifest <path>   Path to engine.manifest.json (default: docs/automation/engine.manifest.json)",
    "  --write             Regenerate the cadences from docs/automation/TASKS.md, and the changelog",
    "  -h, --help          Show this help message",
  ].join("\n");
}

function run(): void {
  const { values } = parseArgs({
    options: {
      manifest: { type: "string", default: DEFAULT_ENGINE_MANIFEST_PATH },
      write: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    console.log(usage());
    return;
  }

  if (values.write) {
    const current = readEngineManifest(values.manifest);
    const next = { ...current, cadences: engineCadences(readTaskCadences()) };
    writeFileSync(values.manifest, `${JSON.stringify(next, null, 2)}\n`);
    if (values.manifest === DEFAULT_ENGINE_MANIFEST_PATH) {
      writeEngineChangelog([diffEngineManifests(null, next)]);
    }
  }

  const manifest = readEngineManifest(values.manifest);
  const result = checkEngineManifestCoherence(manifest);
  console.log(JSON.stringify(result, null, 2));

  if (!result.ok) {
    process.exitCode = 1;
  }
}

run();
