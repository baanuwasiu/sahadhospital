/**
 * Local visual smoke test. Requires the preview server on :4173 and Chrome.
 * node scripts/visual-check.mjs
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const base = process.env.SAHAD_URL ?? "http://127.0.0.1:4173";
const outDir = path.resolve("docs", "screenshots");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 920 },
  deviceScaleFactor: 1,
  locale: "en-NG",
  timezoneId: "Africa/Lagos",
});
const page = await context.newPage();
page.setDefaultTimeout(45_000);
const errors = [];
page.on("pageerror", (err) => errors.push(`PAGE: ${err.message}`));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`CONSOLE: ${msg.text()}`);
});
async function shot(filename, fullPage = true) {
  await page.screenshot({ path: path.join(outDir, filename), fullPage, animations: "disabled", timeout: 60_000 });
}

await page.goto(base, { waitUntil: "networkidle" });
await shot("01-login.png");

await page.getByRole("button", { name: "Fill in demo details" }).click();
await page.getByRole("button", { name: "Sign in to Sahad" }).click();
await page.waitForURL(`${base}/`);
await page.waitForLoadState("networkidle");
await page.waitForTimeout(900);
await shot("02-dashboard.png");

console.log("URL after login:", page.url());
console.log("Title:", await page.title());
console.log("Dashboard h1:", await page.locator("h1").first().textContent());

const pages = [
  ["accounts", "/accounts"],
  ["journals", "/journals"],
  ["journal-composer", "/journals/new"],
  ["revenue", "/revenue"],
  ["receipts", "/receipts"],
  ["expenses", "/expenses"],
  ["bills", "/bills"],
  ["banking", "/banking"],
  ["reconcile", "/reconcile"],
  ["reports-pl", "/reports?type=pl"],
  ["reports-bs", "/reports?type=bs"],
  ["reports-tb", "/reports?type=tb"],
  ["reports-gl", "/reports?type=gl"],
  ["suppliers", "/suppliers"],
  ["customers", "/customers"],
  ["team", "/team"],
];
let index = 3;
for (const [name, route] of pages) {
  await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1900);
  const filename = `${String(index).padStart(2, "0")}-${name}.png`;
  await shot(filename);
  console.log(name, "→", await page.locator("h1").first().textContent());
  index += 1;
}
console.log("Errors:", errors);
await browser.close();
