# SoundCare

## SoundCare on the web

[Open the SoundCare web workspace](https://soundcare-workspace.apps.grok.bot). Grok Build handles access to the hosted site.

Try Hub runs and approvals, give a business its own SCdb context, prepare a Browser handoff, or publish and exchange an SCdesk entry. This [standalone web project](web/) is a disposable demo: data and decisions stay in the current browser tab. It has no shared database, credentials, Slack delivery, or remote access to your desktop. Schedules advance while the page is running. Use fictional information only.

**Isolated Chromium is desktop-only.** On the web, approve a public source review to download a desktop checklist and record a manual outcome. To open a separate Chromium profile, follow [the desktop setup](#chromium-and-local-state). The web workspace does not transmit profiles, credentials, or task data to the desktop.

### SoundCare resources

- [SoundCare website](https://soundcarewa.com/) — read about SoundCare’s South Sound placement work.
- [AFH Desk](https://henrynkoh.github.io/AFH-Desk/index.html) — browse the adult family home directory and its desk tools.
- [AI Senior Placement Tracker](https://github.com/henrynkoh/AI_Senior_Placement_Tracker) — open the placement tracker project on GitHub.
- [SoundCareMatch](https://soundcarewa.com/soundcarematch/) — explore adult family home care options by county.

## Use the Community brief template

In either workspace, select a business in **Hub** and click **Start public resource brief** in **Community brief template**. This optional, one-off run adds a checklist to the approval inbox without creating a schedule or changing SCdb. Normal Community brief runs and schedules are unchanged.

1. Choose one official public HTTPS source and record when you checked it. Draft a short update about what changed. If the source is missing, conflicting, or unverified, stop for follow-up instead of approving.
2. Compare the update against the original source, then approve to create an unpublished **SCdesk** draft. Replace its placeholder with the verified update and add the source URL.
3. Save, reopen the draft, and compare the title, summary, and source. **Publish locally** is a separate operator action. Put recurring corrections in the selected business's **SCdb** for future runs.

The template does not fetch or verify sources, call a model, or publish externally. The web demo stays in its current tab and uses fictional test data. The local workspace still follows its existing approval, audit, and optional Slack status behavior.

## SoundCare desktop workspace

Requires Node.js 22.18+ and npm. The existing Rightly Dividing app is still available at `/`.

```bash
npm ci
npm run dev
```

Open [http://127.0.0.1:3000/soundcare](http://127.0.0.1:3000/soundcare). For a production-mode local run, use `npm run build && npm start`. The server binds to loopback by default. This is a trusted, single-operator desktop workspace: its approval screen fits a phone viewport, but approvals remain local. Do not expose it through a network listener or tunnel.

### Try the integrated flows

1. In **SCdb**, add a rule, style note, or decision to one of the two starter businesses. In **Hub**, run **Community brief**, or add a repeating schedule (minimum one minute). A local template worker includes up to eight recent notes from that business in the approval preview. Approve or reject from the inbox. Each business has its own policy, runs, schedules, and audit history.
2. Approve a community brief to create a template in **SCdesk**. SCdb notes are not copied into the Desk draft. Replace the template with verified public information, add a public HTTPS source, and publish locally. Download the entry as JSON; someone with another local workspace can import it as a draft. No server-to-server sharing or credentialed feeds are connected.
3. In Hub, run and approve **Public source review**. In **Browser**, open the approved handoff using the optional Chromium setup below, or complete the review manually. Record **Mark reviewed** or **Needs follow-up**. The outcome appears as a decision in SCdb and in the Hub audit history.

### Slack updates to `#ai_agent_updates` (optional)

1. Reuse an approved webhook for **`#ai_agent_updates`** if one exists. Otherwise, in [Slack app management](https://api.slack.com/apps), create an app from [`slack-manifest.json`](slack-manifest.json), which requests only `incoming-webhook`. In the app’s [Incoming Webhooks settings](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/), activate webhooks, choose **Add New Webhook to Workspace**, select **`#ai_agent_updates`**, and authorize it. The manifest prefills the app but does not install it or authorize a channel. Slack sets the destination; SoundCare does not accept a channel override.
2. On the machine running SoundCare, put the URL in the server-only `SOUNDCARE_SLACK_WEBHOOK_URL` environment variable or in the repo’s ignored `.env.local`. Do not use a `NEXT_PUBLIC_` prefix, put the real URL in version control, or share it in chat. Restart SoundCare.
3. Run **Community brief** from Hub. Check the channel for **Approval needed**, then approve or reject in Hub and check the matching outcome. The business’s audit trail records Slack’s acceptance or a delivery failure. This does not open Hub to Slack or let users approve from Slack.

Messages contain only a fixed workflow label, status, and short opaque run reference. No business names, notes, drafts, source links, browser data, credentials, or operator-entered text are sent. Delivery attempts happen separately from Hub actions. Pending messages survive restart; network errors, server errors, and Slack throttling retry with backoff up to five total attempts. Slack can accept a post before the local acknowledgement is saved, so retries may duplicate a notice. New events are not queued while the webhook is unset; older pending notices stay in the local queue until it is configured again.

### Chromium and local state

To open native browser windows, start SoundCare from a local graphical session with `SOUNDCARE_CHROME` set to the absolute path of a Chromium-family executable:

```bash
SOUNDCARE_CHROME="$(command -v google-chrome)" npm run dev
```

Use the standard installed browser executable (for example `/usr/bin/chromium`), not an automation wrapper that adds its own launch flags. The browser opens on the machine running SoundCare. The launch notification reports a process request, not proof the browser rendered. Each business gets a distinct Chromium user data directory; it does not use your usual browser profile. Fresh profiles default to password saving and card autofill off. SoundCare does not automate page navigation, interact with login/payment forms, read Chromium profiles, or capture passwords, one-time codes, or payment cards.

`.soundcare/` (or `SOUNDCARE_DATA_DIR`) stores the JSON state and browser profiles. Run one SoundCare process per data directory. Writes are serialized with atomic file replacement; the local audit is an activity record, not a tamper-proof compliance log. The scheduler checks every five seconds while the server is up, dispatches all due runs independently, and coalesces missed intervals into one run per schedule on restart. There is no model API call or live patient/placement data. Use public or fictional data only.

### Verification

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Set `SOUNDCARE_TEST_CHROME` to an installed Chromium executable to use it instead of Playwright’s download. The checks cover concurrent dispatch, policy, approvals, memory isolation, Desk export/import, the unconfigured Browser path, and a production-server run of the recurring scheduler. Slack tests simulate delivery and outages without contacting the real channel. Native profile launch requires the optional local desktop setup.

For the standalone public project, use `npm ci --prefix web`, `npm run build --prefix web`, and `npm run test:web`. The web deployment builds only `web/`; the Next.js server, local workspace data and Chromium launcher are not deployed.

The SoundCare website’s operational and compliance claims are not verified or implemented in this workspace. The [SCBrowser Pages site](https://henrynkoh.github.io/SCBrowser/) returned 404 and the public [SCBrowser repository](https://github.com/henrynkoh/SCBrowser) was empty when inspected.

## Rightly Dividing — 율법과 은혜의 비교

Next.js app that compares Moses’ law and Paul’s gospel of grace across categories (이해도, 실행력, 결과, 상벌).

> **Note:** This is a **Next.js** app (default port **3000**), not Vite. Opening `http://127.0.0.1:5173` will show `ERR_CONNECTION_REFUSED` unless something else is listening there.

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

Optional host/port:

```bash
npm run dev -- -H 0.0.0.0 -p 3000
```

Production:

```bash
npm run build
npm start
```

## Interactions

- **Category cards** — click to filter the comparison grid; click again (or “전체 비교 보기”) to clear the filter.
- **Comparison cards** — click to open a full-screen detail dialog; close with the × button, backdrop click, or Escape.
