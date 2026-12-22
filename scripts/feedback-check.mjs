/**
 * End-to-end check for the public stakeholder questionnaire and share kit.
 * Run with the production preview on :4173:
 *   node scripts/feedback-check.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const base = process.env.SAHAD_URL ?? "http://127.0.0.1:4173";
const outDir = path.resolve("docs", "screenshots");
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const errors = [];
const stepResults = [];

async function snap(page, name) {
  await page.screenshot({
    path: path.join(outDir, name),
    fullPage: true,
    animations: "disabled",
    timeout: 60_000,
  });
}

function wireErrors(page, label) {
  page.on("pageerror", (error) => errors.push(`${label} PAGE: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !/favicon/i.test(message.text())) errors.push(`${label} CONSOLE: ${message.text()}`);
  });
}

async function step(name, fn) {
  await fn();
  stepResults.push(name);
  console.log("PASS", name);
}

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 920 },
  locale: "en-NG",
  timezoneId: "Africa/Lagos",
  permissions: ["clipboard-read", "clipboard-write"],
});
await desktop.route("https://wa.me/**", (route) =>
  route.fulfill({ status: 200, contentType: "text/html", body: "<html><body><h1>WhatsApp handoff</h1></body></html>" }),
);
const page = await desktop.newPage();
page.setDefaultTimeout(25_000);
wireErrors(page, "desktop");

const next = () => page.locator(".fb-actions button[type=submit]").click();
const pickPriority = async (index, value) => {
  await page.locator(".fb-priority").nth(index).locator(".fb-scale__option").nth(value - 1).click();
};

try {
  await step("welcome screen opens without a login and explains the questionnaire", async () => {
    await page.goto(`${base}/feedback`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /Help us build the right accounting system/ }).waitFor();
    assert.match(await page.locator(".fb-welcome-card").innerText(), /Five short sections/);
    assert.equal(await page.locator("a[href='/']").count() > 0, true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
    await snap(page, "feedback-01-welcome.png");
  });

  await step("step 1 validates required answers, then accepts the respondent profile", async () => {
    await page.getByRole("button", { name: /Start questionnaire/ }).click();
    await page.getByRole("heading", { name: "First, tell us who you are." }).waitFor();
    await next();
    await page.locator(".fb-error-summary").waitFor();
    assert.match(await page.locator(".fb-error-summary").innerText(), /Add your role/);
    await page.getByPlaceholder("You can stay anonymous").fill("Chidera Test");
    await page.getByPlaceholder("e.g. Finance Officer, Head of Nursing").fill("Finance Officer");
    await page.getByPlaceholder("e.g. Finance, Paediatrics, Administration").fill("Finance");
    await page.getByRole("radio", { name: "I record or process transactions", exact: true }).check();
    await page.getByRole("radio", { name: "Daily", exact: true }).check();
    await page.getByRole("checkbox", { name: "Laptop or desktop", exact: true }).check();
    await page.getByRole("checkbox", { name: "Phone", exact: true }).check();
    await snap(page, "feedback-02-step-about-you.png");
    await next();
    await page.getByRole("heading", { name: "What does your week look like?" }).waitFor();
  });

  await step("step 2 captures current tasks, sources and a typical week", async () => {
    for (const label of ["Recording receipts or income", "Checking reports (profit or loss, balance sheet, etc.)", "Something else"]) {
      await page.getByRole("checkbox", { name: label, exact: true }).check();
    }
    await page.getByPlaceholder("Tell us in a few words").fill("Preparing weekly revenue summaries for my head of department");
    await page
      .getByPlaceholder(/For example: every Monday/)
      .fill("Every Monday I check the previous week's collections, prepare a spending summary for my head of department, and follow up on unpaid supplier bills.");
    await page.getByRole("checkbox", { name: "QBO reports", exact: true }).check();
    await page.getByRole("checkbox", { name: "Spreadsheets", exact: true }).check();
    await next();
    await page.getByRole("heading", { name: "Tell us what works — and what gets in the way." }).waitFor();
  });

  await step("step 3 captures positive experience, a story and workarounds", async () => {
    await page.getByPlaceholder(/What do you find useful, clear or reliable/).fill("Reports are familiar and easy to search.");
    await page
      .getByPlaceholder(/What were you trying to do/)
      .fill("Last month I needed collections by revenue head, but QBO only showed total income. I spent two hours rebuilding the split in Excel before a management meeting.");
    await page
      .getByPlaceholder(/For example: separate Excel trackers/)
      .fill("A separate Excel tracker and screenshots sent on WhatsApp.");
    await page.getByRole("checkbox", { name: "Hard to see collections by revenue head", exact: true }).check();
    await page.getByRole("checkbox", { name: "Hard to get data out for analysis", exact: true }).check();
    await next();
    await page.getByRole("heading", { name: "What would make your work easier?" }).waitFor();
  });

  await step("step 4 captures the one change and seven importance ratings", async () => {
    await page
      .getByPlaceholder(/The one change that would make the biggest difference/)
      .fill("Show collections by revenue head automatically so I don't rebuild the split in Excel.");
    const ratings = [5, 4, 5, 4, 4, 3, 5];
    for (let index = 0; index < ratings.length; index += 1) {
      await pickPriority(index, ratings[index]);
    }
    await page.locator(".fb-priority").first().waitFor();
    await snap(page, "feedback-03-priorities.png");
    await page.getByPlaceholder(/A feature, a feeling, a moment/).fill("A clear dashboard I can open on my phone before a meeting.");
    await page.getByPlaceholder(/What would make the new system frustrating/).fill("Making simple things harder than they are today.");
    await next();
    await page.getByRole("heading", { name: "How can we set you up for success?" }).waitFor();
  });

  await step("step 5 captures training needs, concerns, consent and follow-up", async () => {
    await page.getByRole("checkbox", { name: "Short hands-on training", exact: true }).check();
    await page.getByRole("checkbox", { name: "Simple one-page guide", exact: true }).check();
    await page
      .getByPlaceholder(/For example: losing history/)
      .fill("Losing our history and people finding it hard to learn a new system.");
    await page.getByRole("radio", { name: "WhatsApp", exact: true }).check();
    await page.getByRole("radio", { name: "Yes, that’s fine", exact: true }).check();
    await page.getByPlaceholder("Your preferred contact details").fill("chidera.test@example.com");
    await page.getByPlaceholder(/About your role, your team/).fill("I would like a quick reference for month-end.");
    const consent = page.getByRole("checkbox", { name: /I agree that my answers/ });
    await consent.check();
    await next();
    await page.getByRole("heading", { name: "One last look before you send." }).waitFor();
  });

  await step("review restores after reload and faithfully summarises the responses", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "One last look before you send." }).waitFor();
    const text = await page.locator(".fb-card--review").innerText();
    assert.match(text, /Chidera Test/);
    assert.match(text, /Finance Officer/);
    assert.match(text, /Show collections by revenue head automatically/);
    assert.match(text, /Seeing money received by each revenue head \(5\/5\)/);
    assert.match(text, /chidera\.test@example\.com/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
    await snap(page, "feedback-04-review.png");
  });

  let copied = "";
  await step("copy answers puts the complete structured response on the clipboard", async () => {
    await page.getByRole("button", { name: /Copy answers/ }).click();
    await page.getByText("Answers copied — thank you.").waitFor();
    copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /SAHAD HOSPITALS ACCOUNTING SYSTEM — STAKEHOLDER FEEDBACK/);
    assert.match(copied, /Name: Chidera Test/);
    assert.match(copied, /Role: Finance Officer/);
    assert.match(copied, /5\/5 — Essential · Seeing money received by each revenue head/);
    assert.match(copied, /Contact details: chidera\.test@example\.com/);
    assert.match(copied, /Consent to use feedback: Yes/);
  });

  await step("download .txt produces a complete response file", async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download \.txt/ }).click(),
    ]);
    assert.match(download.suggestedFilename(), /^sahad-feedback-\d{4}-\d{2}-\d{2}-finance-officer\.txt$/);
    const tempFile = path.join(outDir, "feedback-test-download.txt");
    await download.saveAs(tempFile);
    const downloaded = fs.readFileSync(tempFile, "utf8");
    fs.unlinkSync(tempFile);
    assert.equal(downloaded.replace(/\r\n/g, "\n"), copied.replace(/\r\n/g, "\n"), "downloaded text should match the clipboard response");
    await page.getByText("Download complete — thank you.").waitFor();
  });

  await step("Send via WhatsApp opens a wa.me handoff with prefilled answers", async () => {
    const popupPromise = desktop.waitForEvent("page");
    await page.getByRole("button", { name: /Send via WhatsApp/ }).click();
    const popup = await popupPromise;
    await popup.waitForLoadState("domcontentloaded").catch(() => {});
    const waUrl = popup.url();
    assert.ok(waUrl.startsWith("https://wa.me/?text="), `expected generic WhatsApp share URL, got ${waUrl.slice(0, 70)}`);
    const text = new URL(waUrl).searchParams.get("text") ?? "";
    assert.match(text, /Name: Chidera Test/);
    assert.match(text, /Role: Finance Officer/);
    assert.match(text, /A time the system got in my way:/);
    await page.getByText("WhatsApp has opened — thank you.").waitFor();
    await popup.close();
  });

  await step("share kit builds a link, QR code, editable invite and WhatsApp share", async () => {
    await page.goto(`${base}/feedback/share`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Share the questionnaire." }).waitFor();
    assert.match(await page.locator(".fb-link-box > span").innerText(), new RegExp(`${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/feedback$`));
    await page.locator(".fb-qr-frame img").waitFor();
    await page.waitForFunction(() => {
      const img = document.querySelector(".fb-qr-frame img");
      return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 100;
    });
    const inviteBox = page.getByLabel("Invitation message");
    assert.match(await inviteBox.inputValue(), /\/feedback/);
    await inviteBox.fill("Hello team, please share your experience using this short form: " + `${base}/feedback`);
    const popupPromise = desktop.waitForEvent("page");
    await page.getByRole("button", { name: /Share on WhatsApp/ }).click();
    const popup = await popupPromise;
    await popup.waitForLoadState("domcontentloaded").catch(() => {});
    const text = new URL(popup.url()).searchParams.get("text") ?? "";
    assert.match(text, /Hello team, please share your experience/);
    await popup.close();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
    await snap(page, "feedback-05-share-kit.png");
    await page.getByRole("button", { name: "Copy link" }).click();
    await page.getByRole("button", { name: "Copied" }).waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /\/feedback$/);
  });

  const draft = await page.evaluate(() => localStorage.getItem("sahad.feedback.draft.v1"));
  assert.ok(draft, "a draft should have been saved for the mobile layout checks");

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-NG",
    timezoneId: "Africa/Lagos",
  });
  const mobilePage = await mobile.newPage();
  mobilePage.setDefaultTimeout(25_000);
  wireErrors(mobilePage, "mobile");

  await step("mobile welcome, every step and review fit the screen without overflow", async () => {
    await mobilePage.goto(`${base}/feedback`, { waitUntil: "networkidle" });
    await mobilePage.getByRole("heading", { name: /Help us build the right accounting system/ }).waitFor();
    assert.ok((await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1);
    await snap(mobilePage, "feedback-mobile-01-welcome.png");
    const parsed = JSON.parse(draft);
    for (const stepNumber of [1, 2, 3, 4, 5, 6]) {
      parsed.step = stepNumber;
      parsed.started = true;
      await mobilePage.evaluate((value) => {
        localStorage.setItem("sahad.feedback.draft.v1", JSON.stringify(value));
      }, parsed);
      await mobilePage.reload({ waitUntil: "networkidle" });
      await mobilePage.waitForTimeout(300);
      const metrics = await mobilePage.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h: document.documentElement.scrollHeight,
      }));
      assert.ok(metrics.overflow <= 1, `feedback step ${stepNumber} overflowed by ${metrics.overflow}px on mobile`);
      if (stepNumber === 4) await snap(mobilePage, "feedback-mobile-02-step-wish-list.png");
      if (stepNumber === 6) await snap(mobilePage, "feedback-mobile-03-review.png");
    }
    await mobilePage.goto(`${base}/feedback/share`, { waitUntil: "networkidle" });
    await mobilePage.getByRole("heading", { name: "Share the questionnaire." }).waitFor();
    assert.ok((await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1);
    await snap(mobilePage, "feedback-mobile-04-share-kit.png");
  });

  assert.deepEqual(errors, [], `Browser errors: ${errors.join("\n")}`);
  console.log(`\nAll ${stepResults.length} questionnaire checks passed.`);
} catch (error) {
  console.error("\nQUESTIONNAIRE CHECK FAILED", error);
  console.error("Completed steps:", stepResults);
  console.error("Browser errors:", errors);
  await page.screenshot({ path: path.join(outDir, "feedback-test-failure.png"), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
