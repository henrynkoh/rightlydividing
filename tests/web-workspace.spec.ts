import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("resource links open the four exact destinations without leaving the workspace tab", async ({ page, context }) => {
  const destinations = [
    { name: /^SoundCare website/, url: "https://soundcarewa.com/" },
    { name: /^AFH Desk/, url: "https://henrynkoh.github.io/AFH-Desk/index.html" },
    { name: /^AI Senior Placement Tracker/, url: "https://github.com/henrynkoh/AI_Senior_Placement_Tracker" },
    { name: /^SoundCareMatch/, url: "https://soundcarewa.com/soundcarematch/" },
  ];
  await page.goto("/");
  await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Resources" }).click();
  await expect(page).toHaveURL(/#resources$/);
  const resources = page.getByRole("region", { name: "SoundCare resources" });
  await expect(resources.getByRole("link")).toHaveCount(destinations.length);
  await expect(page.locator('a[href="https://soundcarewa.com/"]')).toHaveCount(1);

  for (const { name, url } of destinations) {
    await context.route(url, (route) => route.fulfill({ contentType: "text/html", body: "<title>Resource navigation fixture</title>" }));
    const link = resources.getByRole("link", { name });
    await expect(link).toHaveAttribute("href", url);
    await expect(link).toHaveAttribute("rel", "noreferrer");
    const [opened] = await Promise.all([context.waitForEvent("page"), link.click()]);
    await expect(opened).toHaveURL(url);
    await expect(opened).toHaveTitle("Resource navigation fixture");
    await opened.close();
  }
  await expect(page).toHaveURL(/#resources$/);
});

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

test("one-click brief stays in the selected tab and requires review and a separate publish", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", (event) => {
    if (event.method() !== "GET") writes.push(event.url());
  });
  await page.goto("/#workspace");
  const business = page.getByLabel("Business workspace");
  const inbox = page.getByRole("region", { name: "Approval inbox" });
  const start = page.getByRole("button", { name: "Start public resource brief" });
  await expect(inbox.getByText(/You’re caught up/)).toBeVisible();
  await page.getByText("Preview the brief checklist", { exact: true }).click();
  await expect(page.getByText(/Use one official public HTTPS source/)).toBeVisible();
  await start.click();
  await expect(inbox.getByRole("heading", { name: "Public resource brief" })).toBeVisible();
  await expect(start).toBeDisabled();
  await page.reload();
  await expect(inbox.getByText(/If the source is missing/)).toBeVisible();
  await business.selectOption("public-resource-watch");
  await expect(inbox.getByText(/You’re caught up/)).toBeVisible();
  await expect(start).toBeEnabled();
  await business.selectOption("community-briefs");
  await inbox.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("navigation", { name: "SoundCare products" }).getByRole("button", { name: /SCdesk/ }).click();
  const entry = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Public resource brief" }) });
  await expect(entry.getByText("hub draft")).toBeVisible();
  await entry.getByText("Review before publishing", { exact: true }).click();
  await expect(entry.getByText(/Reopen the draft/)).toBeVisible();
  await entry.getByRole("button", { name: "Publish locally" }).click();
  await expect(page.getByRole("alert")).toContainText("Replace the template and add a public source");
  await expect(entry.getByText("hub draft")).toBeVisible();
  await entry.getByRole("button", { name: "Edit draft" }).click();
  await page.getByLabel("Public source").fill("https://example.org/");
  await page.getByLabel("Public summary").fill("Test fixture checked December 14: a fictional library has new hours.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(entry.getByText(/fictional library has new hours/)).toBeVisible();
  await expect(entry.getByRole("link", { name: /Open public source/ })).toHaveAttribute("href", "https://example.org/");
  await entry.getByRole("button", { name: "Publish locally" }).click();
  await expect(entry.getByText("Published locally", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});
