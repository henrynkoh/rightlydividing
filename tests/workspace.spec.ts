import { expect, test } from "@playwright/test";
import type { State } from "../src/soundcare/engine";

test("phone approvals connect memory, Hub, Browser handoff and Desk exchange", async ({ page }) => {
  await page.goto("/soundcare");
  await expect(page.getByRole("heading", { name: "Operations Hub" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Approval inbox" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const nav = page.getByRole("navigation", { name: "SoundCare products" });

  await nav.getByRole("button", { name: /SCdb/ }).click();
  await page.getByLabel("Category").selectOption("style");
  await page.getByLabel("Memory", { exact: true }).fill("Use plain language in public summaries.");
  await page.getByRole("button", { name: "Save memory" }).click();
  await expect(page.getByText("Use plain language in public summaries.", { exact: true })).toBeVisible();

  await nav.getByRole("button", { name: /Hub/ }).click();
  await page.getByRole("button", { name: "Run now" }).click();
  const inbox = page.getByRole("region", { name: "Approval inbox" });
  const approval = page.getByRole("article").filter({ hasText: "Use plain language in public summaries." });
  await expect(approval).toBeVisible();
  expect(await approval.getByRole("button", { name: "Approve" }).evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  await approval.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approved. The draft is in SCdesk.")).toBeVisible();
  await expect(inbox.getByText(/caught up/)).toBeVisible();

  await nav.getByRole("button", { name: /SCdesk/ }).click();
  await expect(page.getByText("hub draft")).toBeVisible();
  await expect(page.getByText(/Use plain language in public summaries/)).toHaveCount(0);
  await page.getByRole("button", { name: "Edit draft" }).click();
  await page.getByLabel("Title").fill("Example community notice");
  await page.getByLabel("Public source").fill("https://example.org/");
  await page.getByLabel("Public summary").fill("This is an example of a public notice.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Publish locally" }).click();
  await expect(page.getByText("Published locally", { exact: true })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download JSON" }).click();
  const download = await downloaded;
  const file = await download.path();
  expect(file).toBeTruthy();

  await page.getByLabel("Business workspace").selectOption("public-resource-watch");
  await page.getByLabel("Desk export file").setInputFiles(file!);
  await page.getByRole("button", { name: "Import draft" }).click();
  await expect(page.getByText("import draft", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Example community notice" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download JSON" })).toHaveCount(0);

  await nav.getByRole("button", { name: /Hub/ }).click();
  await page.getByLabel("Workflow").selectOption("browser-review");
  await page.getByRole("button", { name: "Run now" }).click();
  await inbox.getByRole("button", { name: "Approve" }).click();
  await nav.getByRole("button", { name: /Browser/ }).click();
  await expect(page.getByText("Ready for human")).toBeVisible();
  await expect(page.getByText("Chromium path not configured")).toBeVisible();
  await page.getByRole("button", { name: "Needs follow-up" }).click();
  await nav.getByRole("button", { name: /SCdb/ }).click();
  await expect(page.getByText("Human browser handoff needs follow-up.")).toBeVisible();
  await expect(page.getByText("Use plain language in public summaries.")).toHaveCount(0);
  await nav.getByRole("button", { name: /Hub/ }).click();
  await expect(page.getByText("Browser follow-up requested")).toBeVisible();
  await page.reload();
  await page.getByLabel("Business workspace").selectOption("public-resource-watch");
  await expect(page.getByText("Browser follow-up requested")).toBeVisible();
});

test("the local workspace starts the same opt-in brief template", async ({ page }) => {
  await page.goto("/soundcare");
  await page.getByText("Add business", { exact: true }).click();
  await page.getByLabel("Business name").fill("Brief template e2e business");
  await page.getByLabel("Public information focus").fill("Fictional community notices");
  await page.getByRole("button", { name: "Create business" }).click();
  await page.getByLabel("Business workspace").selectOption({ label: "Brief template e2e business" });
  const inbox = page.getByRole("region", { name: "Approval inbox" });
  const start = page.getByRole("button", { name: "Start public resource brief" });
  await expect(inbox.getByText(/You’re caught up/)).toBeVisible();
  await page.getByRole("button", { name: "Pause policy" }).click();
  await expect(start).toBeDisabled();
  await page.getByRole("button", { name: "Resume policy" }).click();
  await start.click();
  await expect(inbox.getByText(/Fictional community notices/)).toBeVisible();
  await expect(inbox.getByText(/official public HTTPS source/)).toBeVisible();
  await inbox.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("navigation", { name: "SoundCare products" }).getByRole("button", { name: /SCdesk/ }).click();
  await expect(page.getByRole("heading", { name: "Public resource brief" })).toBeVisible();
  await expect(page.getByText("hub draft", { exact: true })).toBeVisible();
  await expect(page.getByText("Published locally", { exact: true })).toHaveCount(0);
});

test("HTTP scheduler runs both businesses without further requests and guards writes", async ({ request, baseURL }) => {
  test.setTimeout(90_000);
  const api = "/api/soundcare";
  const bad = await request.post(api, { data: { action: "create-business" } });
  expect(bad.status()).toBe(403);
  const origin = { Origin: baseURL! };
  const send = async (data: object): Promise<State> => {
    const response = await request.post(api, { data, headers: origin });
    expect(response.ok()).toBeTruthy();
    return (await response.json()).state;
  };
  const names = ["Scheduled e2e business A", "Scheduled e2e business B"];
  const results = await Promise.all(names.map((name) => send({ action: "create-business", name, focus: "Public examples" })));
  const ids = results.map((state, index) => state.businesses.find((business) => business.name === names[index])!.id);
  await Promise.all(ids.map((businessId) => send({ action: "schedule", businessId, interval: 1, workflow: "desk-brief" })));
  await expect.poll(async () => {
    const { state } = await (await request.get(api)).json() as { state: State };
    return state.runs.filter((run) => ids.includes(run.businessId) && run.status === "awaiting-review").length;
  }, { timeout: 72_000, intervals: [62_000, 3000, 1000] }).toBe(2);
});
