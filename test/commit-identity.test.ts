import { describe, expect, it } from "vitest";
import { identityProblems } from "../src/pipeline/commit-identity.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";
const NOREPLY = "1+someone@users.noreply.github.com";
const line = (...fields: string[]) => [SHA, ...fields].join("\0");

describe("commit identity", () => {
  it("accepts noreply addresses and GitHub as committer", () => {
    const log = [
      line("Antonio Mattis", NOREPLY, "GitHub", "noreply@github.com"),
      line("amattis96", NOREPLY, "amattis96", NOREPLY),
    ].join("\n");
    expect(identityProblems(`${log}\n`)).toEqual([]);
  });

  it("reports author and committer separately, without the address", () => {
    const log = line("Antonio Mattis", "a@example.org", "AMATTIS96", "b@example.org");
    const problems = identityProblems(log);
    expect(problems).toHaveLength(2);
    expect(problems.join()).not.toContain("example.org");
  });

  it("does not accept an address that only contains the noreply domain", () => {
    const email = "a@users.noreply.github.com.example.org";
    expect(
      identityProblems(line("Antonio Mattis", email, "GitHub", "noreply@github.com")),
    ).toHaveLength(1);
  });

  it("leaves agents and external contributors alone", () => {
    const log = [
      line("Claude", "noreply@anthropic.com", "Claude", "noreply@anthropic.com"),
      line("Someone Else", "someone@example.org", "Someone Else", "someone@example.org"),
    ].join("\n");
    expect(identityProblems(log)).toEqual([]);
  });
});
