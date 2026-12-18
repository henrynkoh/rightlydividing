import { publicResourceBrief } from "./brief-template.ts";

const randomUUID = () => globalThis.crypto.randomUUID();

export const workflows = ["desk-brief", "browser-review"] as const;
export const kinds = ["rule", "style", "decision"] as const;
export const outcomes = ["reviewed", "needs-follow-up"] as const;
export type Workflow = (typeof workflows)[number];
export type Kind = (typeof kinds)[number];
export type Outcome = (typeof outcomes)[number];
export type Business = { id: string; name: string; focus: string; policy: "review" | "paused" };
export type Schedule = { id: string; businessId: string; workflow: Workflow; interval: number; nextAt: number; active: boolean };
export type Memory = { id: string; businessId: string; kind: Kind; text: string; at: number };
type BriefTemplate = typeof publicResourceBrief.id;
export type Run = {
  id: string; businessId: string; workflow: Workflow; at: number;
  status: "running" | "awaiting-review" | "approved" | "rejected" | "blocked" | "failed";
  context: Memory[]; draft?: string; template?: BriefTemplate;
};
export type Handoff = { id: string; businessId: string; runId: string; at: number; outcome?: Outcome };
export type Entry = {
  id: string; businessId: string; at: number; title: string; body: string;
  source?: string; status: "draft" | "published"; origin: "hub" | "operator" | "import"; template?: BriefTemplate;
};
export type Event = {
  id: string; businessId: string; at: number; action: string; target: string;
  actor: "system" | "operator";
};
export type SlackUpdate = { runId: string; workflow: Workflow; status: Exclude<Run["status"], "running"> };
export type SlackPending = SlackUpdate & { attempts: number; nextAt: number };
export type State = {
  version: 1; businesses: Business[]; schedules: Schedule[]; memories: Memory[];
  runs: Run[]; handoffs: Handoff[]; entries: Entry[]; audit: Event[];
  slackOutbox?: SlackPending[];
};

export class InputError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export function initialState(): State {
  return {
    version: 1,
    businesses: [
      { id: "community-briefs", name: "Community Briefs", focus: "Public community resources and event summaries", policy: "review" },
      { id: "public-resource-watch", name: "Public Resource Watch", focus: "Human checks of public resource links", policy: "review" },
    ],
    schedules: [], memories: [], runs: [], handoffs: [], entries: [], audit: [],
  };
}

function log(state: State, businessId: string, action: string, target: string, at: number, actor: Event["actor"] = "operator") {
  state.audit.push({ id: randomUUID(), businessId, at, action, target, actor });
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InputError("Expected an object.");
  return value as Record<string, unknown>;
}

function text(value: unknown, name: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new InputError(`${name} must be 1–${max} characters.`);
  }
  return value.trim();
}

function option<const T extends readonly string[]>(value: unknown, options: T, name: string): T[number] {
  if (typeof value !== "string" || !options.includes(value)) throw new InputError(`Invalid ${name}.`);
  return value;
}

function item<T extends { id: string }>(items: T[], id: unknown, name: string): T {
  const found = items.find((record) => record.id === id);
  if (!found) throw new InputError(`${name} not found.`, 404);
  return found;
}

function conflict(message: string): never { throw new InputError(message, 409); }

function sourceUrl(value: unknown) {
  if (value === undefined || value === "") return undefined;
  const source = text(value, "Source", 400);
  let url: URL;
  try { url = new URL(source); } catch { throw new InputError("Source must be a public HTTPS link without credentials."); }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new InputError("Source must be a public HTTPS link without credentials.");
  }
  return url.href;
}

export function hasOpenPublicResourceBrief(state: State, businessId: string) {
  return state.runs.some((run) => run.businessId === businessId && run.template === publicResourceBrief.id
    && (run.status === "running" || run.status === "awaiting-review"));
}

function createRun(state: State, business: Business, workflow: Workflow, at: number, actor: Event["actor"], template?: BriefTemplate): Run {
  const run: Run = {
    id: randomUUID(), businessId: business.id, workflow, at,
    ...(template ? { template } : {}),
    status: business.policy === "paused" ? "blocked" : "running",
    context: state.memories.filter((entry) => entry.businessId === business.id)
      .sort((a, b) => a.at - b.at).slice(-8).map((entry) => ({ ...entry })),
  };
  state.runs.push(run);
  log(state, business.id, run.status === "blocked" ? "Run blocked by policy" : "Run started", run.id, at, actor);
  return run;
}

export function claimScheduled(state: State, at: number): Run[] {
  for (const run of state.runs) {
    if (run.status === "running" && at - run.at >= 120_000) {
      run.status = "failed";
      log(state, run.businessId, "Interrupted run expired", run.id, at, "system");
    }
  }
  return state.schedules.flatMap((schedule) => {
    if (!schedule.active || schedule.nextAt > at) return [];
    const business = item(state.businesses, schedule.businessId, "Business");
    const interval = schedule.interval * 60_000;
    schedule.nextAt += (Math.floor((at - schedule.nextAt) / interval) + 1) * interval;
    return [createRun(state, business, schedule.workflow, at, "system")];
  });
}

