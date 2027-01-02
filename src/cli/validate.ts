import { readCasePilot, validateCasePilot } from "../editorial/cases.ts";
import {
  EPISODE_REGISTRY_PATH,
  readEpisodeRegistry,
  validateEpisodeRegistry,
} from "../editorial/episodes.ts";
import { readInferenceRegistry, validateInferenceRegistry } from "../editorial/inferences.ts";
import {
  readInvestigationUpdates,
  UPDATES_DIR,
  validateInvestigationUpdates,
} from "../editorial/investigation-updates.ts";
import { readDataFiles } from "../pipeline/load.ts";
import { type Issue, summarize, validateDataFiles } from "../pipeline/validate.ts";

const { issues, dataset } = validateDataFiles(readDataFiles());

/** B15: the forbidden-inference registry is checked against the same dataset. */
function registryIssues(): Issue[] {
  try {
    return validateInferenceRegistry(readInferenceRegistry(), dataset);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ severity: "error", file: "docs/audit/inferences/registry.v1.json", message }];
  }
}
issues.push(...registryIssues());

/** B18: the Case/Claim pilot is checked against the same dataset. */
function casePilotIssues(): Issue[] {
  try {
    return validateCasePilot(readCasePilot(), dataset);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ severity: "error", file: "docs/audit/cases/pilot.v1.json", message }];
  }
}
issues.push(...casePilotIssues());

/** A6: the episode registry links published events without editing them. */
function episodeIssues(): Issue[] {
  try {
    return validateEpisodeRegistry(readEpisodeRegistry(), dataset);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ severity: "error", file: EPISODE_REGISTRY_PATH, message }];
  }
}
issues.push(...episodeIssues());

/** Dated reviews of the hypotheses, kept apart from the hypotheses themselves. */
function updateIssues(): Issue[] {
  try {
    return validateInvestigationUpdates(readInvestigationUpdates(), dataset);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [{ severity: "error", file: UPDATES_DIR, message }];
  }
}
issues.push(...updateIssues());

const errors = issues.filter((i) => i.severity === "error");
const warnings = issues.filter((i) => i.severity === "warning");

for (const issue of warnings) console.warn(`warning  ${issue.file}: ${issue.message}`);
for (const issue of errors) console.error(`error    ${issue.file}: ${issue.message}`);

console.log("\nRecords:", summarize(dataset));
console.log(`${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length > 0 ? 1 : 0);
