import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { publicResourceBrief } from "./brief-template";
import { hasOpenPublicResourceBrief, type Business, type Entry, type Memory, type Run, type State, type Workflow } from "./engine";
import styles from "./workspace.module.css";

const products = [
  { id: "hub", name: "Hub", detail: "Runs & approvals", icon: "grid" },
  { id: "browser", name: "Browser", detail: "Local profiles", icon: "browser" },
  { id: "memory", name: "SCdb", detail: "Workspace memory", icon: "memory" },
  { id: "desk", name: "SCdesk", detail: "Community desk", icon: "desk" },
] as const;
type Product = (typeof products)[number]["id"];
const workflowNames: Record<Workflow, string> = { "desk-brief": "Community brief", "browser-review": "Public source review" };
const runName = (run: Run) => run.template === publicResourceBrief.id ? publicResourceBrief.title : workflowNames[run.workflow];
const intros: Record<Product, { title: string; description: string }> = {
  hub: { title: "Operations Hub", description: "Run parallel schedules, review work, and see what changed across your businesses." },
  browser: { title: "SoundCare Browser", description: "Open an approved review in a separate local Chromium profile for this business." },
  memory: { title: "Workspace memory", description: "Give future runs the rules, style, and decisions that belong to this business." },
  desk: { title: "Community desk", description: "Review public information locally and exchange published entries as files." },
};

const paths = {
  logo: "M3 12h4l3-7 4 14 3-7h4",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  browser: "M3 5h18v14H3z M3 9h18 M6 7h.01 M9 7h.01",
  memory: "M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0",
  desk: "M4 4h16v13H9l-5 3V4z M8 8h8 M8 12h6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 7v5l3 2",
  check: "m5 12 4 4L19 6",
  shield: "m12 22 4-2a7 7 0 0 0 4-6V6l-8-4-8 4v8a7 7 0 0 0 4 6z M9 12l2 2 4-4",
  activity: "M3 12h4l3-6 4 12 3-6h4",
  arrow: "M5 12h14 m-6-6 6 6-6 6",
  plus: "M12 5v14 M5 12h14",
} as const;

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "purple" }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const heading = useId();
  return <section aria-labelledby={heading} className={styles.panel}><div className={styles.panelHeading}><h2 id={heading}>{title}</h2>{note && <p>{note}</p>}</div>{children}</section>;
}

function Checklist({ label, steps }: { label: string; steps: readonly string[] }) {
  return <details className={styles.details}>
    <summary>{label}</summary>
    <ol className={styles.checklist}>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
  </details>;
}

const dateLabel = (time: number) => new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export type Snapshot = { state: State; browserConfigured: boolean };
type EntryHref = (state: State, businessId: string, entryId: string) => string;
type Send = (action: string, values?: Record<string, unknown>, notice?: string) => Promise<boolean>;
const handoffGuide = "SoundCare — public source review\n\n"
  + "1. Follow the SoundCare GitHub README to start the desktop workspace with a standard local Chromium executable.\n"
  + "2. In your desktop Hub, switch to the intended business and start a Public source review. Approve the desktop run.\n"
  + "3. Open its isolated profile under Browser. Review public sources manually; do not enter credentials or payment details for this review.\n"
  + "4. Record the outcome in the desktop workspace. You can manually record a demo outcome in the web tab too.\n\n"
  + "This checklist contains no browser data or secret. The web session and desktop workspace do not sync.\n";

function values(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget).entries());
}

