import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import {
  applyCommand, claimScheduled, finishRun, initialState, InputError, localDraft, recordLaunch, recordSlackDelivery,
  type Business, type Run, type State,
} from "./engine.ts";
import { createSlackSender, type SlackSender } from "./slack.ts";

type DraftWorker = (run: Run, business: Business) => string | Promise<string>;

export function createStore(directory: string) {
  const file = join(directory, "state.json");
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<State> {
    let raw: string;
    try { raw = await readFile(file, "utf8"); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return initialState();
      throw error;
    }
    const state = JSON.parse(raw) as State;
    if (state.version !== 1) throw new Error("Unsupported SoundCare storage version.");
    return state;
  }

  function write<T>(mutate: (state: State) => T | Promise<T>): Promise<T> {
    const next = queue.then(async () => {
      const state = await load();
      const before = JSON.stringify(state);
      const result = await mutate(state);
      const after = JSON.stringify(state);
      if (before !== after) {
        await mkdir(directory, { recursive: true, mode: 0o700 });
        const temp = join(directory, `.state-${randomUUID()}.tmp`);
        try {
          const handle = await open(temp, "wx", 0o600);
          try { await handle.writeFile(after); await handle.sync(); } finally { await handle.close(); }
          await rename(temp, file);
        } finally { await rm(temp, { force: true }); }
      }
      return result;
    });
    queue = next.catch(() => undefined);
    return next;
  }

  return { read: load, write };
}

export function createRuntime(directory: string, worker: DraftWorker = localDraft, now = Date.now, slack?: SlackSender) {
  const store = createStore(directory);
  let sendingSlack = false;

  function writeHub<T>(mutate: (state: State, at: number) => T) {
    return store.write((state) => {
      const previous = slack && new Map(state.runs.map(({ id, status }) => [id, status]));
      const at = now();
      const result = mutate(state, at);
      if (previous) {
        for (const { id, workflow, status } of state.runs) {
          if (status !== "running" && status !== previous.get(id)) {
            (state.slackOutbox ??= []).push({ runId: id, workflow, status, attempts: 0, nextAt: at });
          }
        }
      }
      return result;
    });
  }

  async function flushSlack() {
    if (!slack || sendingSlack) return;
    sendingSlack = true;
    try {
      const [next] = (await store.read()).slackOutbox ?? [];
      if (!next || next.nextAt > now()) return;
      const result = await slack({ runId: next.runId, workflow: next.workflow, status: next.status });
      await store.write((state) => {
        const head = state.slackOutbox?.[0];
        if (!head || head.runId !== next.runId || head.status !== next.status) return;
        const at = now();
        if (typeof result === "string" || ++head.attempts >= 5) {
          state.slackOutbox?.shift();
          recordSlackDelivery(state, head.runId, typeof result === "string" ? result : "retry-limit", at);
        } else {
          head.nextAt = at + Math.max(5_000 * 2 ** (head.attempts - 1), result.retryAfterMs ?? 0);
        }
      });
    } finally { sendingSlack = false; }
  }

  async function execute(runs: Run[]) {
    if (!runs.some((run) => run.status === "running")) return;
    const { businesses } = await store.read();
    await Promise.all(runs.filter((run) => run.status === "running").map(async (run) => {
      const business = businesses.find((candidate) => candidate.id === run.businessId);
      let draft = null;
      try { if (business) draft = await worker(run, business); }
      catch { /* only the run status is persisted; worker errors are not public drafts */ }
      await writeHub((state, at) => finishRun(state, run.id, draft, at));
    }));
  }

  return {
    directory,
    store,
    async command(command: unknown) {
      await execute(await writeHub((state, at) => applyCommand(state, command, at)));
    },
    async tick() {
      const runs = await writeHub(claimScheduled);
      await Promise.all([execute(runs), flushSlack()]);
    },
  };
}

type AppGlobal = typeof globalThis & {
  soundcareLocal?: ReturnType<typeof createRuntime>;
  soundcareClock?: ReturnType<typeof setInterval>;
};
const app = globalThis as AppGlobal;

export function getRuntime() {
  if (app.soundcareLocal) return app.soundcareLocal;
  const secret = process.env.SOUNDCARE_SLACK_WEBHOOK_URL;
  let sender;
  if (secret?.trim()) {
    try { sender = createSlackSender(secret); }
    catch { console.warn("SoundCare Slack updates disabled: invalid incoming webhook configuration."); }
  }
  return app.soundcareLocal = createRuntime(resolve(process.env.SOUNDCARE_DATA_DIR || ".soundcare"), localDraft, Date.now, sender);
}

export function startScheduler() {
  if (app.soundcareClock) return;
  const tick = () => {
    void getRuntime().tick().catch((error: unknown) => console.error("SoundCare scheduler:", error));
  };
  app.soundcareClock = setInterval(tick, 5_000);
  app.soundcareClock.unref();
  tick();
}

export function browserConfigured() {
  const executable = process.env.SOUNDCARE_CHROME;
  return Boolean(executable && isAbsolute(executable));
}

export function browserArguments(profile: string, target: string) {
  return [
    `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    "--disable-sync", "--disable-extensions", "--new-window", target,
  ];
}

async function prepareBrowserProfile(profile: string) {
  const defaultProfile = join(profile, "Default");
  await mkdir(defaultProfile, { recursive: true, mode: 0o700 });
  try {
    // Set conservative defaults for fresh profiles; never read or overwrite Chromium state.
    await writeFile(join(defaultProfile, "Preferences"), JSON.stringify({
      credentials_enable_service: false,
      profile: { password_manager_enabled: false },
      autofill: { credit_card_enabled: false },
    }), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}

export async function launchHandoff(businessId: unknown, handoffId: unknown, origin: string) {
  const executable = process.env.SOUNDCARE_CHROME;
  if (!executable || !isAbsolute(executable)) {
    throw new InputError("Configure SOUNDCARE_CHROME with an absolute Chromium executable path.", 503);
  }
  try { await access(executable, constants.X_OK); }
  catch { throw new InputError("The configured Chromium executable is not runnable.", 503); }

  const runtime = getRuntime();
  await runtime.store.write(async (state) => {
    const business = state.businesses.find((candidate) => candidate.id === businessId);
    const handoff = state.handoffs.find((candidate) => candidate.id === handoffId && candidate.businessId === businessId);
    if (!business || !handoff) throw new InputError("Handoff not found.", 404);
    if (business.policy === "paused" || handoff.outcome) throw new InputError("This handoff is not open for launch.", 409);

    // Both path components and the internal launch target are server-generated.
    const profile = join(runtime.directory, "browser-profiles", business.id);
    await prepareBrowserProfile(profile);
    const target = new URL("/soundcare", origin);
    target.search = new URLSearchParams({ business: business.id, handoff: handoff.id }).toString();
    await new Promise<void>((complete, fail) => {
      const env = { ...process.env };
      delete env.SOUNDCARE_SLACK_WEBHOOK_URL;
      const child = spawn(executable, browserArguments(profile, target.href), { detached: true, stdio: "ignore", env });
      child.once("error", () => fail(new InputError("The local browser process could not be started.", 503)));
      child.once("spawn", () => { child.unref(); complete(); });
    });
    recordLaunch(state, business.id, handoff.id, Date.now());
  });
}
