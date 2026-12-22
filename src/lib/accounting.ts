import type {
  Account,
  AccountType,
  AppState,
  Bill,
  BillStatus,
  Journal,
  JournalKind,
} from "../types";

export const BANK_ACCOUNT_CODES = ["1102", "1103", "1104", "1105"] as const;
export const RECONCILABLE_CODES = ["1102", "1103"] as const;
export const AP_ACCOUNT_CODE = "2115";

const DEBIT_NATURE = new Set<AccountType>([
  "Other Current Asset",
  "Fixed Asset",
  "Cost of Goods Sold",
  "Expense",
]);

const ASSET_TYPES = new Set<AccountType>(["Other Current Asset", "Fixed Asset", "Contra Asset"]);
const LIABILITY_TYPES = new Set<AccountType>(["Other Current Liability", "Long-Term Liability"]);
const INCOME_TYPES = new Set<AccountType>(["Income", "Other Income"]);
const EXPENSE_TYPES = new Set<AccountType>(["Cost of Goods Sold", "Expense"]);

export const JOURNAL_KIND_LABEL: Record<JournalKind, string> = {
  opening: "Opening balances",
  receipt: "Receipt",
  expense: "Expense",
  payroll: "Payroll",
  "payroll-remittance": "Statutory remittance",
  depreciation: "Depreciation",
  bill: "Bill",
  "bill-payment": "Bill payment",
  general: "General journal",
  reversal: "Reversal",
};

export function isDebitNature(type: AccountType): boolean {
  return DEBIT_NATURE.has(type);
}

export function isAssetType(type: AccountType): boolean {
  return ASSET_TYPES.has(type);
}

export function isLiabilityType(type: AccountType): boolean {
  return LIABILITY_TYPES.has(type);
}

export function isIncomeType(type: AccountType): boolean {
  return INCOME_TYPES.has(type);
}

export function isExpenseType(type: AccountType): boolean {
  return EXPENSE_TYPES.has(type);
}

export function isBankCode(code: string): boolean {
  return (BANK_ACCOUNT_CODES as readonly string[]).includes(code);
}

export function isPosted(journal: Journal): boolean {
  return journal.status === "posted" || journal.status === "reversed";
}

export function activePosted(journal: Journal): boolean {
  return journal.status === "posted";
}

export function accountMap(accounts: Account[]): Map<string, Account> {
  return new Map(accounts.map((account) => [account.code, account]));
}

export interface DateRange {
  from?: string;
  to?: string;
}

export function journalLines(
  journals: Journal[],
  filter: { accountCode?: string; accountCodes?: readonly string[]; codes?: Set<string>; from?: string; to?: string },
): Array<{ journal: Journal; line: Journal["lines"][number] }> {
  const { accountCode, accountCodes, codes, from, to } = filter;
  const result: Array<{ journal: Journal; line: Journal["lines"][number] }> = [];
  for (const journal of journals) {
    if (!isPosted(journal)) continue;
    if (from && journal.date < from) continue;
    if (to && journal.date > to) continue;
    for (const line of journal.lines) {
      if (accountCode && line.accountCode !== accountCode) continue;
      if (accountCodes && !accountCodes.includes(line.accountCode)) continue;
      if (codes && !codes.has(line.accountCode)) continue;
      result.push({ journal, line });
    }
  }
  return result;
}

/** Raw debit-minus-credit movement, restricted to non-draft journals. */
export function drMinusCr(
  journals: Journal[],
  filter: { accountCode?: string; accountCodes?: readonly string[]; codes?: Set<string>; from?: string; to?: string } = {},
): number {
  let total = 0;
  for (const { line } of journalLines(journals, filter)) {
    total += line.debit - line.credit;
  }
  return total;
}

export function naturalBalance(
  account: Account,
  journals: Journal[],
  from?: string,
  to?: string,
): number {
  const net = drMinusCr(journals, { accountCode: account.code, from, to });
  return isDebitNature(account.type) ? net : -net;
}

