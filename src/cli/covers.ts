import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { readArticleFiles, validateArticleFiles } from "../pipeline/articles.ts";
import { readDataFiles } from "../pipeline/load.ts";
import { repoPath } from "../pipeline/paths.ts";
import { validateDataFiles } from "../pipeline/validate.ts";
import { buildCover, COVER_SIZE, type Cover, coverScenes } from "../site/cover.ts";
import { articleThemes, buildCovers, coverMarkup } from "../site/cover-choice.ts";
import { COVER_SUBJECTS, type CoverSubject, readSubjects } from "../site/cover-subjects.ts";

// Look at the article covers without building the site.
//   pnpm covers [--out sheet.html]                    covers of the archive
//   pnpm covers --scenes drone,trade [--out ...]      every scene of these subjects, or "all"
//   pnpm covers --read "title" ["introduction"]       which subjects a text names
const { values, positionals } = parseArgs({
  options: { out: { type: "string" }, scenes: { type: "string" }, read: { type: "boolean" } },
  allowPositionals: true,
});

if (values.read) {
  const [title = "", summary = ""] = positionals;
  const found = readSubjects(title, summary);
  for (const { subject, score } of found)
    console.log(`${score.toFixed(1).padStart(5)}  ${subject}`);
  if (found.length === 0) console.log("no subject: abstract cover (threads)");
  process.exit(0);
}

type Plate = { cover: Cover; caption: string };

async function archive(): Promise<Plate[]> {
  const { dataset } = validateDataFiles(readDataFiles());
  const { articles } = validateArticleFiles(readArticleFiles(), dataset);
  const real = articles.filter((article) => !article.fixture);
  const covers = await buildCovers(articleThemes(real, dataset.events));
  return real.flatMap((article) => {
    const cover = covers.get(article.id);
    return cover ? [{ cover, caption: `${article.id} · ${article.title.it}` }] : [];
  });
}

function scenes(names: string): Plate[] {
  const wanted = names === "all" ? COVER_SUBJECTS : names.split(",");
  return wanted.flatMap((name) => {
    if (!COVER_SUBJECTS.includes(name as CoverSubject)) throw new Error(`unknown subject ${name}`);
    const subject = name as CoverSubject;
    return coverScenes(subject).flatMap((_, turn) =>
      // Three IDs: a scene must hold in every variation, and on every ground.
      [0, 1, 2].map((i) => {
        const id = `SAMPLE-${turn * 3 + i}`;
        const text = { it: "" };
        const cover = buildCover({ id, title: text, summary: text }, turn, subject);
        return { cover, caption: `${subject} ${turn}` };
      }),
    );
  });
}

const plain = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const plates = values.scenes ? scenes(values.scenes) : await archive();
const figures = plates.map(({ cover, caption }) => {
  const markup = coverMarkup(cover);
  const { subject, scene, mirrored, behind } = cover;
  const facts = `${subject} ${scene}${mirrored ? " mirrored" : ""} | behind: ${behind ?? "-"} | ${Math.round(markup.length / 1024)} KB`;
  console.log(`${caption.slice(0, 70).padEnd(70)} ${facts}`);
  return `<figure><svg class="cover cover-${cover.ground}" viewBox="0 0 ${COVER_SIZE.width} ${COVER_SIZE.height}" preserveAspectRatio="xMidYMid slice">${markup}</svg><figcaption>${plain(caption)}<br><small>${plain(facts)}</small></figcaption></figure>`;
});

if (values.out) {
  const css = readFileSync(repoPath("web/src/styles/global.css"), "utf8");
  const covers = css.slice(css.indexOf("  .cover {"), css.indexOf("  .cover-art {"));
  const tokens = readFileSync(repoPath("docs/design/tokens.css"), "utf8");
  const page = `body{margin:16px;display:grid;grid-template-columns:repeat(${values.scenes ? 3 : 4},1fr);gap:16px;font:13px/1.35 sans-serif;background:var(--paper);color:var(--ink)}figure{margin:0}figcaption{padding:6px 2px}`;
  writeFileSync(
    values.out,
    `<!doctype html><meta charset="utf-8"><title>Covers</title><style>${tokens}${covers}${page}</style>${figures.join("")}`,
  );
  console.log(`\n${figures.length} cover(s) in ${values.out}`);
}
