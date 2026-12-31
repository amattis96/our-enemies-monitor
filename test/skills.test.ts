import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { MCP_TOOLS } from "../packages/mcp/src/tools.ts";
import { repoPath } from "../src/pipeline/paths.ts";

const folder = repoPath(".agents/skills");
const skills = readdirSync(folder).map((name) => {
  const text = readFileSync(path.join(folder, name, "SKILL.md"), "utf8");
  const [, head = "", body = ""] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  return { name, head: parse(head) as { name: string; description: string }, body };
});
const { scripts } = JSON.parse(readFileSync(repoPath("package.json"), "utf8"));

describe("project skills", () => {
  it("are the same files for Claude Code and the other agents", () => {
    expect(lstatSync(repoPath(".claude/skills")).isSymbolicLink()).toBe(true);
    expect(realpathSync(repoPath(".claude/skills"))).toBe(realpathSync(folder));
  });

  it.each(skills)("$name has a valid header and a short body", ({ name, head, body }) => {
    expect(head.name).toBe(name);
    expect(name).toMatch(/^oem-[a-z-]{1,60}$/);
    expect(head.description.length).toBeLessThanOrEqual(1024);
    expect(head.description).toContain("Use when");
    expect(body.split("\n").length).toBeLessThan(500);
  });

  it.each(skills)("$name names only files, commands and tools that exist", ({ name, body }) => {
    for (const [, target = ""] of body.matchAll(/\]\((?!https?:)([^)#]+)/g))
      expect(existsSync(path.join(folder, name, target)), target).toBe(true);
    for (const [file] of body.matchAll(/\b(?:src|test|docs|packages)\/[\w./-]+\.\w+/g))
      expect(existsSync(repoPath(file)), file).toBe(true);
    for (const [, script = ""] of body.matchAll(/pnpm ([a-z][\w:-]*)/g))
      if (script !== "vitest") expect(scripts, script).toHaveProperty([script]);
    for (const [, tool = ""] of body.matchAll(/`((?:get|find|search|compare)_\w+)`/g))
      expect(MCP_TOOLS.map((t) => t.name)).toContain(tool);
  });
});
