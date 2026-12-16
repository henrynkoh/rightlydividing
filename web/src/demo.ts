import { applyCommand, claimScheduled, finishRun, initialState, localDraft, workspaceExport, type Run, type State } from "./engine.ts";
import type { Snapshot } from "./workspace";

const storageKey = "soundcare-web-demo-v1";
type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function execute(state: State, runs: Run[], at: number) {
  for (const run of runs) {
    const business = state.businesses.find((item) => item.id === run.businessId);
    if (run.status === "running" && business) finishRun(state, run.id, localDraft(run, business), at);
  }
}

export function createDemo(storage: TabStorage | undefined, now = Date.now) {
  let state = initialState();
  try {
    const saved = storage?.getItem(storageKey);
    if (saved) {
      const restored = JSON.parse(saved) as State;
      if (restored.version === 1 && restored.businesses?.length) state = restored;
    }
  } catch { /* Restricted storage must not stop an in-memory demo. */ }

  return {
    async snapshot(body?: object): Promise<Snapshot> {
      const next = structuredClone(state);
      const at = now();
      if (body) execute(next, applyCommand(next, body, at), at);
      execute(next, claimScheduled(next, at), at);
      const serialized = JSON.stringify(next);
      if (serialized.length > 1_000_000) throw new Error("This demo is full. Download entries you want to keep, then reset this tab.");
      if (serialized !== JSON.stringify(state)) {
        try { storage?.setItem(storageKey, serialized); }
        catch { /* Keep this tab usable when the browser denies session storage. */ }
        state = next;
      }
      return { state, browserConfigured: false };
    },
    reset() {
      state = initialState();
      try { storage?.removeItem(storageKey); }
      catch { /* In-memory state was already discarded. */ }
    },
  };
}

export function demoEntryHref(state: State, businessId: string, entryId: string) {
  return `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(workspaceExport(state, businessId, entryId), null, 2))}`;
}