export default function Workspace({ snapshot, entryHref, browserGuideHref }: {
  snapshot: (body?: object) => Promise<Snapshot>;
  entryHref: EntryHref;
  browserGuideHref?: string;
}) {
  const demo = Boolean(browserGuideHref);
  const [product, setProduct] = useState<Product>("hub");
  const [selected, setSelected] = useState("");
  const [targetHandoff, setTargetHandoff] = useState("");
  const [data, setData] = useState<Snapshot>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const serial = useRef(0);
  const pending = useRef(false);

  const refresh = useCallback(async (signal: AbortSignal) => {
    if (pending.current) return;
    const request = ++serial.current;
    try {
      const current = await snapshot();
      if (!signal.aborted && request === serial.current) setData(current);
    } catch (reason) {
      if (!signal.aborted && request === serial.current) setError((reason as Error).message);
    }
  }, [snapshot]);

  useEffect(() => {
    if (!demo) {
      const query = new URLSearchParams(location.search);
      if (query.get("business")) setSelected(query.get("business")!);
      if (query.get("handoff")) {
        setProduct("browser");
        setTargetHandoff(query.get("handoff")!);
      }
    }
    const lifetime = new AbortController();
    void refresh(lifetime.signal);
    const timer = setInterval(() => { void refresh(lifetime.signal); }, 5_000);
    return () => { clearInterval(timer); lifetime.abort(); };
  }, [demo, refresh]);

  const business = data?.state.businesses.find((candidate) => candidate.id === selected) ?? data?.state.businesses[0];
  const send: Send = async (action, fields = {}, message = "Changes saved.") => {
    if (pending.current) return false;
    pending.current = true;
    ++serial.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setData(await snapshot({ businessId: business?.id, ...fields, action }));
      setNotice(message);
      return true;
    } catch (reason) {
      setError((reason as Error).message);
      return false;
    } finally { pending.current = false; setBusy(false); }
  };

  function choose(candidate: string) {
    setSelected(candidate);
    setTargetHandoff("");
    setNotice("");
    setError("");
  }

  const active = products.find((item) => item.id === product)!;
  const state = data?.state;
  const reviewCount = state?.runs.filter((run) => run.status === "awaiting-review").length ?? 0;
  const schedulesCount = state?.schedules.filter((schedule) => schedule.active).length ?? 0;

  return <div className={styles.workspace}>
    <aside className={styles.sidebar}>
      <div className={styles.brand}><span className={styles.brandIcon}><Icon name="logo" /></span><div><strong>SoundCare</strong><small>OPERATIONS STUDIO</small></div></div>
      <div className={styles.navLabel}>WORKSPACE</div>
      <nav className={styles.nav} aria-label="SoundCare products">
        {products.map((item) => <button key={item.id} type="button" aria-current={product === item.id ? "page" : undefined}
          onClick={() => { setProduct(item.id); setNotice(""); setError(""); }}>
          <Icon name={item.icon} /><span><strong>{item.name}</strong><small>{item.detail}</small></span>
          {item.id === "hub" && reviewCount > 0 && <span className={styles.navCount}>{reviewCount}</span>}
        </button>)}
      </nav>
      <div className={styles.sidebarFoot}><span className={styles.onlineDot} /> {demo ? "Web demo" : "Local workspace"} <small>{demo ? "Private to this tab" : "No cloud connections"}</small></div>
    </aside>
    <main className={styles.main}>
      <div className={styles.topbar}><span>Workspace <span aria-hidden="true">/</span> <strong>{active.name}</strong></span><Badge tone="green"><span className={styles.onlineDot} />{demo ? "Disposable web demo" : "Local MVP"}</Badge></div>
      <div className={styles.content}>
        <header className={styles.hero}>
          <div className={styles.eyebrow}><Icon name={active.icon} /> SOUNDCARE WORKSPACE</div>
          {demo ? <h2 className={styles.heroTitle}>{intros[product].title}</h2> : <h1 className={styles.heroTitle}>{intros[product].title}</h1>}
          <p>{demo && product === "browser"
            ? "Practice an approved human review. Isolated Chromium profiles are only available on your desktop."
            : intros[product].description}</p>
        </header>
        {error && <div role="alert" className={styles.error}>{error}</div>}
        <div role="status" className={notice ? styles.notice : styles.invisible}>{notice}</div>
        {state && business ? <>
          {product === "hub" && <div className={styles.metrics}>
            <Metric icon="grid" value={state.businesses.length} label="Businesses" />
            <Metric icon="clock" value={schedulesCount} label="Active schedules" />
            <Metric icon="check" value={reviewCount} label="Awaiting review" />
          </div>}
          <label className={styles.selector}>Business workspace
            <select value={business.id} onChange={(event) => choose(event.target.value)} disabled={busy}>
              {state.businesses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <Badge tone={business.policy === "paused" ? "amber" : "green"}>{business.policy === "paused" ? "Policy paused" : "Human review"}</Badge>
          </label>
          {product === "hub" && <Hub key={business.id} {...{ state, business, send, busy, choose, demo }} />}
          {product === "browser" && <Browser key={business.id} {...{ state, business, send, busy, targetHandoff, browserGuideHref }} configured={!demo && data.browserConfigured} />}
          {product === "memory" && <MemoryView key={business.id} {...{ state, business, send, busy }} />}
          {product === "desk" && <Desk key={business.id} {...{ state, business, send, busy, entryHref }} />}
        </> : !error && <p>Loading workspace…</p>}
      </div>
    </main>
  </div>;
}

