/**
 * End-to-end functional smoke test for the Sahad browser-only ledger.
 * Run against the production preview:
 *   pnpm preview -- --port 4173
 *   node scripts/e2e-check.mjs
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.SAHAD_URL ?? "http://127.0.0.1:4173";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 920 },
  locale: "en-NG",
  timezoneId: "Africa/Lagos",
  acceptDownloads: true,
});
const page = await context.newPage();
page.setDefaultTimeout(25_000);
const consoleErrors = [];
page.on("pageerror", (error) => consoleErrors.push(`PAGE: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(`CONSOLE: ${message.text()}`);
});

const readState = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("sahad.accounting.state.v1") ?? "null"));
const sumNatural = (state, code, side) =>
  state.journals
    .filter((journal) => journal.status !== "draft")
    .flatMap((journal) => journal.lines.filter((line) => line.accountCode === code))
    .reduce((total, line) => total + (side === "debit" ? line.debit - line.credit : line.credit - line.debit), 0);
const wait = (ms = 250) => page.waitForTimeout(ms);
const field = (modal, label) =>
  modal
    .locator(".field")
    .filter({ has: page.locator(".field__label", { hasText: label }) })
    .first();

const steps = [];
async function step(name, fn) {
  await fn();
  steps.push(name);
  console.log("PASS", name);
}

try {
  await step("login screen validates credentials and signs in", async () => {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Welcome back." }).waitFor();
    await page.getByRole("button", { name: "Fill in demo details" }).click();
    await page.locator('input[type="password"]').fill("not-the-password");
    await page.getByRole("button", { name: "Sign in to Sahad" }).click();
    await page.locator(".form-alert").waitFor();
    assert.match(await page.locator(".form-alert").innerText(), /do not match/i);
    await page.getByRole("button", { name: "Fill in demo details" }).click();
    await page.getByRole("button", { name: "Sign in to Sahad" }).click();
    await page.waitForURL(`${base}/`);
    await page.getByRole("heading", { name: /Financial overview/ }).waitFor();
    const state = await readState();
    assert.equal(state.accounts.length, 135, "seeded chart has 114 imported + 21 MVP additions");
    assert.equal(state.bills.length, 6, "seeded bills");
    assert.equal(state.journals.length, 508, "seeded journal register");
    assert.equal(state.journals.filter((journal) => journal.status === "draft").length, 0);
  });

  await step("seeded trial balance balances and the balance sheet ties", async () => {
    const state = await readState();
    const net = new Map();
    for (const journal of state.journals.filter((item) => item.status !== "draft")) {
      for (const line of journal.lines) {
        net.set(line.accountCode, (net.get(line.accountCode) ?? 0) + line.debit - line.credit);
      }
    }
    const total = [...net.values()].reduce((sum, value) => sum + value, 0);
    assert.ok(Math.abs(total) < 0.01, `journal net should be zero, got ${total}`);
    assert.equal(sumNatural(state, "2115", "credit"), 54_350_000, "AP control ties to bill balances");
    assert.ok(Math.abs(sumNatural(state, "4110", "credit")) > 0, "seeded outpatient revenue");

    await page.goto(`${base}/reports?type=bs`, { waitUntil: "networkidle" });
    await page.getByText("Balanced", { exact: true }).first().waitFor();
    assert.match(await page.locator(".statement-check").innerText(), /Total assets agree/);
    await page.goto(`${base}/reports?type=tb`, { waitUntil: "networkidle" });
    assert.match(await page.locator(".statement-check").innerText(), /Debits equal credits/);
  });

  await step("global search finds an account and opens its ledger drawer", async () => {
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await page.keyboard.press("Control+K");
    const search = page.locator(".command__search input");
    await search.waitFor();
    await search.fill("4110");
    await page.getByRole("button", { name: /4110 · Outpatient Consultations/ }).click();
    await page.waitForURL(/\/accounts\?account=4110/);
    await page.getByRole("dialog", { name: "Outpatient Consultations" }).waitFor();
    await page.getByRole("button", { name: "Close panel" }).click();
  });

  let receiptBefore = 0;
  let insuranceBefore = 0;

  await step("create a draft journal, post it, and see the ledger update", async () => {
    let state = await readState();
    receiptBefore = sumNatural(state, "4110", "credit");
    insuranceBefore = sumNatural(state, "6502", "debit");

    await page.goto(`${base}/journals/new`, { waitUntil: "networkidle" });
    assert.equal(await page.getByRole("button", { name: "Post journal" }).isDisabled(), true, "empty journal cannot be posted");
    await page.locator("textarea").fill("E2E adjustment — prepaid asset insurance");
    await page.getByLabel("Reference").fill("E2E-001");
    await page.getByLabel("Line 1 account").selectOption("6502");
    await page.getByLabel("Line 2 account").selectOption("1102");
    await page.getByLabel("Line 1 debit").fill("125000");
    await page.getByRole("button", { name: "Balance entry for me" }).click();
    assert.equal(await page.getByLabel("Line 2 credit").inputValue(), "125000", "balance helper fills the credit line");
    assert.match(await page.locator(".balance-state").innerText(), /Balanced and ready/);
    await page.getByRole("button", { name: "Save as draft" }).click();
    await page.waitForURL(/\/journals\/j-/);
    const journalId = page.url().split("/").pop();
    await wait();
    state = await readState();
    const draft = state.journals.find((journal) => journal.id === journalId);
    assert.equal(draft.status, "draft");
    assert.equal(draft.memo, "E2E adjustment — prepaid asset insurance");
    assert.equal(sumNatural(state, "6502", "debit"), insuranceBefore, "draft does not affect balances");

    await page.getByRole("button", { name: "Post journal" }).first().click();
    await page.getByText("Posted", { exact: true }).first().waitFor();
    await wait();
    state = await readState();
    const posted = state.journals.find((journal) => journal.id === journalId);
    assert.equal(posted.status, "posted");
    assert.equal(posted.postedBy, "Adaeze Okafor");
    assert.equal(sumNatural(state, "6502", "debit"), insuranceBefore + 125000, "posted expense reaches the ledger");

    await page.goto(`${base}/accounts?account=6502`, { waitUntil: "networkidle" });
    await page.getByRole("dialog", { name: "Asset Insurance" }).waitFor();
    assert.match(await page.locator(".account-drawer__balance strong").innerText(), /125,000/);
    await page.getByRole("button", { name: "Close panel" }).click();
  });

  await step("reverse the posted journal and keep the audit trail balanced", async () => {
    const stateBefore = await readState();
    const entry = stateBefore.journals.find((journal) => journal.memo === "E2E adjustment — prepaid asset insurance");
    await page.goto(`${base}/journals/${entry.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Reverse journal" }).click();
    const modal = page.locator(".modal");
    await modal.waitFor();
    await modal.locator("textarea").fill("E2E reversal — test entry no longer required");
    await modal.getByRole("button", { name: "Post reversal" }).click();
    await page.getByText(/has been reversed by REV-2026-/).waitFor();
    await wait();
    const state = await readState();
    const original = state.journals.find((journal) => journal.id === entry.id);
    const reversal = state.journals.find((journal) => journal.reversalOf === entry.id);
    assert.equal(original.status, "reversed");
    assert.ok(reversal, "a reversal journal exists");
    assert.equal(reversal.kind, "reversal");
    assert.equal(sumNatural(state, "6502", "debit"), insuranceBefore, "reversal restores the account balance");
    const ledgerNet = state.journals
      .filter((journal) => journal.id === original.id || journal.id === reversal.id)
      .flatMap((journal) => journal.lines)
      .reduce((sum, line) => sum + line.debit - line.credit, 0);
    assert.ok(Math.abs(ledgerNet) < 0.01, "original + reversal net to zero");
  });

  await step("record a receipt through the revenue template and attribute it by head", async () => {
    const before = await readState();
    const outpatientBefore = sumNatural(before, "4110", "credit");
    await page.goto(`${base}/journals/new?template=receipt`, { waitUntil: "networkidle" });
    assert.equal(await page.getByLabel("Line 1 account").inputValue(), "1102");
    assert.equal(await page.getByLabel("Line 2 account").inputValue(), "4110");
    await page.locator("textarea").fill("E2E receipt — outpatient collections");
    await page.getByLabel("Reference").fill("RCT-E2E-001");
    await page.getByLabel("Line 1 debit").fill("250000");
    await page.getByRole("button", { name: "Balance entry for me" }).click();
    assert.equal(await page.getByLabel("Line 2 credit").inputValue(), "250000");
    await page.getByRole("button", { name: "Post journal" }).click();
    await page.waitForURL(/\/journals\/j-/);
    await wait();
    const after = await readState();
    const receipt = after.journals.find((journal) => journal.memo === "E2E receipt — outpatient collections");
    assert.equal(receipt.kind, "receipt");
    assert.equal(receipt.status, "posted");
    assert.equal(sumNatural(after, "4110", "credit"), outpatientBefore + 250000);

    await page.goto(`${base}/revenue`, { waitUntil: "networkidle" });
    const row = page.locator(".revenue-detail-table tbody tr").filter({ hasText: "Outpatient Consultations" });
    const amountText = await row.locator("td").nth(1).locator("strong").innerText();
    const displayed = Number(amountText.replace(/[^\d]/g, ""));
    assert.equal(displayed, outpatientBefore + 250000, "revenue table reflects the new receipt");
  });

  await step("add a new posting account to the chart", async () => {
    const before = await readState();
    await page.goto(`${base}/accounts?new=1`, { waitUntil: "networkidle" });
    const modal = page.locator(".modal");
    await modal.waitFor();
    await field(modal, "Account number").locator("input").fill("6006");
    await field(modal, "Account name").locator("input").fill("Staff Wellness & Wellbeing");
    await field(modal, "Detail type").locator("input").fill("Staff Welfare");
    await modal.getByRole("button", { name: "Add account" }).click();
    await page.getByRole("dialog", { name: "Staff Wellness & Wellbeing" }).waitFor();
    const after = await readState();
    assert.equal(after.accounts.length, before.accounts.length + 1);
    const account = after.accounts.find((item) => item.code === "6006");
    assert.equal(account.source, "mvp-added");
    assert.equal(account.type, "Expense");
    await page.getByRole("button", { name: "Close panel" }).click();
  });

  let billNumber = "";
  await step("enter a supplier bill and make a part payment, keeping AP tied out", async () => {
    const before = await readState();
    const apBefore = sumNatural(before, "2115", "credit");
    await page.goto(`${base}/bills`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "New bill" }).click();
    let modal = page.locator(".modal");
    await modal.waitFor();
    await field(modal, "Supplier").locator("select").selectOption("sup-brandkraft");
    await field(modal, "Expense or asset account").locator("select").selectOption("6801");
    await modal.locator("textarea").fill("E2E bill — community health radio campaign");
    await field(modal, "Bill amount").locator("input").fill("1200000");
    await modal.getByRole("button", { name: "Save bill" }).click();
    await page.getByRole("dialog", { name: /BILL-2026-0007/ }).waitFor();
    await wait();
    let state = await readState();
    const bill = state.bills.find((item) => item.description === "E2E bill — community health radio campaign");
    billNumber = bill.number;
    assert.equal(bill.amount, 1_200_000);
    assert.equal(sumNatural(state, "2115", "credit"), apBefore + 1_200_000);

    await page.getByRole("button", { name: "Record payment" }).click();
    modal = page.locator(".modal");
    await modal.waitFor();
    await field(modal, "Payment amount").locator("input").fill("500000");
    await field(modal, "Reference").locator("input").fill("E2E-PAY-001");
    await modal.getByRole("button", { name: "Post payment" }).click();
    await wait(450);
    state = await readState();
    assert.equal(sumNatural(state, "2115", "credit"), apBefore + 700_000, "AP reduced by the payment");
    const payment = state.journals.find((journal) => journal.kind === "bill-payment" && journal.billId === bill.id);
    assert.ok(payment, "bill payment journal exists");
    assert.equal(payment.status, "posted");
    assert.match(await page.locator(".bill-drawer__balance").innerText(), /700,000/);
    assert.match(await page.locator(".bill-drawer__top").innerText(), /Part-paid/);

    const newState = await readState();
    const openBills = newState.bills.filter((item) => item.id !== bill.id);
    assert.equal(openBills.length, 6, "new bill is present in the register");
    await page.getByRole("button", { name: "Close panel" }).click();
    await page.getByText(/agrees with the Accounts Payable control/).waitFor();
    assert.match(await page.locator(".page-footnote").innerText(), /55,050,000/);
  });

  await step("clear bank items, update the statement and complete reconciliation", async () => {
    await page.goto(`${base}/reconcile`, { waitUntil: "networkidle" });
    for (let i = 0; i < 20; i += 1) {
      const firstCheck = page.locator(".recon-table tbody input[type=checkbox]").first();
      if ((await firstCheck.count()) === 0) break;
      await firstCheck.click();
      await wait(180);
    }
    await page.getByText("Nothing left to clear").waitFor();
    const ledgerText = await page.locator(".recon-kpi").first().locator("strong").innerText();
    const ledgerNumber = ledgerText.replace(/[^\d.]/g, "");
    const statementInput = page.locator(".recon-statement-input input");
    await statementInput.fill(ledgerNumber);
    await page.getByRole("button", { name: "Update" }).click();
    await wait();
    await page.getByText("The account agrees").waitFor();
    const complete = page.getByRole("button", { name: "Complete reconciliation" });
    assert.equal(await complete.isEnabled(), true);
    await complete.click();
    await page.getByRole("button", { name: /Reconciled for November/ }).waitFor();
    const state = await readState();
    assert.equal(state.reconciliations["1102"].lastReconciledAt, "2026-11-30");

    await page.getByRole("tab", { name: /Savings account/ }).click();
    await page.waitForURL(/account=1103/);
    const checks = page.locator(".recon-table tbody input[type=checkbox]");
    while ((await checks.count()) > 0) {
      await checks.first().click();
      await wait(160);
    }
    await page.getByText("The account agrees").waitFor();
    await page.getByRole("button", { name: "Complete reconciliation" }).click();
    await page.getByRole("button", { name: /Reconciled for November/ }).waitFor();
    const finalState = await readState();
    assert.equal(finalState.reconciliations["1103"].lastReconciledAt, "2026-11-30");
  });

  await step("state persists across reload and reset restores the seeded workspace", async () => {
    await page.reload({ waitUntil: "networkidle" });
    let state = await readState();
    assert.equal(state.accounts.some((account) => account.code === "6006"), true);
    assert.equal(state.bills.length, 7);
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /Reset demo data/ }).click();
    await page.getByRole("button", { name: "Reset workspace" }).click();
    await page.getByText("Demo workspace restored").waitFor();
    await wait(350);
    state = await readState();
    assert.equal(state.accounts.length, 135);
    assert.equal(state.journals.length, 508);
    assert.equal(state.bills.length, 6);
    assert.equal(state.accounts.some((account) => account.code === "6006"), false);
    assert.equal(state.reconciliations["1102"].lastReconciledAt, "2026-10-31");
  });

  assert.deepEqual(consoleErrors, [], `No browser errors expected: ${consoleErrors.join("\n")}`);
  console.log(`\nAll ${steps.length} E2E steps passed.`);
} catch (error) {
  console.error("\nE2E FAILED", error);
  console.error("Completed steps:", steps);
  console.error("Console errors:", consoleErrors);
  try {
    await page.screenshot({ path: "docs/screenshots/e2e-failure.png", fullPage: false });
  } catch {
    // ignore screenshot failures
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}