function deskTemplate(business: Business, template?: BriefTemplate) {
  if (template === publicResourceBrief.id) return publicResourceBrief.placeholder;
  return `Prepare a public information brief about ${business.focus}. Verify sources and replace this template with confirmed information before publication.`;
}

export function localDraft(run: Run, business: Business) {
  const prompt = run.template === publicResourceBrief.id
    ? [`Prepare an update about ${business.focus}.`, "", ...publicResourceBrief.checklist
      .map((step, index) => `${index + 1}. ${step}`)].join("\n")
    : run.workflow === "desk-brief"
      ? deskTemplate(business)
      : `Review public sources about ${business.focus} in an isolated browser. Report only the review outcome to SoundCare.`;
  const context = run.context.map(({ kind, text }) => `• ${kind}: ${text}`).join("\n");
  return context ? `${prompt}\n\nWorkspace memory at run start:\n${context}` : prompt;
}

export function finishRun(state: State, id: string, draft: string | null, at: number) {
  const run = item(state.runs, id, "Run");
  if (run.status !== "running") return;
  const business = item(state.businesses, run.businessId, "Business");
  if (business.policy === "paused") {
    run.status = "blocked";
    log(state, business.id, "Run blocked by policy", id, at, "system");
    return;
  }
  run.status = draft === null ? "failed" : "awaiting-review";
  if (draft !== null) run.draft = draft;
  log(state, business.id, draft === null ? "Run failed" : "Approval requested", id, at, "system");
}

export function workspaceExport(state: State, id: string, entryId: string) {
  item(state.businesses, id, "Business");
  const { title, body, source } = item(
    state.entries.filter((entry) => entry.businessId === id && entry.status === "published"), entryId, "Published entry",
  );
  return {
    format: "soundcare-desk-v1",
    entries: [{ title, body, source }],
  };
}

function entryFields(raw: Record<string, unknown>) {
  return { title: text(raw.title, "Title", 120), body: text(raw.body, "Body", 4000), source: sourceUrl(raw.source) };
}

