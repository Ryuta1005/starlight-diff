import { execFileSync, spawnSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const bugDir = dirname(fileURLToPath(import.meta.url));
const workspace = fileURLToPath(new URL("../../../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: workspace, encoding: "utf8" });
const base = git("rev-parse", "origin/main").trim();
const root = join(bugDir, "comparison-snapshots");
const evidenceDir = join(bugDir, "comparison-results");
await mkdir(evidenceDir, { recursive: true });
const indexBefore = git("ls-files", "--stage", "-z");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const sourcePaths = git(
  "ls-files",
  "-z",
  "packages",
  "docs",
  "example",
  "package.json",
  "package-lock.json",
  "biome.json",
)
  .split("\0")
  .filter(Boolean);
const fingerprints = async () =>
  Object.fromEntries(
    await Promise.all(sourcePaths.map(async (path) => [path, hash(await readFile(join(workspace, path)))])),
  );
const before = await fingerprints();
const snapshots = { base: join(root, "base"), fixed: join(root, "fixed") };
for (const path of Object.values(snapshots)) await mkdir(path, { recursive: true });
const archive = execFileSync("git", ["archive", base], { cwd: workspace, maxBuffer: 32 * 1024 * 1024 });
execFileSync("tar", ["-x", "-C", snapshots.base], { input: archive });
for (const path of sourcePaths) {
  await mkdir(dirname(join(snapshots.fixed, path)), { recursive: true });
  await cp(join(workspace, path), join(snapshots.fixed, path));
}
// Share exact installed versions, but resolve the plugin to each snapshot,
// never through the workspace's starlight-diff package symlink.
for (const snapshot of Object.values(snapshots)) {
  await mkdir(join(snapshot, "node_modules"));
  for (const name of await readdir(join(workspace, "node_modules"))) {
    if (name === "starlight-diff" || name === "docs" || name === "example" || name === ".cache") continue;
    await symlink(join(workspace, "node_modules", name), join(snapshot, "node_modules", name));
  }
  await symlink(join(snapshot, "packages/starlight-diff"), join(snapshot, "node_modules/starlight-diff"));
}
const testBlock = (source) =>
  source.slice(
    source.indexOf(
      "test(" +
        (source.includes('test("shows current source differences') ? '"' : "'") +
        "shows current source differences",
    ),
    source.indexOf("test(" + (source.includes('test("refreshes sidebar') ? '"' : "'") + "refreshes sidebar"),
  );
const normalize = (source) =>
  source
    .replace(/\s+/g, "")
    .replaceAll('"', "'")
    .replace(/,([)\]}])/g, "$1");
const testPath = "packages/starlight-diff/tests/line-diff.spec.ts";
const blocks = Object.fromEntries(
  await Promise.all(
    Object.entries(snapshots).map(async ([label, snapshot]) => [
      label,
      testBlock(await readFile(join(snapshot, testPath), "utf8")),
    ]),
  ),
);
if (!blocks.base || normalize(blocks.base) !== normalize(blocks.fixed))
  throw new Error("Live-edit test differs beyond formatting; stop comparison.");
const metadata = {
  base,
  localMain: git("rev-parse", "main").trim(),
  fixedHead: git("rev-parse", "HEAD").trim(),
  fixedIncludesUncommittedChanges: true,
  normalizedLiveEditTestEqual: true,
  node: process.version,
  dependencies: Object.fromEntries(
    await Promise.all(
      ["astro", "@astrojs/starlight", "@playwright/test"].map(async (name) => [
        name,
        JSON.parse(await readFile(join(workspace, "node_modules", name, "package.json"), "utf8")).version,
      ]),
    ),
  ),
  runs: [],
};
for (let repetition = 1; repetition <= 3; repetition++) {
  for (const [label, snapshot] of Object.entries(snapshots)) {
    const output = join(evidenceDir, `${label}-${repetition}`);
    const result = spawnSync(
      process.execPath,
      [
        join(workspace, "node_modules/@playwright/test/cli.js"),
        "test",
        "--config",
        join(bugDir, "comparison.config.ts"),
        "--output",
        output,
      ],
      {
        cwd: workspace,
        env: { ...process.env, COMPARISON_SNAPSHOT: snapshot, ASTRO_TELEMETRY_DISABLED: "1" },
        encoding: "utf8",
        maxBuffer: 8 * 1024 * 1024,
      },
    );
    const log = (result.stdout ?? "") + (result.stderr ?? "");
    await writeFile(join(evidenceDir, `${label}-${repetition}.log`), log);
    metadata.runs.push({
      label,
      repetition,
      exitCode: result.status,
      signal: result.signal,
      aborted: log.includes("ERR_ABORTED"),
      emptyResponse: log.includes("ERR_EMPTY_RESPONSE"),
      log: `${label}-${repetition}.log`,
    });
    console.log(`=== ${label} ${repetition}: exit ${result.status} ===\n${log}`);
  }
}
metadata.indexUnchanged = indexBefore === git("ls-files", "--stage", "-z");
metadata.sourceUnchanged = JSON.stringify(before) === JSON.stringify(await fingerprints());
metadata.fingerprints = before;
await writeFile(join(evidenceDir, "summary.json"), JSON.stringify(metadata, null, 2) + "\n");
if (!metadata.indexUnchanged || !metadata.sourceUnchanged)
  throw new Error("Workspace source or index changed during comparison.");
console.log(JSON.stringify({ ...metadata, fingerprints: undefined }, null, 2));
