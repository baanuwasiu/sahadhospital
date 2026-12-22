/**
 * Produces letterhead-ready A4 PDF samples straight from the built app's
 * print stylesheet. Run with the preview on :4173.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const base = process.env.SAHAD_URL ?? "http://127.0.0.1:4173";
const outDir = path.resolve("docs");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({ viewport: { width: 1440, height: 920 }, locale: "en-NG" });
const page = await context.newPage();
page.setDefaultTimeout(30000);
await page.goto(base, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Fill in demo details" }).click();
await page.getByRole("button", { name: "Sign in to Sahad" }).click();
await page.waitForURL(`${base}/`);

const exports = [
  ["pl", "sahad-statement-of-profit-or-loss.pdf"],
  ["bs", "sahad-statement-of-financial-position.pdf"],
  ["tb", "sahad-trial-balance.pdf"],
  ["gl", "sahad-general-ledger-sample.pdf"],
];
for (const [type, filename] of exports) {
  await page.goto(`${base}/reports?type=${type}`, { waitUntil: "networkidle" });
  await page.locator(".report-document").waitFor();
  await page.emulateMedia({ media: "print" });
  await page.pdf({
    path: path.join(outDir, filename),
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
  });
  await page.emulateMedia({ media: "screen" });
  console.log("Wrote", filename);
}
await browser.close();
