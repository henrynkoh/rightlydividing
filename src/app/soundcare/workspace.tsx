"use client";

import Workspace, { type Snapshot } from "../../../web/src/workspace";

async function snapshot(body?: object): Promise<Snapshot> {
  const response = await fetch("/api/soundcare", body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "SoundCare could not load.");
  return data;
}

export default function LocalWorkspace() {
  return <Workspace
    snapshot={snapshot}
    entryHref={(_, business, entry) => `/api/soundcare?${new URLSearchParams({ business, entry })}`}
  />;
}
