import { InputError, workspaceExport } from "@/soundcare/engine";
import { browserConfigured, getRuntime, launchHandoff } from "@/soundcare/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noCache = { "Cache-Control": "no-store" };
const maxBytes = 512 * 1024;
const loopback = /^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i;

function localOrigin(request: Request) {
  const host = request.headers.get("host");
  if (!host || !loopback.test(host)) throw new InputError("SoundCare is a loopback-only workspace.", 403);
  const origin = `http://${host.toLowerCase()}`;
  if (request.method === "POST" && request.headers.get("origin") !== origin) {
    throw new InputError("Write requests must come from the local SoundCare page.", 403);
  }
  return origin;
}

function failure(error: unknown) {
  if (error instanceof InputError) {
    return Response.json({ error: error.message }, { status: error.status, headers: noCache });
  }
  console.error("SoundCare request:", error);
  return Response.json({ error: "Local SoundCare storage is unavailable." }, { status: 500, headers: noCache });
}

async function boundedJson(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !request.body) {
    throw new InputError("Send a JSON request.");
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new InputError("This request is too large.", 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError("Invalid JSON request.");
  } finally { reader.releaseLock(); }
}

async function snapshot() {
  const state = await getRuntime().store.read();
  delete state.slackOutbox;
  return { state, browserConfigured: browserConfigured() };
}

export async function GET(request: Request) {
  try {
    localOrigin(request);
    const query = new URL(request.url).searchParams;
    const entryId = query.get("entry");
    if (entryId !== null) {
      const data = workspaceExport(await getRuntime().store.read(), query.get("business") ?? "", entryId);
      return Response.json(data, {
        headers: { ...noCache, "Content-Disposition": 'attachment; filename="soundcare-desk-entry.json"' },
      });
    }
    return Response.json(await snapshot(), { headers: noCache });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    const origin = localOrigin(request);
    const command = await boundedJson(request);
    if (command && typeof command === "object" && "action" in command && command.action === "launch-handoff") {
      if (!("businessId" in command) || !("id" in command)) throw new InputError("Choose a business and handoff.");
      await launchHandoff(command.businessId, command.id, origin);
    } else await getRuntime().command(command);
    return Response.json(await snapshot(), { headers: noCache });
  } catch (error) { return failure(error); }
}