export function applyCommand(state: State, value: unknown, at: number): Run[] {
  const data = object(value);
  if (data.action === "create-business") {
    const business: Business = {
      id: randomUUID(), name: text(data.name, "Name", 70), focus: text(data.focus, "Focus", 180), policy: "review",
    };
    state.businesses.push(business);
    log(state, business.id, "Business created", business.id, at);
    return [];
  }
  const business = item(state.businesses, data.businessId, "Business");
  const id = business.id;
  const own = <T extends { id: string; businessId: string }>(items: T[], name: string) =>
    item(items.filter((record) => record.businessId === id), data.id, name);

  switch (data.action) {
    case "policy": {
      const policy = option(data.policy, ["review", "paused"], "policy");
      if (policy !== business.policy) {
        business.policy = policy;
        log(state, id, policy === "paused" ? "Policy paused" : "Policy resumed", id, at);
      }
      break;
    }
    case "run": return [createRun(state, business, option(data.workflow, workflows, "workflow"), at, "operator")];
    case "run-public-resource-brief": {
      if (business.policy === "paused") conflict("Resume the business policy before starting a template run.");
      if (hasOpenPublicResourceBrief(state, id)) conflict("Finish the open public resource brief before starting another.");
      return [createRun(state, business, "desk-brief", at, "operator", publicResourceBrief.id)];
    }
    case "schedule": {
      const interval = data.interval;
      if (typeof interval !== "number" || !Number.isInteger(interval) || interval < 1 || interval > 10_080) {
        throw new InputError("Interval must be 1–10080 minutes.");
      }
      const schedule: Schedule = {
        id: randomUUID(), businessId: id, workflow: option(data.workflow, workflows, "workflow"),
        interval, nextAt: at + interval * 60_000, active: true,
      };
      state.schedules.push(schedule);
      log(state, id, "Schedule created", schedule.id, at);
      break;
    }
    case "toggle-schedule": {
      const schedule = own(state.schedules, "Schedule");
      if (typeof data.active !== "boolean") throw new InputError("Invalid schedule state.");
      if (schedule.active !== data.active) {
        schedule.active = data.active;
        if (schedule.active) schedule.nextAt = at + schedule.interval * 60_000;
        log(state, id, schedule.active ? "Schedule resumed" : "Schedule paused", schedule.id, at);
      }
      break;
    }
    case "save-memory": {
      const kind = option(data.kind, kinds, "memory category");
      const entryText = text(data.text, "Memory", 400);
      const updating = data.id !== undefined;
      const entry = !updating
        ? { id: randomUUID(), businessId: id, kind, text: entryText, at }
        : own(state.memories, "Memory");
      Object.assign(entry, { kind, text: entryText, at });
      if (!updating) state.memories.push(entry);
      log(state, id, "Memory saved", entry.id, at);
      break;
    }
    case "delete-memory": {
      const entry = own(state.memories, "Memory");
      state.memories = state.memories.filter((memory) => memory !== entry);
      log(state, id, "Memory removed", entry.id, at);
      break;
    }
    case "review": {
      const run = own(state.runs, "Run");
      const verdict = option(data.verdict, ["approved", "rejected"], "verdict");
      if (run.status !== "awaiting-review") conflict("This run has already changed.");
      if (verdict === "approved" && business.policy === "paused") conflict("Resume the business policy before approving.");
      run.status = verdict;
      log(state, id, verdict === "approved" ? "Run approved" : "Run rejected", run.id, at);
      if (verdict === "rejected") break;
      if (run.workflow === "browser-review") {
        const handoff = { id: randomUUID(), businessId: id, runId: run.id, at };
        state.handoffs.push(handoff);
        log(state, id, "Browser handoff prepared", handoff.id, at, "system");
      } else {
        const entry: Entry = {
          id: randomUUID(), businessId: id, at,
          title: run.template === publicResourceBrief.id ? publicResourceBrief.title : "Community information brief",
          ...(run.template ? { template: run.template } : {}),
          body: deskTemplate(business, run.template), status: "draft", origin: "hub",
        };
        state.entries.push(entry);
        log(state, id, "Desk draft created", entry.id, at, "system");
      }
      break;
    }
    case "complete-handoff": {
      const handoff = own(state.handoffs, "Handoff");
      if (business.policy === "paused") conflict("Resume the business policy before recording an outcome.");
      if (handoff.outcome) conflict("This handoff is already complete.");
      const outcome = option(data.outcome, outcomes, "outcome");
      handoff.outcome = outcome;
      const memory: Memory = {
        id: randomUUID(), businessId: id, kind: "decision", at,
        text: outcome === "reviewed" ? "Human browser handoff marked reviewed." : "Human browser handoff needs follow-up.",
      };
      state.memories.push(memory);
      log(state, id, outcome === "reviewed" ? "Browser review completed" : "Browser follow-up requested", handoff.id, at);
      log(state, id, "Browser decision saved to SCdb", memory.id, at, "system");
      break;
    }
    case "save-entry": {
      const fields = entryFields(data);
      if (data.id !== undefined) {
        const entry = own(state.entries, "Desk entry");
        if (entry.status !== "draft") conflict("Only a draft can be edited.");
        Object.assign(entry, fields);
        log(state, id, "Desk draft updated", entry.id, at);
      } else {
        const entry: Entry = { ...fields, id: randomUUID(), businessId: id, at, status: "draft", origin: "operator" };
        state.entries.push(entry);
        log(state, id, "Desk draft created", entry.id, at);
      }
      break;
    }
    case "publish-entry": {
      const entry = own(state.entries, "Desk entry");
      if (entry.status !== "draft") conflict("This entry is already published.");
      if (business.policy === "paused") conflict("Resume the business policy before publishing.");
      if (entry.origin === "hub" && (!entry.source || entry.body === deskTemplate(business, entry.template))) {
        throw new InputError("Replace the template and add a public source before publishing a Hub-generated draft.");
      }
      entry.status = "published";
      log(state, id, "Desk entry published locally", entry.id, at);
      break;
    }
    case "import-desk": {
      const bundle = object(data.bundle);
      if (bundle.format !== "soundcare-desk-v1" || !Array.isArray(bundle.entries) || bundle.entries.length < 1 || bundle.entries.length > 50) {
        throw new InputError("Select a SoundCare desk export containing 1–50 entries.");
      }
      const entries = bundle.entries.map((entry) => entryFields(object(entry)));
      for (const fields of entries) {
        const duplicate = state.entries.some((entry) => entry.businessId === id &&
          entry.title === fields.title && entry.body === fields.body && entry.source === fields.source);
        if (duplicate) continue;
        const entry: Entry = { ...fields, id: randomUUID(), businessId: id, at, status: "draft", origin: "import" };
        state.entries.push(entry);
        log(state, id, "Community entry imported for review", entry.id, at);
      }
      break;
    }
    default: throw new InputError("Unknown action.");
  }
  return [];
}

export function recordLaunch(state: State, businessId: string, handoffId: string, at: number) {
  log(state, businessId, "Local browser launch requested", handoffId, at);
}

export function recordSlackDelivery(state: State, runId: string, outcome: "delivered" | "rejected" | "retry-limit", at: number) {
  const run = item(state.runs, runId, "Run");
  const action = {
    delivered: "Slack update delivered",
    rejected: "Slack rejected update; check webhook",
    "retry-limit": "Slack update not delivered after retries",
  }[outcome];
  log(state, run.businessId, action, runId, at, "system");
}
