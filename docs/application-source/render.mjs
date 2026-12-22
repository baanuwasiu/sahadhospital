/**
 * Print the management application HTML to an A4 PDF and capture every sheet
 * as a PNG for visual review.
 *
 *   node docs/application-source/render.mjs
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(here, "..");
const previewDir = path.join(here, "preview");
fs.mkdirSync(previewDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 794, height: 1123 },
  deviceScaleFactor: 1.4,
});
const page = await context.newPage();
page.setDefaultTimeout(30_000);
const messages = [];
page.on("pageerror", (error) => messages.push(`PAGE: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") messages.push(`CONSOLE: ${message.text()}`);
});

await page.goto(pathToFileURL(path.join(here, "application.html")).href, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);

const metrics = await page.evaluate(() => {
  const pages = Array.from(document.querySelectorAll(".page"));
  return pages.map((section, index) => {
    const body = section.querySelector(".page-body");
    const foot = section.querySelector(".page-foot");
    const head = section.querySelector(".page-head");
    const bodyRect = body?.getBoundingClientRect();
    const footRect = foot?.getBoundingClientRect();
    const children = body ? Array.from(body.children) : [];
    const lastBottom = children.length
      ? Math.max(...children.map((child) => child.getBoundingClientRect().bottom))
      : 0;
    const firstTop = children.length ? Math.min(...children.map((child) => child.getBoundingClientRect().top)) : 0;
    return {
      page: index + 1,
      title: section.querySelector("h1, h2")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 70),
      height: Math.round(section.getBoundingClientRect().height),
      bodyClient: body ? body.clientHeight : null,
      bodyScroll: body ? body.scrollHeight : null,
      overflow: body ? body.scrollHeight - body.clientHeight : 0,
      contentBottom: bodyRect ? Math.round(lastBottom - bodyRect.top) : null,
      contentTop: bodyRect ? Math.round(firstTop - bodyRect.top) : null,
      footTop: footRect ? Math.round(footRect.top) : null,
      bodyBottom: bodyRect ? Math.round(bodyRect.bottom) : null,
      headBottom: head ? Math.round(head.getBoundingClientRect().bottom) : null,
    };
  });
});
console.log(JSON.stringify(metrics, null, 2));

const sheets = page.locator(".page");
for (let i = 0; i < (await sheets.count()); i += 1) {
  await sheets.nth(i).screenshot({
    path: path.join(previewDir, `page-${String(i + 1).padStart(2, "0")}.png`),
    animations: "disabled",
  });
}

await page.emulateMedia({ media: "print" });
await page.pdf({
  path: path.join(docsDir, "Sahad-Bespoke-Accounting-Application.pdf"),
  format: "A4",
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: false,
});

if (messages.length) {
  console.error("BROWSER ERRORS:", messages);
  process.exitCode = 1;
}
await browser.close();
