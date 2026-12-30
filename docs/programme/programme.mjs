#!/usr/bin/env node
// Coordinamento del programma fra agenti di fornitori diversi.
// Lo stato vive in docs/programme/stato/, un file per incarico, sul ramo del programma.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BRANCH = "agent/programme-2026-12";
const REPO = "amattis96/our-enemies-monitor";
const AGENTS = ["claude", "gemini", "codex"];
const CHECKS = ["check", "evidence-diff"];
const DIR = "docs/programme";
const HERE = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const [command, ...rest] = process.argv.slice(2);
const options = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith("--")) options[rest[i].slice(2)] = rest[++i];
  else args.push(rest[i]);
}
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};
const run = (cwd, file, params) =>
  execFileSync(file, params, {
    cwd,
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const git = (cwd, ...params) => run(cwd, "git", params);
const gh = (...params) => run(HERE, "gh", ["api", ...params]);

const agent = options.agent;
const needAgent = () => {
  if (!AGENTS.includes(agent)) fail(`--agent obbligatorio: ${AGENTS.join(", ")}`);
};
// Cartella che contiene il repository principale, anche se lo script parte da un worktree.
const root = dirname(resolve(HERE, git(HERE, "rev-parse", "--git-common-dir")));
const lanes = join(dirname(root), "oem-lanes");
const coord = join(lanes, `coord-${agent}`);

const jobsFile = JSON.parse(readFileSync(join(HERE, DIR, "jobs.json"), "utf8"));
const jobs = jobsFile.jobs;
const byId = new Map(jobs.map((job) => [job.id, job]));
const jobOf = (id) => byId.get(id) ?? fail(`Incarico sconosciuto: ${id}`);

function sync() {
  if (!existsSync(coord)) fail("Eseguire prima: setup --agent <fornitore>");
  git(coord, "fetch", "-q", "origin");
  git(coord, "reset", "-q", "--hard", `origin/${BRANCH}`);
}
function states() {
  const folder = join(coord, DIR, "stato");
  const out = new Map();
  if (!existsSync(folder)) return out;
  for (const name of readdirSync(folder)) {
    if (!name.endsWith(".json")) continue;
    const state = JSON.parse(readFileSync(join(folder, name), "utf8"));
    out.set(state.id, state);
  }
  return out;
}
/** Applicazione di una transizione su stato aggiornato, con nuovo tentativo se il push è superato. */
function transition(id, change) {
  jobOf(id);
  for (let attempt = 0; attempt < 6; attempt++) {
    sync();
    const all = states();
    const next = change(all.get(id) ?? null, all);
    mkdirSync(join(coord, DIR, "stato"), { recursive: true });
    const file = join(DIR, "stato", `${id}.json`);
    writeFileSync(
      join(coord, file),
      `${JSON.stringify({ id, ...next, updated_at: new Date().toISOString() }, null, 2)}\n`,
    );
    git(coord, "add", file);
    git(coord, "commit", "-q", "--no-verify", "-m", `chore(programme): ${id} ${next.status}`);
    if (spawnSync("git", ["push", "-q", "origin", `HEAD:${BRANCH}`], { cwd: coord }).status === 0)
      return next;
  }
  return fail("Push dello stato non riuscito: riprovare");
}
const finished = (state) => state?.status === "done" || state?.status === "blocked";
/** Non si aspetta l'altro fornitore per le dipendenze facoltative, né la revisione dei propri incarichi. */
const ready = (job, all) =>
  job.deps.every(
    (dep) =>
      finished(all.get(dep)) ||
      (job.id !== "Z1" && (job.optional?.includes(dep) || all.get(dep)?.agent === job.owner)),
  );
/** Un incarico dipendente da uno bloccato parte solo se può farne a meno. */
const stuck = (job, all) =>
  job.deps.filter((d) => all.get(d)?.status === "blocked" && !job.optional?.includes(d));

function actions(all) {
  const list = [];
  const of = (status) => [...all.values()].filter((s) => s.status === status);
  const hours = (s) => (Date.now() - Date.parse(s.updated_at)) / 3.6e6;
  for (const s of of("approved")) if (s.agent === agent || hours(s) > 2) list.push(["merge", s.id]);
  for (const s of of("changes_requested")) if (s.agent === agent) list.push(["fix", s.id]);
  for (const s of of("claimed")) if (s.agent === agent) list.push(["resume", s.id]);
  for (const job of jobs) {
    if (all.has(job.id) || job.owner !== agent || !ready(job, all)) continue;
    list.push([stuck(job, all).length ? "block" : "start", job.id]);
  }
  // Le revisioni vengono per ultime: una sola passata, a lavoro proprio finito.
  for (const s of of("in_review")) if (s.agent !== agent) list.push(["review", s.id]);
  return list;
}
function show(all) {
  const list = actions(all);
  if (list.length) {
    for (const [what, id] of list) {
      const s = all.get(id);
      console.log(`${what} ${id} · ${jobOf(id).title}${s?.pr ? ` · PR ${s.pr}` : ""}`);
    }
    return true;
  }
  const open = jobs.filter((job) => !finished(all.get(job.id)));
  console.log(open.length ? `wait · incarichi aperti: ${open.map((j) => j.id).join(", ")}` : "end");
  return open.length === 0;
}
/** Impronta del contenuto proposto: resta uguale quando il ramo viene solo aggiornato da main. */
function patchId(head) {
  git(HERE, "fetch", "-q", "origin");
  const diff = execFileSync("git", ["diff", `origin/main...${head}`], {
    cwd: HERE,
    maxBuffer: 1 << 28,
  });
  const out = spawnSync("git", ["patch-id", "--stable"], { cwd: HERE, input: diff });
  return out.stdout.toString().split(" ")[0].trim();
}

/** Il commit dichiarato deve essere quello attuale della PR. */
function checkHead(pr, head) {
  const live = JSON.parse(gh(`repos/${REPO}/pulls/${pr}`)).head.sha;
  if (live !== head) fail(`La PR ${pr} è al commit ${live}, non ${head}`);
}

const commands = {
  validate() {
    const problems = [];
    for (const job of jobs) {
      if (!AGENTS.includes(job.owner)) problems.push(`${job.id}: fornitore ${job.owner}`);
      for (const dep of job.deps) if (!byId.has(dep)) problems.push(`${job.id}: dipendenza ${dep}`);
      if (!existsSync(join(HERE, DIR, "prompt", `${job.prompt}.md`)))
        problems.push(`${job.id}: manca prompt ${job.prompt}`);
    }
    if (byId.size !== jobs.length) problems.push("ID duplicati");
    const order = new Map();
    const visit = (id, path) => {
      if (path.includes(id)) problems.push(`ciclo: ${[...path, id].join(" > ")}`);
      else if (!order.has(id)) {
        order.set(id, new Set());
        for (const dep of byId.get(id)?.deps ?? []) {
          visit(dep, [...path, id]);
          order.get(id).add(dep);
          for (const far of order.get(dep) ?? []) order.get(id).add(far);
        }
      }
    };
    for (const job of jobs) visit(job.id, []);
    const clash = (a, b) => a.startsWith(b) || b.startsWith(a);
    jobs.forEach((a, i) => {
      for (const b of jobs.slice(i + 1)) {
        if (order.get(a.id)?.has(b.id) || order.get(b.id)?.has(a.id)) continue;
        const shared = a.files.filter((f) => b.files.some((g) => clash(f, g)));
        if (shared.length) problems.push(`${a.id} e ${b.id} condividono ${shared.join(", ")}`);
      }
    });
    if (problems.length) fail(problems.join("\n"));
    console.log(`Piano valido: ${jobs.length} incarichi`);
  },
  setup() {
    needAgent();
    mkdirSync(lanes, { recursive: true });
    git(HERE, "fetch", "-q", "origin");
    if (!existsSync(coord))
      git(HERE, "worktree", "add", "-q", "--detach", coord, `origin/${BRANCH}`);
    sync();
    console.log(`Cartella di coordinamento: ${coord}`);
    if (Number(process.versions.node.split(".")[0]) < 26) console.log("Attenzione: serve Node 26");
    if (spawnSync("gh", ["api", `repos/${REPO}`, "--silent"], { cwd: HERE }).status !== 0)
      console.log("Attenzione: gh non è autenticato, senza accesso non si aprono né uniscono PR");
  },
  next() {
    needAgent();
    sync();
    show(states());
  },
  wait() {
    needAgent();
    const until = Date.now() + Number(options.minutes ?? 9) * 60_000;
    for (;;) {
      sync();
      const all = states();
      if (actions(all).length || jobs.every((j) => finished(all.get(j.id)))) return void show(all);
      if (Date.now() + 60_000 > until) return void show(all);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60_000);
    }
  },
  start() {
    needAgent();
    const job = jobOf(args[0]);
    transition(job.id, (state, all) => {
      if (state && !(state.status === "claimed" && state.agent === agent))
        fail(`${job.id} è già ${state.status} (${state.agent})`);
      if (job.owner !== agent) fail(`${job.id} spetta a ${job.owner}`);
      if (!ready(job, all) || stuck(job, all).length) fail(`${job.id} ha dipendenze aperte`);
      return { status: "claimed", agent };
    });
    const folder = join(lanes, job.lane ?? job.id);
    if (!existsSync(folder)) {
      const branch = job.branch ?? `agent/prog-${(job.lane ?? job.id).toLowerCase()}`;
      const known = git(HERE, "ls-remote", "--heads", "origin", branch) !== "";
      git(HERE, "fetch", "-q", "origin");
      git(HERE, "worktree", "add", "-q", "-B", branch, folder, `origin/${known ? branch : "main"}`);
    }
    console.log(`Cartella: ${folder}\nPrompt: ${join(coord, DIR, "prompt", `${job.prompt}.md`)}`);
  },
  submit() {
    needAgent();
    const job = jobOf(args[0]);
    const { pr, head, artifact } = options;
    if (!artifact && !(pr && /^[0-9a-f]{40}$/.test(head ?? "")))
      fail("Servono --pr e --head (40 caratteri), oppure --artifact");
    if (!artifact) checkHead(pr, head);
    transition(job.id, (state) => {
      if (state?.agent !== agent || !["claimed", "changes_requested"].includes(state.status))
        fail(`${job.id} non è in lavorazione per ${agent}`);
      // Contenuto già approvato e identico: non serve una seconda revisione.
      const r = state.review;
      if (head && r?.verdict === "approved" && r.agent !== agent && r.patch_id === patchId(head))
        return { status: "approved", agent, pr: Number(pr), head, review: r };
      return { status: "in_review", agent, pr: pr ? Number(pr) : null, head, artifact };
    });
    console.log(`${job.id} consegnato: ${states().get(job.id)?.status}`);
  },
  review() {
    needAgent();
    const { verdict, note } = options;
    if (!["approved", "changes_requested"].includes(verdict) || !note)
      fail("Servono --verdict approved|changes_requested e --note");
    transition(args[0], (state) => {
      if (state?.status !== "in_review") fail(`${args[0]} non è in revisione`);
      if (state.agent === agent) fail("Chi scrive non verifica: serve un altro fornitore");
      if (!state.artifact) checkHead(state.pr, options.head);
      const head = state.artifact ? undefined : options.head;
      const review = { agent, verdict, note, patch_id: head ? patchId(head) : null };
      const status = verdict === "approved" && state.artifact ? "done" : verdict;
      return { ...state, head, status, review };
    });
    console.log(`${args[0]}: ${verdict}`);
  },
  merge() {
    needAgent();
    const id = args[0];
    sync();
    const state = states().get(id);
    if (state?.status !== "approved" || state.review?.agent === state.agent)
      fail(`${id} non è approvato da un altro fornitore`);
    const path = `repos/${REPO}/pulls/${state.pr}`;
    const pull = JSON.parse(gh(path));
    const head = pull.head.sha;
    const close = (sha) => transition(id, (s) => ({ ...s, status: "done", merge: sha }));
    if (pull.merged) {
      close(pull.merge_commit_sha);
      console.log(`${id} già unito`);
      return;
    }
    if (pull.state !== "open" || pull.base.ref !== "main") fail("La PR non è aperta verso main");
    if (patchId(head) !== state.review.patch_id) {
      transition(id, (s) => ({ ...s, status: "in_review", head }));
      fail(`${id}: contenuto cambiato dopo la revisione, serve una nuova verifica`, 4);
    }
    git(HERE, "fetch", "-q", "origin");
    if (
      spawnSync("git", ["merge-base", "--is-ancestor", "origin/main", head], { cwd: HERE }).status
    ) {
      gh("-X", "PUT", `${path}/update-branch`, "-f", `expected_head_sha=${head}`);
      fail(`${id}: ramo aggiornato da main, controlli in corso`, 3);
    }
    const runs = JSON.parse(gh(`repos/${REPO}/commits/${head}/check-runs?per_page=100`)).check_runs;
    for (const name of CHECKS) {
      const last = runs.filter((r) => r.name === name).sort((a, b) => b.id - a.id)[0];
      if (last?.status !== "completed") fail(`${id}: controllo ${name} in corso`, 3);
      if (last.conclusion !== "success") {
        const note = `controllo ${name}: ${last.conclusion}, ${last.html_url}`;
        transition(id, (s) => ({ ...s, status: "changes_requested", note }));
        fail(`${id}: ${note}`, 5);
      }
    }
    const done = JSON.parse(
      gh("-X", "PUT", `${path}/merge`, "-f", "merge_method=squash", "-f", `sha=${head}`),
    );
    close(done.sha);
    console.log(`${id} unito: ${done.sha}`);
  },
  block() {
    needAgent();
    if (!options.reason) fail("Serve --reason");
    transition(args[0], (state) => {
      if (state && state.agent !== agent) fail(`${args[0]} appartiene a ${state.agent}`);
      return { ...state, status: "blocked", agent, reason: options.reason };
    });
    console.log(`${args[0]} bloccato, il resto prosegue`);
  },
  status() {
    needAgent();
    sync();
    const all = states();
    for (const job of jobs) {
      const s = all.get(job.id);
      const by = s?.agent ?? job.owner;
      console.log(
        `${job.id.padEnd(4)} ${(s?.status ?? "da fare").padEnd(18)} ${by.padEnd(7)} ${job.title}`,
      );
    }
  },
};
(commands[command] ?? (() => fail(`Comandi: ${Object.keys(commands).join(", ")}`)))();
