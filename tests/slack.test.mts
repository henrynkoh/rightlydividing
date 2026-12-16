import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { localDraft, type State } from "../src/soundcare/engine.ts";
import { createRuntime } from "../src/soundcare/server.ts";
import { createSlackSender } from "../src/soundcare/slack.ts";

const webhook = "https://hooks.slack.com/services/T_TEST/B_TEST/fixture-not-a-secret";
const businessId = "community-briefs";
const runCommand = { action: "run", businessId, workflow: "desk-brief" };

async function setup(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), "soundcare-slack-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("Hub transitions deliver minimized payloads over HTTP, in order, and never backfill", async (t) => {
  const dir = await setup(t);
  const payloads: object[] = [];
  const receiver = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    payloads.push(JSON.parse(raw));
    res.end("ok");
  });
  await new Promise<void>((ready) => receiver.listen(0, "127.0.0.1", ready));
  t.after(() => new Promise<void>((closed) => receiver.close(() => closed())));
  const address = receiver.address();
  assert.ok(address && typeof address === "object");

  const disabled = createRuntime(dir);
  await disabled.command(runCommand);
  assert.equal((await disabled.store.read()).slackOutbox, undefined);

  const sender = createSlackSender(webhook, async (url, init) => {
    assert.equal(url, webhook);
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "manual");
    return fetch(`http://127.0.0.1:${address.port}`, init);
  });
  const runtime = createRuntime(dir, localDraft, Date.now, sender);
  await runtime.tick();
  assert.equal(payloads.length, 0);

  await runtime.command({ action: "save-memory", businessId, kind: "rule", text: "private-memory-sentinel" });
  await runtime.command(runCommand);
  const { runs, slackOutbox } = await runtime.store.read();
  const id = runs[1].id;
  assert.match(runs[1].draft!, /private-memory-sentinel/);
  assert.equal(slackOutbox?.length, 1);
  assert.equal(payloads.length, 0);
  await runtime.command({ action: "review", businessId, id, verdict: "approved" });
  await assert.rejects(runtime.command({ action: "review", businessId, id, verdict: "approved" }), { status: 409 });
  await runtime.tick();
  await runtime.tick();
  await runtime.tick();
  const flags = { mrkdwn: false, unfurl_links: false, unfurl_media: false };
  assert.deepEqual(payloads, [
    { ...flags, text: `SoundCare Hub · Approval needed · Community brief · Run ${id.slice(0, 8)}. Review in the local Hub.` },
    { ...flags, text: `SoundCare Hub · Run approved · Community brief · Run ${id.slice(0, 8)}.` },
  ]);
  const reopened = await createRuntime(dir).store.read();
  assert.deepEqual(reopened.slackOutbox, []);
  assert.equal(reopened.audit.filter((event) => event.action === "Slack update delivered").length, 2);
  assert.doesNotMatch(JSON.stringify(reopened), /hooks\.slack\.com/);
});

test("scheduled, rejected, blocked, failed, and expired runs enqueue the expected status once", async (t) => {
  const dir = await setup(t);
  let time = 10;
  const statuses: string[] = [];
  const runtime = createRuntime(dir, (run, business) => {
    if (run.workflow === "browser-review") throw new Error("private-error-sentinel");
    return localDraft(run, business);
  }, () => time, async (update) => { statuses.push(update.status); return "delivered"; });
  await runtime.command({ ...runCommand, action: "schedule", interval: 1 });
  time += 60_000;
  await runtime.tick();
  const [scheduled] = (await runtime.store.read()).runs;
  await runtime.command({ action: "review", businessId, id: scheduled.id, verdict: "rejected" });
  await runtime.command({ action: "policy", businessId, policy: "paused" });
  await runtime.command(runCommand);
  await runtime.command({ action: "policy", businessId, policy: "review" });
  await runtime.command({ ...runCommand, workflow: "browser-review" });
  await runtime.command({ action: "toggle-schedule", businessId, id: (await runtime.store.read()).schedules[0].id, active: false });
  await runtime.store.write((state: State) => {
    state.runs.push({
      ...scheduled, id: "00000000-0000-4000-8000-000000000001", at: time - 121_000, status: "running",
    });
  });
  for (let count = 0; count < 7; count++) await runtime.tick();
  assert.deepEqual(statuses, ["awaiting-review", "rejected", "blocked", "failed", "failed"]);
});

test("webhook rate limits survive restart and transient failure does not block Hub", async (t) => {
  const dir = await setup(t);
  let time = 20;
  let calls = 0;
  const sender = createSlackSender(webhook, async () => {
    calls++;
    if (calls === 1) return new Response("rate limit", { status: 429, headers: { "Retry-After": "30" } });
    if (calls === 2) throw new Error(webhook);
    if (calls === 3) return new Response("ok");
    return new Response("invalid webhook", { status: 403 });
  });
  const runtime = createRuntime(dir, localDraft, () => time, sender);
  await runtime.command(runCommand);
  await Promise.all([runtime.tick(), runtime.tick()]);
  assert.equal(calls, 1);
  const restarted = createRuntime(dir, localDraft, () => time, sender);
  const [run] = (await restarted.store.read()).runs;
  await restarted.command({ action: "review", businessId, id: run.id, verdict: "approved" });
  time += 29_999;
  await restarted.tick();
  assert.equal(calls, 1);
  time++;
  await restarted.tick();
  assert.equal(calls, 2);
  time += 10_000;
  await restarted.tick();
  await restarted.tick();
  const state = await restarted.store.read();
  assert.equal(calls, 4);
  assert.equal(state.runs[0].status, "approved");
  assert.equal(state.entries.length, 1);
  assert.deepEqual(state.slackOutbox, []);
  assert.deepEqual(state.audit.slice(-2).map((event) => event.action), [
    "Slack update delivered", "Slack rejected update; check webhook",
  ]);
  assert.doesNotMatch(JSON.stringify(state), /hooks\.slack\.com|invalid webhook/);
});

test("a persistent Slack outage stops retrying and leaves an audit record", async (t) => {
  const dir = await setup(t);
  let time = 0;
  let calls = 0;
  const runtime = createRuntime(dir, localDraft, () => time, createSlackSender(webhook, async () => {
    calls++;
    return new Response("outage detail", { status: 503 });
  }));
  await runtime.command(runCommand);
  for (let count = 0; count < 7; count++) {
    await runtime.tick();
    time += 60_000;
  }
  const state = await runtime.store.read();
  assert.equal(calls, 5);
  assert.equal(state.runs[0].status, "awaiting-review");
  assert.deepEqual(state.slackOutbox, []);
  assert.equal(state.audit.at(-1)?.action, "Slack update not delivered after retries");
  assert.doesNotMatch(JSON.stringify(state), /outage detail/);
});

test("non-Slack URLs are rejected without echoing the secret", () => {
  for (const url of [
    webhook.replace("https:", "http:"),
    webhook.replace("hooks.slack.com", "hooks.slack.com.example.org"),
    webhook.replace("hooks.slack.com", "name:secret@hooks.slack.com"),
    `${webhook}?query=value`,
  ]) {
    assert.throws(() => createSlackSender(url), (error: unknown) =>
      error instanceof Error && !error.message.includes(url) && /incoming webhook URL/.test(error.message));
  }
});