function Metric({ icon, value, label }: { icon: keyof typeof paths; value: number; label: string }) {
  return <div className={styles.metric}><span className={styles.metricIcon}><Icon name={icon} /></span><strong>{value}</strong><span>{label}</span></div>;
}

type ViewProps = { state: State; business: Business; send: Send; busy: boolean };

function Hub({ state, business, send, busy, choose, demo }: ViewProps & { choose: (id: string) => void; demo: boolean }) {
  const [workflow, setWorkflow] = useState<Workflow>("desk-brief");
  const runs = state.runs.filter((run) => run.businessId === business.id).reverse();
  const approvals = runs.filter((run) => run.status === "awaiting-review");
  const paused = business.policy === "paused";
  const openBrief = hasOpenPublicResourceBrief(state, business.id);
  return <div className={styles.stack}>
    <Section title="Approval inbox" note="Approve to create a Desk draft or Browser handoff. Approval never publishes or launches anything.">
      {approvals.length ? <div className={styles.rows}>{approvals.map((run) => <article key={run.id} className={styles.row}>
        <div className={styles.rowHeader}><h3>{runName(run)}</h3><Badge tone="amber">Awaiting review</Badge></div>
        <p className={styles.muted}>{dateLabel(run.at)}</p><p className={styles.prewrap}>{run.draft}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} disabled={busy || paused} onClick={() => void send("review", { id: run.id, verdict: "approved" }, run.workflow === "desk-brief" ? "Approved. The draft is in SCdesk." : "Approved. The handoff is in Browser.")}>Approve</button>
          <button type="button" className={styles.secondary} disabled={busy} onClick={() => void send("review", { id: run.id, verdict: "rejected" }, "Run rejected.")}>Reject</button>
        </div>
      </article>)}</div> : <p className={styles.empty}>You’re caught up in {business.name}.</p>}
    </Section>
    <Section title="Community brief template" note="Prepare a public resource update for the selected business. Starting the template adds one run to the approval inbox; it does not fetch sources, set a schedule, or publish.">
      <button type="button" className={styles.primary} disabled={busy || paused || openBrief}
        onClick={() => void send("run-public-resource-brief", {}, "Public resource brief is ready for human review in the approval inbox.")}>
        Start public resource brief
      </button>
      {openBrief && <p className={styles.muted}>Finish the open template run before starting another.</p>}
      <Checklist label="Preview the brief checklist" steps={publicResourceBrief.checklist} />
    </Section>
    <div className={styles.columns}>
      <Section title="Run & schedule" note={demo
        ? "Templates run in this browser tab. Schedules advance while the page is running; sleeping tabs catch up once when resumed."
        : "Local templates run independently. Schedules repeat while this server is running."}>
        <form className={styles.form} onSubmit={async (event) => {
          const fields = values(event);
          await send("schedule", { workflow, interval: Number(fields.interval) }, "Recurring schedule saved.");
        }}>
          <label>Workflow<select value={workflow} onChange={(event) => setWorkflow(event.target.value as Workflow)}>
            {Object.entries(workflowNames).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select></label>
          <label>Repeat every (minutes)<input name="interval" type="number" min={1} max={10080} defaultValue={5} required /></label>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} disabled={busy || paused} onClick={() => void send("run", { workflow }, "Run finished. Check the approval inbox.")}>Run now</button>
            <button className={styles.secondary} disabled={busy}>Add schedule</button>
          </div>
        </form>
        <div className={styles.rows}>{state.schedules.filter((item) => item.businessId === business.id).reverse().map((schedule) => <article key={schedule.id} className={styles.row}>
          <h3>{workflowNames[schedule.workflow]}</h3>
          <p className={styles.muted}>{schedule.active ? `Every ${schedule.interval} min · Next ${dateLabel(schedule.nextAt)}` : "Schedule paused"}</p>
          <button type="button" className={styles.secondary} disabled={busy} onClick={() => void send("toggle-schedule", { id: schedule.id, active: !schedule.active })}>{schedule.active ? "Pause schedule" : "Resume schedule"}</button>
        </article>)}</div>
      </Section>
      <Section title="Business policy" note="Paused policy blocks new runs, approvals, browser actions, and publication. Rejections stay available.">
        <button type="button" className={styles.secondary} disabled={busy} onClick={() => void send("policy", { policy: paused ? "review" : "paused" }, paused ? "Business policy resumed." : "Business policy paused.")}>{paused ? "Resume policy" : "Pause policy"}</button>
        <h3 className={styles.subheading}>Switch business</h3>
        <div className={styles.rows}>{state.businesses.map((item) => <button key={item.id} type="button" disabled={busy} className={styles.businessButton} onClick={() => choose(item.id)}>
          <span><strong>{item.name}</strong><small>{state.runs.filter((run) => run.businessId === item.id && run.status === "awaiting-review").length} awaiting review</small></span><Icon name="arrow" />
        </button>)}</div>
        <details className={styles.details}><summary><Icon name="plus" /> Add business</summary>
          <form className={styles.form} onSubmit={async (event) => {
            const form = event.currentTarget;
            if (await send("create-business", values(event), "Business added. Select it from the workspace list.")) form.reset();
          }}><label>Business name<input name="name" maxLength={70} required /></label>
            <label>Public information focus<input name="focus" maxLength={180} required /></label>
            <button className={styles.primary} disabled={busy}>Create business</button>
          </form>
        </details>
      </Section>
    </div>
    <div className={styles.columns}>
      <Section title="Recent runs">
        {runs.length ? <div className={styles.rows}>{runs.slice(0, 20).map((run) => <article className={styles.row} key={run.id}>
          <div className={styles.rowHeader}><h3>{runName(run)}</h3><Badge>{run.status.replaceAll("-", " ")}</Badge></div><p className={styles.muted}>{dateLabel(run.at)}</p>
        </article>)}</div> : <p className={styles.empty}>No runs yet.</p>}
      </Section>
      <Section title="Audit trail" note="Most recent actions for this business.">
        {state.audit.some((event) => event.businessId === business.id) ? <ul className={styles.audit}>
          {state.audit.filter((event) => event.businessId === business.id).slice(-30).reverse().map((event) => <li key={event.id}>
            <Icon name="activity" /><span><strong>{event.action}</strong><small>{dateLabel(event.at)} · {event.actor} · {event.target.slice(0, 8)}</small></span>
          </li>)}
        </ul> : <p className={styles.empty}>No operations recorded yet.</p>}
      </Section>
    </div>
  </div>;
}

