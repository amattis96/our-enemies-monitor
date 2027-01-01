/**
 * Commits of the maintainer must carry a GitHub noreply address. The rule goes
 * by name, so it needs no address in the code and leaves other contributors
 * and agents free to use their own identity.
 */

const MAINTAINER_NAMES = new Set(["antonio mattis", "amattis96"]);
const NOREPLY = /^(?:\S+@users\.noreply\.github\.com|noreply@github\.com)$/i;

/** `git log` format read by `identityProblems`: one commit per line, NUL-separated. */
export const IDENTITY_FORMAT = "%H%x00%an%x00%ae%x00%cn%x00%ce";

/** One problem per offending role. The address itself is never repeated. */
export function identityProblems(log: string): string[] {
  const problems: string[] = [];
  for (const line of log.split("\n")) {
    if (line === "") continue;
    const [sha = "", author = "", authorEmail = "", committer = "", committerEmail = ""] =
      line.split("\0");
    const roles = [
      ["author", author, authorEmail],
      ["committer", committer, committerEmail],
    ] as const;
    for (const [role, name, email] of roles) {
      if (MAINTAINER_NAMES.has(name.trim().toLowerCase()) && !NOREPLY.test(email)) {
        problems.push(`${sha.slice(0, 8)}: the ${role} address is not a GitHub noreply address`);
      }
    }
  }
  return problems;
}
