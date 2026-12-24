// `npm run gate`: every check a change must pass, run at the same time.
// `npm run gate:build`: production build plus the size budget.
// `npm run gate:browser [playwright args]`: browser checks against that build.
// Needs SITEOPS_SCRATCH_DB_URL; see docs/testing-tools.md.
import { spawn } from "node:child_process";
import fs from "node:fs";
import { isProtected } from "./lib/frontendOnly.mjs";
import { localEnv } from "./lib/localEnv.mjs";

process.chdir(new URL("..", import.meta.url).pathname);

const env = { ...process.env, ...localEnv() };

const running = new Set();
let interrupted = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    interrupted = true;
    for (const child of running) {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // Already gone.
      }
    }
  });
}

// Each command leads its own process group so an interrupt stops its workers
// too. "close" fires only once they have all let go of the output.
function run(command, args) {
  return new Promise((resolve) => {
    if (interrupted) return resolve({ ok: false, output: "interrupted" });
    const child = spawn(command, args, { env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    running.add(child);
    child.stdout.setEncoding("utf8").on("data", (text) => (stdout += text));
    child.stderr.setEncoding("utf8").on("data", (text) => (stderr += text));
    child.on("error", (error) => (stderr += error.message));
    child.on("close", (code) => {
      running.delete(child);
      resolve({ ok: code === 0, stdout, output: stdout + stderr });
    });
  });
}

async function check(name, work) {
  const start = performance.now();
  const { ok, output, note = "" } = await work();
  console.log(`${ok ? "pass" : "FAIL"}  ${name}  ${((performance.now() - start) / 1000).toFixed(1)}s  ${note}`);
  if (!ok) console.log(`\n${output.trimEnd()}\n`);
  return ok;
}

async function tests(shard) {
  // query.test.ts needs the disposable database; see docs/testing-tools.md.
  const args = ["vitest", "--run", `--shard=${shard}/3`, "--exclude", "lib/tools/query.test.ts"];
  const result = await run("npx", args);
  const totals = result.output.replace(/\x1b\[[0-9;]*m/g, "").match(/^\s*Tests\s+(.+)$/m);
  return { ...result, note: totals?.[1] };
}

async function frontendOnly() {
  // --no-renames lists both ends of a move, so moving a file out of a protected
  // folder counts as changing it.
  const committed = await run("git", ["diff", "--name-only", "--no-renames", "-z", "origin/main...HEAD"]);
  if (!committed.ok) return committed;
  const uncommitted = await run("git", ["status", "--porcelain", "--no-renames", "--untracked-files=all", "-z"]);
  if (!uncommitted.ok) return uncommitted;
  const paths = new Set([
    ...committed.stdout.split("\0"),
    ...uncommitted.stdout.split("\0").map((entry) => entry.slice(3)), // "XY path"
  ]);
  paths.delete("");
  const blocked = [...paths].filter(isProtected).sort();
  return {
    ok: blocked.length === 0,
    output: `Backend files may not change on this branch:\n${blocked.join("\n")}`,
    note: `${paths.size} changed files`,
  };
}

async function whitespace() {
  const base = await run("git", ["merge-base", "origin/main", "HEAD"]);
  // From the branch point, so committed and staged changes are covered too.
  return base.ok ? run("git", ["diff", "--check", base.stdout.trim()]) : base;
}

// Every build rewrites these tracked files; neither may end up in a commit.
async function keepingTracked(work) {
  const originals = ["public/sw.js", "next-env.d.ts"].map((file) => [file, fs.readFileSync(file)]);
  try {
    return await work();
  } finally {
    for (const [file, content] of originals) fs.writeFileSync(file, content);
  }
}

// The worker lists the files of one build, so the browser checks need this one.
const BUILT_WORKER = ".next/built-sw.js";

function build() {
  return keepingTracked(async () => {
    const built = await check("build", () => run("npm", ["run", "build"]));
    if (!built) return [false];
    fs.copyFileSync("public/sw.js", BUILT_WORKER);
    return [
      await check("size budget", async () => {
        const result = await run(process.execPath, ["scripts/bundle-size.mjs"]);
        return { ...result, note: `\n${result.stdout}` };
      }),
    ];
  });
}

function browser(args) {
  return keepingTracked(async () => {
    fs.copyFileSync(BUILT_WORKER, "public/sw.js");
    env.SITEOPS_TOOLS_PRODUCTION = "1";
    return [
      await check("browser", async () => {
        const result = await run("npx", ["playwright", "test", "--config=e2e/tools.config.ts", ...args]);
        const totals = result.output.match(/^\s+\d+ (passed|failed|skipped).*$/gm);
        return { ...result, note: totals?.map((line) => line.trim()).join(", ") };
      }),
    ];
  });
}

const [mode, ...args] = process.argv.slice(2);
const results =
  mode === "build"
    ? await build()
    : mode === "browser"
      ? await browser(args)
      : await Promise.all([
        check("lint", () => run("npm", ["run", "lint"])),
        ...[1, 2, 3].map((shard) => check(`tests ${shard}/3`, () => tests(shard))),
        check("frontend only", frontendOnly),
        check("whitespace", whitespace),
      ]);

const ok = !interrupted && results.every(Boolean);
console.log(ok ? "\nGate passed" : "\nGate FAILED");
process.exit(ok ? 0 : 1);
