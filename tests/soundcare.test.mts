import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { InputError, localDraft, workspaceExport } from "../src/soundcare/engine.ts";
import { browserArguments, createRuntime } from "../src/soundcare/server.ts";

async function setup(t: { after: (callback: () => Promise<void>) => void }) {
  const dir = await mkdtemp(join(tmpdir(), "soundcare-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const first = "community-briefs";
const second = "public-resource-watch";

test("due schedules dispatch independently, coalesce missed intervals, and do not duplicate", { timeout: 5000 }, async (t) => {
  const dir = await setup(t);
  let time = 10_000;
  const entered: string[] = [];
  let release!: () => void;
  let bothStarted!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const both = new Promise<void>((resolve) => { bothStarted = resolve; });
  const runtime = createRuntime(dir, async (run, business) => {
    entered.push(business.id);
    if (entered.length === 2) bothStarted();
    await gate;
    return localDraft(run, business);
  }, () => time);
  await Promise.all([first, second].map((businessId) => runtime.command({
    action: "schedule", businessId, interval: 1, workflow: "desk-brief",
  })));
  time += 181_000;
  const tick = runtime.tick();
  await both;
  assert.deepEqual(new Set(entered), new Set([first, second]));
  await runtime.tick();
  const underway = await runtime.store.read();
  assert.deepEqual(underway.runs.map((run) => run.status), ["running", "running"]);
  assert.ok(underway.schedules.every((schedule) => schedule.nextAt === 250_000));
  release();
  await tick;
  const reopened = await createRuntime(dir).store.read();
  assert.deepEqual(reopened.runs.map((run) => run.status), ["awaiting-review", "awaiting-review"]);
  assert.equal(reopened.audit.filter((event) => event.action === "Approval requested").length, 2);
});

test("Hub approval creates an unpublished, sanitized desk template; exports import as drafts", async (t) => {
  const runtime = createRuntime(await setup(t));
  const cmd = (action: string, fields: object, businessId = first) => runtime.command({ action, businessId, ...fields });
  await cmd("save-memory", { kind: "style", text: "FIRST-ONLY-SENTINEL" });
  await cmd("save-memory", { kind: "decision", text: "SECOND-ONLY-SENTINEL" }, second);
  await cmd("run", { workflow: "desk-brief" });
  const [run] = (await runtime.store.read()).runs;
  assert.match(run.draft!, /FIRST-ONLY-SENTINEL/);
  assert.doesNotMatch(run.draft!, /SECOND-ONLY-SENTINEL/);
  await assert.rejects(cmd("review", { id: run.id, verdict: "approved" }, second), { status: 404 });
  await cmd("review", { id: run.id, verdict: "approved" });
  await assert.rejects(cmd("review", { id: run.id, verdict: "approved" }), { status: 409 });
  const [entry] = (await runtime.store.read()).entries;
  assert.equal(entry.status, "draft");
  assert.doesNotMatch(entry.body, /SENTINEL/);
  const before = await runtime.store.read();
  assert.throws(() => workspaceExport(before, first, entry.id), { status: 404 });
  await assert.rejects(cmd("publish-entry", { id: entry.id }), InputError);
  await cmd("save-entry", { id: entry.id, title: "Public notice", body: "A public example.", source: "https://example.org/" });
  await cmd("publish-entry", { id: entry.id });
  const bundle = workspaceExport(await runtime.store.read(), first, entry.id);
  assert.deepEqual(bundle.entries, [{ title: "Public notice", body: "A public example.", source: "https://example.org/" }]);
  await assert.rejects(cmd("import-desk", { bundle: { ...bundle, entries: [{ title: "bad" }] } }, second), InputError);
  await cmd("import-desk", { bundle }, second);
  await cmd("import-desk", { bundle }, second);
  const entries = (await runtime.store.read()).entries.filter((record) => record.businessId === second);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].status, "draft");
});

test("paused policy and duplicate operator actions cannot bypass a browser handoff", async (t) => {
  const runtime = createRuntime(await setup(t));
  const cmd = (action: string, fields: object) => runtime.command({ action, businessId: first, ...fields });
  await cmd("run", { workflow: "browser-review" });
  const [run] = (await runtime.store.read()).runs;
  await cmd("policy", { policy: "paused" });
  await cmd("run", { workflow: "browser-review" });
  await assert.rejects(cmd("review", { id: run.id, verdict: "approved" }), { status: 409 });
  assert.equal((await runtime.store.read()).runs[1].status, "blocked");
  await cmd("policy", { policy: "review" });
  await cmd("review", { id: run.id, verdict: "approved" });
  const [handoff] = (await runtime.store.read()).handoffs;
  const results = await Promise.allSettled([
    cmd("complete-handoff", { id: handoff.id, outcome: "reviewed" }),
    cmd("complete-handoff", { id: handoff.id, outcome: "needs-follow-up" }),
  ]);
  assert.deepEqual(results.map(({ status }) => status), ["fulfilled", "rejected"]);
  const state = await runtime.store.read();
  assert.equal(state.handoffs[0].outcome, "reviewed");
  assert.equal(state.memories.length, 1);
  assert.equal(state.memories[0].kind, "decision");
  assert.equal(state.audit.filter((event) => event.action === "Browser review completed").length, 1);
});

test("expired work and worker failures are recorded without creating downstream actions", async (t) => {
  const dir = await setup(t);
  let time = 10;
  const runtime = createRuntime(dir, () => { throw new Error("worker detail"); }, () => time);
  await runtime.command({ action: "run", businessId: first, workflow: "desk-brief" });
  const [failed] = (await runtime.store.read()).runs;
  assert.equal(failed.status, "failed");
  assert.equal(failed.draft, undefined);
  await runtime.store.write((state) => { state.runs.push({ ...failed, id: "interrupted", status: "running" }); });
  time += 121_000;
  await runtime.tick();
  const state = await runtime.store.read();
  assert.equal(state.runs[1].status, "failed");
  assert.equal(state.audit.at(-1)?.action, "Interrupted run expired");
  assert.equal(state.entries.length, 0);
  assert.equal(state.handoffs.length, 0);
});

test("browser launch arguments use dedicated profiles without browser automation", () => {
  const firstProfile = browserArguments("/tmp/profile-a", "http://127.0.0.1:3000/soundcare");
  const secondProfile = browserArguments("/tmp/profile-b", "http://127.0.0.1:3000/soundcare");
  assert.notEqual(firstProfile[0], secondProfile[0]);
  assert.match(firstProfile[0], /^--user-data-dir=/);
  assert.ok(firstProfile.includes("--disable-sync"));
  assert.ok(!firstProfile.some((flag) => flag.includes("debugging")));
});