/** Chart and ledger presentation: contra-asset accounts stay on their natural credit side. */
export function accountDisplayBalance(
  account: Account,
  journals: Journal[],
  from?: string,
  to?: string,
): number {
  return naturalBalance(account, journals, from, to);
}

/** Balance-sheet presentation: assets reduce by their contra accounts. */
export function assetPresentationBalance(account: Account, journals: Journal[], to: string): number {
  return drMinusCr(journals, { accountCode: account.code, to });
}

export function totalDebits(journals: Journal[]): number {
  return journals.reduce((sum, journal) => sum + journal.lines.reduce((inner, line) => inner + line.debit, 0), 0);
}

export function totalCredits(journals: Journal[]): number {
  return journals.reduce((sum, journal) => sum + journal.lines.reduce((inner, line) => inner + line.credit, 0), 0);
}

export function journalAmount(journal: Journal): number {
  return journal.lines.reduce((sum, line) => sum + line.debit, 0);
}

export function journalIsBalanced(journal: Pick<Journal, "lines">): boolean {
  const debit = journal.lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = journal.lines.reduce((sum, line) => sum + line.credit, 0);
  return Math.abs(debit - credit) < 0.005 && debit > 0;
}

export function journalTouchesBank(journal: Journal): boolean {
  return journal.lines.some((line) => isBankCode(line.accountCode));
}

export function journalTouchesCode(journal: Journal, code: string): boolean {
  return journal.lines.some((line) => line.accountCode === code);
}

export function findBankCodesInJournal(journal: Journal): string[] {
  return Array.from(new Set(journal.lines.filter((line) => isBankCode(line.accountCode)).map((line) => line.accountCode)));
}

export function findLineForAccount(journal: Journal, code: string): Journal["lines"][number] | undefined {
  return journal.lines.find((line) => line.accountCode === code);
}

export function isReceiptJournal(journal: Journal, accounts: Account[]): boolean {
  if (journal.status !== "posted") return false;
  const map = accountMap(accounts);
  const receivesCash = journal.lines.some((line) => isBankCode(line.accountCode) && line.debit > 0);
  const recognisesIncome = journal.lines.some((line) => {
    const account = map.get(line.accountCode);
    return account !== undefined && isIncomeType(account.type) && line.credit > line.debit;
  });
  return receivesCash && recognisesIncome;
}

export function isSpendJournal(journal: Journal, accounts: Account[]): boolean {
  if (journal.status !== "posted") return false;
  const map = accountMap(accounts);
  return journal.lines.some((line) => {
    const account = map.get(line.accountCode);
    return account !== undefined && isExpenseType(account.type) && line.debit > 0;
  });
}

export function canReverseJournal(journal: Journal): boolean {
  return (
    journal.status === "posted" &&
    !["opening", "bill", "bill-payment", "reversal"].includes(journal.kind)
  );
}

export function dateInPeriod(state: AppState, date: string): boolean {
  return date >= state.settings.periodStart && date <= state.settings.periodEnd;
}

