/**
 * Mobile/tablet layout smoke test. Captures a 390px viewport and checks for
 * page-level horizontal overflow on every main screen.
 */
import assert from "node:assert/strict";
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
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: "en-NG",
  timezoneId: "Africa/Lagos",
});
const page = await context.newPage();
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", (error) => errors.push(`PAGE: ${error.message}`));
page.on("console", (message) => message.type() === "error" && errors.push(`CONSOLE: ${message.text()}`));

async function shot(name) {
  await page.screenshot({
    path: path.join(outDir, name),
    fullPage: true,
    animations: "disabled",
    timeout: 60000,
  });
}

try {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Welcome back." }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, "login fits mobile");
  await shot("mobile-01-login.png");
  await page.getByRole("button", { name: "Fill in demo details" }).click();
  await page.getByRole("button", { name: "Sign in to Sahad" }).click();
  await page.waitForURL(`${base}/`);
  await page.getByRole("heading", { name: /Financial overview/ }).waitFor();
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, "dashboard fits mobile");
  await shot("mobile-02-dashboard.png");

  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.locator(".sidebar.is-open").waitFor();
  await shot("mobile-03-menu.png");
  await page.locator(".sidebar.is-open").getByRole("link", { name: "Revenue by head" }).click();
  await page.waitForURL(/\/revenue/);
  await page.locator(".sidebar-backdrop.is-open").waitFor({ state: "detached" }).catch(() => {});

  const routes = [
    ["dashboard", "/"],
    ["accounts", "/accounts"],
    ["journals", "/journals"],
    ["composer", "/journals/new"],
    ["revenue", "/revenue"],
    ["receipts", "/receipts"],
    ["expenses", "/expenses"],
    ["bills", "/bills"],
    ["banking", "/banking"],
    ["reconcile", "/reconcile"],
    ["report-pl", "/reports?type=pl"],
    ["report-bs", "/reports?type=bs"],
    ["report-tb", "/reports?type=tb"],
    ["report-gl", "/reports?type=gl"],
    ["suppliers", "/suppliers"],
    ["customers", "/customers"],
    ["team", "/team"],
  ];
  for (const [name, route] of routes) {
    await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(750);
    const metrics = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      height: document.documentElement.scrollHeight,
      h1: document.querySelectorAll("h1").length,
      topbarWidth: document.querySelector(".topbar")?.getBoundingClientRect().width ?? 0,
    }));
    assert.ok(metrics.overflowX <= 1, `${route} has ${metrics.overflowX}px page-level horizontal overflow`);
    assert.equal(metrics.h1, 1, `${route} should have one h1`);
    assert.ok(metrics.topbarWidth <= 390, `${route} topbar is wider than viewport`);
    console.log("PASS mobile", route, `height ${metrics.height}`);
    if (["dashboard", "accounts", "journals", "composer", "revenue", "bills", "reconcile", "report-pl", "report-bs"].includes(name)) {
      await shot(`mobile-${String(routes.findIndex(([, value]) => value === route) + 4).padStart(2, "0")}-${name}.png`);
    }
  }
  assert.deepEqual(errors, [], `browser errors: ${errors.join("\n")}`);
  console.log("All mobile layout checks passed.");
} catch (error) {
  console.error("RESPONSIVE CHECK FAILED", error);
  console.error("Errors:", errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
