import type { SlackUpdate } from "./engine.ts";

type SlackDelivery = "delivered" | "rejected" | { retryAfterMs?: number };
export type SlackSender = (update: SlackUpdate) => Promise<SlackDelivery>;

const workflows = {
  "desk-brief": "Community brief",
  "browser-review": "Public source review",
} as const;
const outcomes = {
  "awaiting-review": "Approval needed",
  approved: "Run approved",
  rejected: "Run rejected",
  blocked: "Run blocked by policy",
  failed: "Run failed",
} as const;

export function createSlackSender(secret: string, request: typeof fetch = fetch): SlackSender {
  const url = secret.trim();
  // Slack binds the webhook to its channel. No channel override, arbitrary host, or redirect.
  if (!/^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(url)) {
    throw new Error("SOUNDCARE_SLACK_WEBHOOK_URL is not a Slack incoming webhook URL.");
  }
  return async ({ runId, workflow, status }) => {
    const ref = /^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(runId) ? ` · Run ${runId.slice(0, 8)}` : "";
    const instruction = status === "awaiting-review" ? " Review in the local Hub." : "";
    const text = `SoundCare Hub · ${outcomes[status]} · ${workflows[workflow]}${ref}.${instruction}`;
    try {
      const response = await request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mrkdwn: false, unfurl_links: false, unfurl_media: false }),
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(4_000),
      });
      if (response.status === 200) return (await response.text()).trim() === "ok" ? "delivered" : "rejected";
      await response.body?.cancel();
      if (response.status === 429) {
        const delay = response.headers.get("retry-after");
        return { retryAfterMs: delay && /^\d+$/.test(delay) && Number.isSafeInteger(Number(delay) * 1000)
          ? Number(delay) * 1000
          : undefined };
      }
      return response.status >= 500 ? {} : "rejected";
    } catch {
      // Fetch errors can include the credential-bearing URL. Never return or log them.
      return {};
    }
  };
}