export function monthsBetween(start: string, end: string): Array<{ key: string; label: string; longLabel: string; from: string; to: string }> {
  const [startYear, startMonth] = start.split("-").map(Number);
  const [endYear, endMonth] = end.split("-").map(Number);
  const months: Array<{ key: string; label: string; longLabel: string; from: string; to: string }> = [];
  let year = startYear;
  let month = startMonth;
  while (year < endYear || (year === endYear && month <= endMonth)) {
    const lastDay = new Date(year, month, 0).getDate();
    const key = `${year}-${String(month).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("en-GB", { month: "short" }).format(new Date(year, month - 1, 1));
    const longLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(
      new Date(year, month - 1, 1),
    );
    months.push({
      key,
      label,
      longLabel,
      from: `${key}-01`,
      to: `${key}-${String(lastDay).padStart(2, "0")}`,
    });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

export function isDefaultPeriod(state: AppState, from: string, to: string): boolean {
  return from === state.settings.periodStart && to === state.settings.periodEnd;
}

export interface PLRow {
  account: Account;
  current: number;
  prior: number;
}

export interface PLSummary {
  revenueRows: PLRow[];
  cogsRows: PLRow[];
  opexRows: PLRow[];
  otherIncomeRows: PLRow[];
  financeRows: PLRow[];
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  opex: number;
  operatingProfit: number;
  otherIncome: number;
  finance: number;
  surplus: number;
  prior: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    opex: number;
    operatingProfit: number;
    otherIncome: number;
    finance: number;
    surplus: number;
  } | null;
}

function rowTotal(rows: PLRow[], currentKey: "current" | "prior" = "current"): number {
  return rows.reduce((sum, row) => sum + (currentKey === "current" ? row.current : row.prior), 0);
}

function hasValue(row: PLRow): boolean {
  return Math.abs(row.current) >= 0.005 || Math.abs(row.prior) >= 0.005;
}

export function getPLSummary(
  state: AppState,
  from: string,
  to: string,
  includePrior = true,
): PLSummary {
  const priorOn = includePrior && isDefaultPeriod(state, from, to);
  const rows: PLRow[] = state.accounts
    .filter((account) => isIncomeType(account.type) || isExpenseType(account.type))
    .map((account) => ({
      account,
      current: naturalBalance(account, state.journals, from, to),
      prior: priorOn ? (state.priorYear[account.code] ?? 0) : 0,
    }))
    .filter(hasValue)
    .sort((a, b) => a.account.code.localeCompare(b.account.code));

  const revenueRows = rows.filter((row) => row.account.type === "Income");
  const otherIncomeRows = rows.filter((row) => row.account.type === "Other Income");
  const cogsRows = rows.filter((row) => row.account.type === "Cost of Goods Sold");
  const opexRows = rows.filter(
    (row) => row.account.type === "Expense" && !row.account.code.startsWith("8"),
  );
  const financeRows = rows.filter(
    (row) => row.account.type === "Expense" && row.account.code.startsWith("8"),
  );

  const revenue = rowTotal(revenueRows);
  const cogs = rowTotal(cogsRows);
  const grossProfit = revenue - cogs;
  const opex = rowTotal(opexRows);
  const operatingProfit = grossProfit - opex;
  const otherIncome = rowTotal(otherIncomeRows);
  const finance = rowTotal(financeRows);
  const surplus = operatingProfit + otherIncome - finance;

  let prior: PLSummary["prior"] = null;
  if (priorOn) {
    const priorRevenue = rowTotal(revenueRows, "prior");
    const priorCogs = rowTotal(cogsRows, "prior");
    const priorGross = priorRevenue - priorCogs;
    const priorOpex = rowTotal(opexRows, "prior");
    const priorOperating = priorGross - priorOpex;
    const priorOther = rowTotal(otherIncomeRows, "prior");
    const priorFinance = rowTotal(financeRows, "prior");
    prior = {
      revenue: priorRevenue,
      cogs: priorCogs,
      grossProfit: priorGross,
      opex: priorOpex,
      operatingProfit: priorOperating,
      otherIncome: priorOther,
      finance: priorFinance,
      surplus: priorOperating + priorOther - priorFinance,
    };
  }

  return {
    revenueRows,
    cogsRows,
    opexRows,
    otherIncomeRows,
    financeRows,
    revenue,
    cogs,
    grossProfit,
    grossMargin: revenue !== 0 ? (grossProfit / revenue) * 100 : 0,
    opex,
    operatingProfit,
    otherIncome,
    finance,
    surplus,
    prior,
  };
}

export const EXPENSE_GROUP_ORDER = [
  "Clinical supplies",
  "Clinical & patient services",
  "Staff costs",
  "Office & administration",
  "Repairs & maintenance",
  "Utilities & facilities",
  "Insurance",
  "Technology & communications",
  "Training & development",
  "Marketing & community",
  "Depreciation",
  "Finance costs",
  "Other operating expenses",
] as const;

export type ExpenseGroupName = (typeof EXPENSE_GROUP_ORDER)[number];

const EXPENSE_GROUP_COLORS: Record<ExpenseGroupName, string> = {
  "Clinical supplies": "#0d7c59",
  "Clinical & patient services": "#22a47a",
  "Staff costs": "#173f5f",
  "Office & administration": "#66a6c9",
  "Repairs & maintenance": "#d2a64b",
  "Utilities & facilities": "#84b8a5",
  "Insurance": "#7b8fca",
  "Technology & communications": "#5c7f9e",
  "Training & development": "#b57edc",
  "Marketing & community": "#d97a6c",
  "Depreciation": "#8e9aa4",
  "Finance costs": "#c49156",
  "Other operating expenses": "#a2b3a7",
};

export function expenseGroupFor(account: Account): ExpenseGroupName {
  const code = Number(account.code);
  if (account.type === "Cost of Goods Sold" || (code >= 5000 && code < 5200)) return "Clinical supplies";
  if (code >= 5200 && code < 5400) return "Clinical & patient services";
  if (code >= 6000 && code < 6100) return "Staff costs";
  if (code >= 6100 && code < 6300) return "Office & administration";
  if (code >= 6300 && code < 6400) return "Repairs & maintenance";
  if (code >= 6400 && code < 6500) return "Utilities & facilities";
  if (code >= 6500 && code < 6600) return "Insurance";
  if (code >= 6600 && code < 6700) return "Technology & communications";
  if (code >= 6700 && code < 6800) return "Training & development";
  if (code >= 6800 && code < 6900) return "Marketing & community";
  if (code >= 6900 && code < 7000) return "Depreciation";
  if (code >= 8000 && code < 8999) return "Finance costs";
  return "Other operating expenses";
}

export function expenseGroupColor(group: string): string {
  return EXPENSE_GROUP_COLORS[group as ExpenseGroupName] ?? "#a2b3a7";
}

export interface ExpenseGroup {
  name: ExpenseGroupName;
  color: string;
  current: number;
  prior: number;
  rows: PLRow[];
}

export function getExpenseGroups(
  state: AppState,
  from: string,
  to: string,
  includePrior = true,
): ExpenseGroup[] {
  const summary = getPLSummary(state, from, to, includePrior);
  const rows = [...summary.cogsRows, ...summary.opexRows, ...summary.financeRows];
  const grouped = new Map<ExpenseGroupName, PLRow[]>();
  for (const row of rows) {
    const group = expenseGroupFor(row.account);
    const existing = grouped.get(group);
    if (existing) existing.push(row);
    else grouped.set(group, [row]);
  }
  return EXPENSE_GROUP_ORDER.filter((name) => grouped.has(name)).map((name) => {
    const groupRows = grouped.get(name) ?? [];
    return {
      name,
      color: expenseGroupColor(name),
      current: rowTotal(groupRows),
      prior: rowTotal(groupRows, "prior"),
      rows: groupRows,
    };
  });
}

export interface RevenueHeadRow {
  account: Account;
  current: number;
  prior: number;
  growth: number | null;
  share: number;
  priorShare: number;
  monthly: number[];
}

export interface RevenueSummary {
  heads: RevenueHeadRow[];
  total: number;
  prior: number;
  growth: number | null;
  months: Array<{ key: string; label: string; longLabel: string; from: string; to: string }>;
  monthlyTotals: number[];
  otherIncome: number;
  otherIncomePrior: number;
}

export function getRevenueSummary(state: AppState): RevenueSummary {
  const months = monthsBetween(state.settings.periodStart, state.settings.periodEnd);
  const headsRaw = state.accounts
    .filter((account) => account.type === "Income" && account.active)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((account) => {
      const current = naturalBalance(
        account,
        state.journals,
        state.settings.periodStart,
        state.settings.periodEnd,
      );
      const prior = state.priorYear[account.code] ?? 0;
      const monthly = months.map((month) => naturalBalance(account, state.journals, month.from, month.to));
      return { account, current, prior, monthly };
    });
  const total = headsRaw.reduce((sum, row) => sum + row.current, 0);
  const prior = headsRaw.reduce((sum, row) => sum + row.prior, 0);
  const priorTotalForShare = prior;
  const heads: RevenueHeadRow[] = headsRaw.map((row) => ({
    ...row,
    growth: row.prior > 0 ? ((row.current - row.prior) / row.prior) * 100 : null,
    share: total > 0 ? (row.current / total) * 100 : 0,
    priorShare: priorTotalForShare > 0 ? (row.prior / priorTotalForShare) * 100 : 0,
  }));
  const monthlyTotals = months.map((_, index) => heads.reduce((sum, row) => sum + (row.monthly[index] ?? 0), 0));
  const otherIncomeRows = state.accounts
    .filter((account) => account.type === "Other Income")
    .map((account) => ({
      current: naturalBalance(account, state.journals, state.settings.periodStart, state.settings.periodEnd),
      prior: state.priorYear[account.code] ?? 0,
    }));
  return {
    heads,
    total,
    prior,
    growth: prior > 0 ? ((total - prior) / prior) * 100 : null,
    months,
    monthlyTotals,
    otherIncome: otherIncomeRows.reduce((sum, row) => sum + row.current, 0),
    otherIncomePrior: otherIncomeRows.reduce((sum, row) => sum + row.prior, 0),
  };
}

export interface MonthlyPoint {
  key: string;
  label: string;
  longLabel: string;
  income: number;
  otherIncome: number;
  spend: number;
  surplus: number;
}

export function getMonthlySeries(state: AppState): MonthlyPoint[] {
  const incomeCodes = new Set(state.accounts.filter((a) => a.type === "Income").map((a) => a.code));
  const otherIncomeCodes = new Set(state.accounts.filter((a) => a.type === "Other Income").map((a) => a.code));
  const spendCodes = new Set(
    state.accounts.filter((a) => a.type === "Expense" || a.type === "Cost of Goods Sold").map((a) => a.code),
  );
  return monthsBetween(state.settings.periodStart, state.settings.periodEnd).map((month) => {
    const income = -drMinusCr(state.journals, { codes: incomeCodes, from: month.from, to: month.to });
    const otherIncome = -drMinusCr(state.journals, { codes: otherIncomeCodes, from: month.from, to: month.to });
    const spend = drMinusCr(state.journals, { codes: spendCodes, from: month.from, to: month.to });
    return {
      key: month.key,
      label: month.label,
      longLabel: month.longLabel,
      income,
      otherIncome,
      spend,
      surplus: income + otherIncome - spend,
    };
  });
}

export function getCashAccounts(state: AppState): Array<{
  account: Account;
  balance: number;
  inflows: number;
  outflows: number;
  lastMovement?: string;
}> {
  return state.accounts
    .filter((account) => isBankCode(account.code))
    .map((account) => {
      const balance = drMinusCr(state.journals, { accountCode: account.code, to: state.settings.periodEnd });
      const inflows = drMinusCr(state.journals, {
        accountCode: account.code,
        from: state.settings.periodStart,
        to: state.settings.periodEnd,
      });
      const debitTotal = journalLines(state.journals, { accountCode: account.code, from: state.settings.periodStart, to: state.settings.periodEnd }).reduce((sum, item) => sum + item.line.debit, 0);
      const creditTotal = journalLines(state.journals, { accountCode: account.code, from: state.settings.periodStart, to: state.settings.periodEnd }).reduce((sum, item) => sum + item.line.credit, 0);
      const movementJournals = state.journals.filter(
        (journal) => isPosted(journal) && journalTouchesCode(journal, account.code),
      );
      const lastMovement = movementJournals.map((journal) => journal.date).sort().at(-1);
      void inflows;
      return { account, balance, inflows: debitTotal, outflows: creditTotal, lastMovement };
    });
}

export function getAccountLedger(
  state: AppState,
  code: string,
  from: string,
  to: string,
): {
  account?: Account;
  opening: number;
  rows: Array<{
    journal: Journal;
    line: Journal["lines"][number];
    running: number;
  }>;
  closing: number;
} {
  const account = accountMap(state.accounts).get(code);
  if (!account) return { opening: 0, rows: [], closing: 0 };
  const factor = isDebitNature(account.type) ? 1 : -1;
  const before = drMinusCr(state.journals, { accountCode: code, to: previousDay(from) });
  let running = before * factor;
  const opening = running;
  const entries = journalLines(state.journals, { accountCode: code, from, to }).sort((a, b) => {
    if (a.journal.date !== b.journal.date) return a.journal.date.localeCompare(b.journal.date);
    if (a.journal.number !== b.journal.number) return a.journal.number.localeCompare(b.journal.number);
    return a.line.id.localeCompare(b.line.id);
  });
  const rows = entries.map(({ journal, line }) => {
    running += (line.debit - line.credit) * factor;
    return { journal, line, running };
  });
  return { account, opening, rows, closing: running };
}

function previousDay(dateString: string): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const d = new Date(year, month - 1, day - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export interface TrialBalanceRow {
  account: Account;
  debit: number;
  credit: number;
  balance: number;
}

export function getTrialBalance(state: AppState, asOf: string): {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
} {
  const rows: TrialBalanceRow[] = state.accounts
    .map((account) => {
      const net = drMinusCr(state.journals, { accountCode: account.code, to: asOf });
      return {
        account,
        debit: net > 0.004 ? net : 0,
        credit: net < -0.004 ? -net : 0,
        balance: net,
      };
    })
    .sort((a, b) => a.account.code.localeCompare(b.account.code));
  const totalDebit = rows.reduce((sum, row) => sum + row.debit, 0);
  const totalCredit = rows.reduce((sum, row) => sum + row.credit, 0);
  return { rows, totalDebit, totalCredit, balanced: Math.abs(totalDebit - totalCredit) < 0.01 };
}

export interface StatementRow {
  label: string;
  code?: string;
  amount: number;
  emphasis?: "section" | "total" | "grand";
}

export interface BalanceSheet {
  currentAssets: StatementRow[];
  nonCurrentAssets: StatementRow[];
  currentLiabilities: StatementRow[];
  nonCurrentLiabilities: StatementRow[];
  equity: StatementRow[];
  totalCurrentAssets: number;
  totalNonCurrentAssets: number;
  totalAssets: number;
  totalCurrentLiabilities: number;
  totalNonCurrentLiabilities: number;
  totalLiabilities: number;
  retainedEarnings: number;
  currentSurplus: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  difference: number;
  balanced: boolean;
}

export function getBalanceSheet(state: AppState, asOf: string): BalanceSheet {
  const assets = state.accounts.filter((account) => isAssetType(account.type) && account.active);
  const currentAssets: StatementRow[] = [];
  const nonCurrentAssets: StatementRow[] = [];
  for (const account of assets) {
    const amount = assetPresentationBalance(account, state.journals, asOf);
    if (Math.abs(amount) < 0.005) continue;
    const row: StatementRow = { label: account.name, code: account.code, amount };
    const isCurrent =
      account.type === "Other Current Asset" ||
      (account.type === "Contra Asset" && Number(account.code) < 1200);
    if (isCurrent) currentAssets.push(row);
    else nonCurrentAssets.push(row);
  }
  currentAssets.sort((a, b) => (a.code ?? "").localeCompare(b.code ?? ""));
  nonCurrentAssets.sort((a, b) => (a.code ?? "").localeCompare(b.code ?? ""));

  const currentLiabilities: StatementRow[] = [];
  const nonCurrentLiabilities: StatementRow[] = [];
  for (const account of state.accounts.filter((a) => isLiabilityType(a.type) && a.active)) {
    const amount = -drMinusCr(state.journals, { accountCode: account.code, to: asOf });
    if (Math.abs(amount) < 0.005) continue;
    const row: StatementRow = { label: account.name, code: account.code, amount };
    if (account.type === "Other Current Liability") currentLiabilities.push(row);
    else nonCurrentLiabilities.push(row);
  }
  currentLiabilities.sort((a, b) => (a.code ?? "").localeCompare(b.code ?? ""));
  nonCurrentLiabilities.sort((a, b) => (a.code ?? "").localeCompare(b.code ?? ""));

  const equity: StatementRow[] = [];
  for (const account of state.accounts.filter((a) => a.type === "Equity" && a.active)) {
    const amount = -drMinusCr(state.journals, { accountCode: account.code, to: asOf });
    if (Math.abs(amount) >= 0.005) equity.push({ label: account.name, code: account.code, amount });
  }
  const pl = getPLSummary(state, state.settings.periodStart, asOf, false);
  const retainedEarnings = equity.reduce((sum, row) => sum + row.amount, 0);
  const currentSurplus = pl.surplus;
  const totalCurrentAssets = currentAssets.reduce((sum, row) => sum + row.amount, 0);
  const totalNonCurrentAssets = nonCurrentAssets.reduce((sum, row) => sum + row.amount, 0);
  const totalAssets = totalCurrentAssets + totalNonCurrentAssets;
  const totalCurrentLiabilities = currentLiabilities.reduce((sum, row) => sum + row.amount, 0);
  const totalNonCurrentLiabilities = nonCurrentLiabilities.reduce((sum, row) => sum + row.amount, 0);
  const totalLiabilities = totalCurrentLiabilities + totalNonCurrentLiabilities;
  const totalEquity = retainedEarnings + currentSurplus;
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
  const difference = totalAssets - totalLiabilitiesAndEquity;
  return {
    currentAssets,
    nonCurrentAssets,
    currentLiabilities,
    nonCurrentLiabilities,
    equity,
    totalCurrentAssets,
    totalNonCurrentAssets,
    totalAssets,
    totalCurrentLiabilities,
    totalNonCurrentLiabilities,
    totalLiabilities,
    retainedEarnings,
    currentSurplus,
    totalEquity,
    totalLiabilitiesAndEquity,
    difference,
    balanced: Math.abs(difference) < 0.01,
  };
}

export function billPayments(state: AppState, billId: string): Journal[] {
  return state.journals
    .filter((journal) => journal.billId === billId && journal.kind === "bill-payment" && journal.status === "posted")
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function billPaidAmount(state: AppState, billId: string): number {
  return billPayments(state, billId).reduce((total, journal) => {
    return total + drMinusCr([journal], { accountCode: AP_ACCOUNT_CODE });
  }, 0);
}

export function billBalance(state: AppState, bill: Bill): number {
  return Math.max(0, bill.amount - billPaidAmount(state, bill.id));
}

export function billStatus(state: AppState, bill: Bill): BillStatus {
  const paid = billPaidAmount(state, bill.id);
  if (paid >= bill.amount - 0.005) return "Paid";
  if (bill.dueDate < state.settings.periodEnd) return "Overdue";
  if (paid > 0.005) return "Part-paid";
  return "Open";
}

export function getOutstandingBills(state: AppState): Bill[] {
  return state.bills
    .filter((bill) => billBalance(state, bill) > 0.005)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function getBankLedgerState(state: AppState, code: string): {
  ledger: number;
  cleared: number;
  difference: number;
  unclearedCount: number;
  statementBalance: number;
  statementDifference: number;
} {
  const account = accountMap(state.accounts).get(code);
  const rec = state.reconciliations[code];
  const bankJournals = state.journals.filter(
    (journal) =>
      isPosted(journal) &&
      journal.date <= state.settings.periodEnd &&
      journal.lines.some((line) => line.accountCode === code),
  );
  const ledger = drMinusCr(state.journals, { accountCode: code, to: state.settings.periodEnd });
  const cleared = bankJournals
    .filter((journal) => journal.cleared === true)
    .reduce((sum, journal) => {
      const line = journal.lines.find((l) => l.accountCode === code);
      return sum + (line ? line.debit - line.credit : 0);
    }, 0);
  const statementBalance = rec?.statementBalance ?? ledger;
  void account;
  return {
    ledger,
    cleared,
    difference: ledger - cleared,
    unclearedCount: bankJournals.filter((journal) => journal.cleared !== true).length,
    statementBalance,
    statementDifference: statementBalance - cleared,
  };
}

export function getAccountTypeOptions(): AccountType[] {
  return [
    "Other Current Asset",
    "Fixed Asset",
    "Contra Asset",
    "Other Current Liability",
    "Long-Term Liability",
    "Equity",
    "Income",
    "Other Income",
    "Cost of Goods Sold",
    "Expense",
  ];
}