function Browser({ state, business, send, busy, configured, targetHandoff, browserGuideHref }: ViewProps & {
  configured: boolean; targetHandoff: string; browserGuideHref?: string;
}) {
  const handoffs = state.handoffs.filter((item) => item.businessId === business.id).reverse();
  const focused = handoffs.find((item) => item.id === targetHandoff);
  const shown = focused ? [focused, ...handoffs.filter((item) => item !== focused)] : handoffs;
  return <div className={styles.stack}>
    {browserGuideHref ? <Section title="Isolated profiles require the desktop app"
      note="This public site cannot open, inspect, or control Chromium. Use the local workspace to launch separate business profiles; no profile or task data syncs from here.">
      <a className={styles.secondary} href={browserGuideHref} target="_blank" rel="noreferrer">Open desktop setup guide ↗</a>
    </Section> : <Section title="Local desktop profile" note="Each business has its own Chromium data directory. SoundCare does not read browser pages, saved passwords, one-time codes, payment details, or session data.">
      <Badge tone={configured ? "green" : "amber"}>{configured ? "Chromium path configured" : "Chromium path not configured"}</Badge>
      {!configured && <p className={styles.muted}>Set <code>SOUNDCARE_CHROME</code> on this computer to open a local profile. Manual outcome logging is available without it.</p>}
    </Section>}
    <Section title="Approved handoffs" note={browserGuideHref
      ? "Download a checklist for the desktop workflow or record a manual outcome in this tab."
      : "The browser runs on the computer running SoundCare. Open public sites manually, then record the outcome here."}>
      {targetHandoff && !focused && <p className={styles.empty}>The requested handoff was not found in this business.</p>}
      {shown.length ? <div className={styles.rows}>{shown.map((handoff) => <article className={styles.row} key={handoff.id}>
        <div className={styles.rowHeader}><h3>Public source review</h3><Badge tone={handoff.outcome ? "green" : "amber"}>{handoff.outcome?.replaceAll("-", " ") ?? "Ready for human"}</Badge></div>
        <p className={styles.prewrap}>{state.runs.find((run) => run.id === handoff.runId)?.draft}</p>
        {!handoff.outcome && <div className={styles.actions}>
          {browserGuideHref && <a className={styles.secondary} download="soundcare-desktop-handoff.txt"
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(`${handoffGuide}\nDesktop setup: ${browserGuideHref}\n`)}`}>Download desktop checklist</a>}
          {configured && targetHandoff !== handoff.id && <button type="button" className={styles.primary} disabled={busy || business.policy === "paused"} onClick={() => void send("launch-handoff", { id: handoff.id }, "Local Chromium launch requested. Look for its window on this computer.")}>Open isolated profile</button>}
          <button type="button" className={styles.secondary} disabled={busy || business.policy === "paused"} onClick={() => void send("complete-handoff", { id: handoff.id, outcome: "reviewed" }, "Outcome saved to SCdb.")}>Mark reviewed</button>
          <button type="button" className={styles.secondary} disabled={busy || business.policy === "paused"} onClick={() => void send("complete-handoff", { id: handoff.id, outcome: "needs-follow-up" }, "Follow-up decision saved to SCdb.")}>Needs follow-up</button>
        </div>}
      </article>)}</div> : <p className={styles.empty}>Run and approve a public source review in Hub to prepare a handoff.</p>}
    </Section>
  </div>;
}

function MemoryView({ state, business, send, busy }: ViewProps) {
  const [editing, setEditing] = useState<Memory>();
  const entries = state.memories.filter((entry) => entry.businessId === business.id).reverse();
  return <div className={styles.stack}>
    <Section title={editing ? "Edit memory" : "Add memory"} note="Only this business’s recent memory is included in new local drafts. Free-text notes do not change Hub policy.">
      <form className={styles.form} key={editing?.id ?? "new"} onSubmit={async (event) => {
        const form = event.currentTarget;
        if (await send("save-memory", { id: editing?.id, ...values(event) })) { form.reset(); setEditing(undefined); }
      }}>
        <label>Category<select name="kind" defaultValue={editing?.kind ?? "rule"}>
          <option value="rule">Rule</option><option value="style">Style</option><option value="decision">Decision</option>
        </select></label>
        <label>Memory<textarea name="text" maxLength={400} rows={3} defaultValue={editing?.text} required /></label>
        <div className={styles.actions}><button className={styles.primary} disabled={busy}>Save memory</button>
          {editing && <button type="button" className={styles.secondary} onClick={() => setEditing(undefined)}>Cancel</button>}</div>
      </form>
    </Section>
    <Section title="Saved memory">
      {entries.length ? <div className={styles.rows}>{entries.map((entry) => <article className={styles.row} key={entry.id}>
        <Badge tone="purple">{entry.kind}</Badge><p className={styles.prewrap}>{entry.text}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={() => setEditing(entry)} disabled={busy}>Edit</button>
          <button type="button" className={styles.secondary} disabled={busy} onClick={async () => {
            if (await send("delete-memory", { id: entry.id }, "Memory removed from future runs.") && editing?.id === entry.id) setEditing(undefined);
          }}>Remove</button>
        </div>
      </article>)}</div> : <p className={styles.empty}>No workspace memory yet.</p>}
    </Section>
  </div>;
}

function Desk({ state, business, send, busy, entryHref }: ViewProps & { entryHref: EntryHref }) {
  const [editing, setEditing] = useState<Entry>();
  const [importError, setImportError] = useState("");
  const entries = state.entries.filter((entry) => entry.businessId === business.id).reverse();
  return <div className={styles.stack}>
    <div className={styles.columns}>
      <Section title={editing ? "Edit draft" : "New community entry"} note="Public information only. Replace generated templates with verified content before publication.">
        <form className={styles.form} key={editing?.id ?? "new"} onSubmit={async (event) => {
          const form = event.currentTarget;
          if (await send("save-entry", { id: editing?.id, ...values(event) }, "Desk draft saved.")) { form.reset(); setEditing(undefined); }
        }}>
          <label>Title<input name="title" defaultValue={editing?.title} maxLength={120} required /></label>
          <label>Public source (HTTPS)<input name="source" type="url" defaultValue={editing?.source} maxLength={400} placeholder="https://" /></label>
          <label>Public summary<textarea name="body" defaultValue={editing?.body} rows={4} maxLength={4000} required /></label>
          <div className={styles.actions}><button className={styles.primary} disabled={busy}>Save draft</button>
            {editing && <button type="button" className={styles.secondary} onClick={() => setEditing(undefined)}>Cancel</button>}</div>
        </form>
      </Section>
      <Section title="Exchange with your community" note="Published entries stay on this computer. Download a JSON entry and share it yourself. Imports become drafts for local review.">
        <form className={styles.form} onSubmit={async (event) => {
          const form = event.currentTarget;
          const { file } = values(event);
          setImportError("");
          if (!(file instanceof File) || !file.size || file.size > 500 * 1024) { setImportError("Choose a JSON file smaller than 500 KB."); return; }
          let bundle: unknown;
          try { bundle = JSON.parse(await file.text()); } catch { setImportError("This file is not valid JSON."); return; }
          if (await send("import-desk", { bundle }, "Import checked. New entries are in your local drafts.")) form.reset();
        }}>
          <label>Desk export file<input type="file" name="file" accept=".json,application/json" required /></label>
          <button className={styles.secondary} disabled={busy}>Import draft</button>
          {importError && <p role="alert" className={styles.error}>{importError}</p>}
        </form>
      </Section>
    </div>
    <Section title="Community entries">
      {entries.length ? <div className={styles.rows}>{entries.map((entry) => <article key={entry.id} className={styles.row}>
        <div className={styles.rowHeader}><h3>{entry.title}</h3><Badge tone={entry.status === "draft" ? "amber" : "green"}>{entry.status === "draft" ? `${entry.origin} draft` : "Published locally"}</Badge></div>
        <p className={styles.prewrap}>{entry.body}</p>
        {entry.source && <p><a className={styles.link} href={entry.source} target="_blank" rel="noreferrer">Open public source ↗</a></p>}
        {entry.status === "draft" && entry.template === publicResourceBrief.id
          && <Checklist label="Review before publishing" steps={publicResourceBrief.deskChecklist} />}
        <div className={styles.actions}>{entry.status === "draft" ? <>
          <button type="button" className={styles.secondary} onClick={() => setEditing(entry)} disabled={busy}>Edit draft</button>
          <button type="button" className={styles.primary} disabled={busy || business.policy === "paused" || editing?.id === entry.id}
            onClick={() => void send("publish-entry", { id: entry.id }, "Published locally. Use Download JSON to share.")}>Publish locally</button>
        </> : <a className={styles.secondary} href={entryHref(state, business.id, entry.id)} download="soundcare-desk-entry.json">Download JSON</a>}</div>
      </article>)}</div> : <p className={styles.empty}>No entries yet. Create a draft, import a file, or approve a Hub brief.</p>}
    </Section>
  </div>;
}
