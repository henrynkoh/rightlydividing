import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("public landing opens actionable workflows without sending workspace data to a server", async ({ page, request }) => {
  const writes: string[] = [];
  page.on("request", (event) => {
    if (event.method() !== "GET") writes.push(event.url());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Keep the human in charge/ })).toBeVisible();
  await page.getByRole("link", { name: "Open web workspace" }).click();
  await expect(page).toHaveURL(/#workspace$/);
  await expect(page.getByText("Disposable public demo", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const nav = page.getByRole("navigation", { name: "SoundCare products" });

  await nav.getByRole("button", { name: /SCdb/ }).click();
  await page.getByLabel("Memory", { exact: true }).fill("TEST ONLY — keep advice brief.");
  await page.getByRole("button", { name: "Save memory" }).click();
  await nav.getByRole("button", { name: /Hub/ }).click();
  await page.getByRole("button", { name: "Run now" }).click();
  const inbox = page.getByRole("region", { name: "Approval inbox" });
  await expect(inbox.getByText(/TEST ONLY/)).toBeVisible();
  await inbox.getByRole("button", { name: "Approve" }).click();

  await nav.getByRole("button", { name: /SCdesk/ }).click();
  await expect(page.getByText(/TEST ONLY/)).toHaveCount(0);
  await page.getByRole("button", { name: "Edit draft" }).click();
  await page.getByLabel("Title").fill("Fictional library bulletin");
  await page.getByLabel("Public source").fill("https://example.org/");
  await page.getByLabel("Public summary").fill("This is test data for the public demo.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Publish locally" }).click();
  const deskDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download JSON" }).click();
  const deskPath = await (await deskDownload).path();
  expect(deskPath).toBeTruthy();
  expect(JSON.parse(await readFile(deskPath!, "utf8")).entries[0].title).toBe("Fictional library bulletin");

  await page.getByLabel("Business workspace").selectOption("public-resource-watch");
  await page.getByLabel("Desk export file").setInputFiles(deskPath!);
  await page.getByRole("button", { name: "Import draft" }).click();
  await expect(page.getByText("import draft", { exact: true })).toBeVisible();

  await nav.getByRole("button", { name: /Hub/ }).click();
  await page.getByRole("combobox", { name: /^Workflow/ }).selectOption("browser-review");
  await page.getByRole("button", { name: "Run now" }).click();
  await inbox.getByRole("button", { name: "Approve" }).click();
  await nav.getByRole("button", { name: /Browser/ }).click();
  await expect(page.getByRole("heading", { name: "Isolated profiles require the desktop app" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open isolated profile" })).toHaveCount(0);
  const handoffDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download desktop checklist" }).click();
  const handoffPath = await (await handoffDownload).path();
  const handoffText = await readFile(handoffPath!, "utf8");
  expect(handoffText).toContain("The web session and desktop workspace do not sync");
  expect(handoffText).not.toContain("TEST ONLY");
  await page.getByRole("button", { name: "Needs follow-up" }).click();
  await nav.getByRole("button", { name: /SCdb/ }).click();
  await expect(page.getByText("Human browser handoff needs follow-up.")).toBeVisible();
  expect(writes).toEqual([]);
  const remoteLaunch = await request.post("/api/soundcare", { data: { action: "launch-handoff" } });
  expect([404, 405]).toContain(remoteLaunch.status());
});

test("tab schedules run, refresh persists, and another tab cannot see an approval", async ({ page, context }) => {
  await page.clock.install({ time: new Date("2026-01-01T10:00:00Z") });
  await page.goto("/#workspace");
  await page.getByLabel("Repeat every (minutes)").fill("1");
  await page.getByRole("button", { name: "Add schedule" }).click();
  await expect(page.getByText("Recurring schedule saved.")).toBeVisible();
  await page.clock.fastForward(65_000);
  const inbox = page.getByRole("region", { name: "Approval inbox" });
  await expect(inbox.getByRole("button", { name: "Approve" })).toBeVisible();
  await page.reload();
  await expect(inbox.getByRole("button", { name: "Approve" })).toBeVisible();

  const separate = await context.newPage();
  await separate.goto("/#workspace");
  await expect(separate.getByText(/You’re caught up/)).toBeVisible();
  await expect(separate.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await separate.close();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reset this tab" }).click();
  await expect(inbox.getByText(/You’re caught up/)).toBeVisible();
});
