import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createDemo, demoEntryHref } from "./demo";
import Workspace from "./workspace";
import "./site.css";

const github = "https://github.com/henrynkoh/rightlydividing/tree/cursor/soundcare-mvp-c6ab";
const desktopGuide = `${github}#chromium-and-local-state`;
const productList = [
  { index: "01", name: "Hub", title: "Run, then review", detail: "Switch businesses, start a template run or schedule one, then approve or reject it and follow the audit trail." },
  { index: "02", name: "Browser", title: "Hand off to a human", detail: "Practice an approved review and record the outcome. Download a checklist for isolated Chromium on your desktop." },
  { index: "03", name: "SCdb", title: "Keep context in scope", detail: "Add business-specific rules, style and decisions. See which notes are included when the next run is drafted." },
  { index: "04", name: "SCdesk", title: "Review before sharing", detail: "Turn a Hub approval into a Desk draft. Review it and exchange a published entry as a JSON file." },
] as const;
const resources = [
  { name: "SoundCare website", href: "https://soundcarewa.com/", detail: "Read about SoundCare’s South Sound placement work." },
  { name: "AFH Desk", href: "https://henrynkoh.github.io/AFH-Desk/index.html", detail: "Browse the adult family home directory and its desk tools." },
  { name: "AI Senior Placement Tracker", href: "https://github.com/henrynkoh/AI_Senior_Placement_Tracker", detail: "Open the placement tracker project on GitHub." },
  { name: "SoundCareMatch", href: "https://soundcarewa.com/soundcarematch/", detail: "Explore adult family home care options by county." },
] as const;

function getTabStorage() {
  try { return window.sessionStorage; }
  catch { return undefined; }
}

const demo = createDemo(getTabStorage());

function SoundCare() {
  const [reset, setReset] = useState(0);
  return <>
    <header className="site-bar">
      <a className="site-logo" href="#top">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
        SoundCare
      </a>
      <nav aria-label="Site">
        <a href="#products">Products</a>
        <a href="#resources">Resources</a>
        <a href={github}>GitHub ↗</a>
      </nav>
    </header>
    <section id="top" className="site-hero" aria-labelledby="landing-heading">
      <div className="site-hero-copy">
        <p className="site-kicker">SOUNDCARE OPERATIONS STUDIO</p>
        <h1 id="landing-heading">Run the workflow.<br />Keep the human in charge.</h1>
        <p className="site-lede">Try all four SoundCare products in one working web workspace. Start a business run, review it, and follow what happens next.</p>
        <div className="site-actions">
          <a className="site-primary" href="#workspace">Open web workspace <span aria-hidden="true">↓</span></a>
          <a className="site-secondary" href={desktopGuide}>Desktop browser setup ↗</a>
        </div>
      </div>
      <div className="workflow-preview">
        <p className="preview-label">TRY THIS PATH</p>
        <ol>
          <li><span>01</span><div><strong>Start a Community brief</strong><small>Hub runs a local template in this tab.</small></div></li>
          <li><span>02</span><div><strong>Approve in the inbox</strong><small>Your decision creates a draft, not a publication.</small></div></li>
          <li><span>03</span><div><strong>Edit and publish in SCdesk</strong><small>Download JSON when the public entry is ready.</small></div></li>
        </ol>
      </div>
    </section>
    <section id="products" className="site-products" aria-labelledby="products-heading">
      <h2 id="products-heading">Four products, one workflow</h2>
      <div className="product-grid">
        {productList.map((item) => <article key={item.name} className="product-card">
          <div className="product-card-label"><strong>{item.name}</strong><span>{item.index}</span></div>
          <h3>{item.title}</h3>
          <p>{item.detail}</p>
        </article>)}
      </div>
    </section>
    <section id="resources" className="site-products site-resources" aria-labelledby="resources-heading">
      <h2 id="resources-heading">SoundCare resources</h2>
      <p className="resources-intro">External links open in a new tab so you can keep your workspace open.</p>
      <ul className="product-grid">
        {resources.map(({ name, href, detail }) => <li key={href}>
          <a className="resource-link" href={href} target="_blank" rel="noreferrer">
            <div className="resource-label"><strong>{name}</strong><span aria-hidden="true">↗</span></div>
            <p>{detail}</p>
          </a>
        </li>)}
      </ul>
    </section>
    <section id="workspace" aria-label="Interactive web workspace">
      <div className="sandbox-banner">
        <div>
          <strong>Disposable public demo</strong>
          <p>Use fictional data only. Work stays in this tab and can survive a reload; it does not sync to a server, another device, Slack, or your desktop workspace. Closing the tab or resetting discards it.</p>
        </div>
        <button type="button" className="reset-button" onClick={() => {
          if (!window.confirm("Discard the SoundCare demo data in this tab?")) return;
          demo.reset();
          setReset((version) => version + 1);
        }}>Reset this tab</button>
      </div>
      <Workspace key={reset} snapshot={demo.snapshot} entryHref={demoEntryHref} browserGuideHref={desktopGuide} />
    </section>
    <footer className="site-footer"><span>SoundCare · Public example workspace</span><a href={github}>Source &amp; local setup ↗</a></footer>
  </>;
}

createRoot(document.getElementById("root")!).render(<SoundCare />);
