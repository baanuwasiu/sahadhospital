import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Download,
  Landmark,
  Printer,
  Scale,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import {
  accountMap,
  getAccountLedger,
  getBalanceSheet,
  getExpenseGroups,
  getPLSummary,
  getTrialBalance,
} from "../lib/accounting";
import {
  cls,
  downloadCsv,
  formatDate,
  nairaAccounting,
  nairaShort,
  percent,
} from "../lib/format";
import {
  AccountSelect,
  Badge,
  Input,
  PageHeader,
} from "../components/ui";

type ReportType = "pl" | "bs" | "tb" | "gl";

const REPORT_TABS: Array<{ key: ReportType; label: string; hint: string; icon: typeof TrendingUp }> = [
  { key: "pl", label: "Profit or loss", hint: "Performance for a period", icon: TrendingUp },
  { key: "bs", label: "Balance sheet", hint: "Position at a point in time", icon: Landmark },
  { key: "tb", label: "Trial balance", hint: "Every account, debit and credit", icon: Scale },
  { key: "gl", label: "General ledger", hint: "One account, line by line", icon: BookOpen },
];

function parseType(value: string | null): ReportType {
  return value === "bs" || value === "tb" || value === "gl" ? value : "pl";
}

function periodSentence(from: string, to: string): string {
  return `For the period ${formatDate(from)} to ${formatDate(to)}`;
}

function StatementHeader({
  title,
  kicker,
  period,
  asAt,
}: {
  title: string;
  kicker: string;
  period: string;
  asAt?: boolean;
}) {
  return (
    <div className="statement-head">
      <div className="statement-letterhead">
        <div className="statement-letterhead__brand">
          <img src="/sahad-logo.png" alt="" width={46} height={45} />
          <div>
            <strong>SAHAD HOSPITALS LTD</strong>
            <span>Financial reporting</span>
          </div>
        </div>
        <div className="statement-letterhead__meta">
          <Badge tone="neutral">Accrual basis</Badge>
          <span>Amounts in Nigerian Naira (₦)</span>
        </div>
      </div>
      <div className="statement-title">
        <p>{kicker}</p>
        <h2>{title}</h2>
        <span>
          {period}
          {asAt ? "" : " · unaudited"}
        </span>
      </div>
    </div>
  );
}

function ReportRow({
  label,
  code,
  current,
  prior,
  hasPrior,
  emphasis,
  indent = false,
  isGroup = false,
}: {
  label: string;
  code?: string;
  current: number;
  prior?: number;
  hasPrior: boolean;
  emphasis?: "section" | "total" | "grand" | "group";
  indent?: boolean;
  isGroup?: boolean;
}) {
  return (
    <tr
      className={cls(
        "statement-row",
        emphasis && `statement-row--${emphasis}`,
        indent && "statement-row--indent",
        isGroup && "statement-row--group",
      )}
    >
      <td>
        <span className="statement-row__label">
          {label}
          {code && <small>{code}</small>}
        </span>
      </td>
      <td className="num">{nairaAccounting(current)}</td>
      {hasPrior && <td className="num">{prior === undefined ? "—" : nairaAccounting(prior)}</td>}
    </tr>
  );
}

function pLExportRows(summary: ReturnType<typeof getPLSummary>): Array<Array<string | number>> {
  const rows: Array<Array<string | number>> = [];
  for (const row of summary.revenueRows) rows.push(["Revenue", row.account.code, row.account.name, row.current, row.prior]);
  rows.push(["Subtotal", "", "Patient service revenue", summary.revenue, summary.prior?.revenue ?? 0]);
  for (const row of summary.cogsRows) rows.push(["Cost of sales", row.account.code, row.account.name, row.current, row.prior]);
  rows.push(["Subtotal", "", "Gross profit", summary.grossProfit, summary.prior?.grossProfit ?? 0]);
  for (const row of summary.opexRows) rows.push(["Operating expenses", row.account.code, row.account.name, row.current, row.prior]);
  rows.push(["Subtotal", "", "Operating profit", summary.operatingProfit, summary.prior?.operatingProfit ?? 0]);
  for (const row of summary.otherIncomeRows) rows.push(["Other income", row.account.code, row.account.name, row.current, row.prior]);
  for (const row of summary.financeRows) rows.push(["Finance costs", row.account.code, row.account.name, row.current, row.prior]);
  rows.push(["Total", "", "Surplus before tax", summary.surplus, summary.prior?.surplus ?? 0]);
  return rows;
}

function PLReport({
  from,
  to,
  showDetail,
}: {
  from: string;
  to: string;
  showDetail: boolean;
}) {
  const { state } = useApp();
  const summary = useMemo(() => getPLSummary(state, from, to), [state, from, to]);
  const groups = useMemo(() => getExpenseGroups(state, from, to), [state, from, to]);
  const hasPrior = summary.prior !== null;
  const operatingGroups = groups.filter(
    (group) => group.name !== "Clinical supplies" && group.name !== "Finance costs",
  );

  if (summary.revenueRows.length === 0 && summary.opexRows.length === 0 && summary.cogsRows.length === 0) {
    return (
      <div className="report-empty">
        <h3>No posted activity in this period</h3>
        <p>Try widening the dates. Only posted journals are included in financial statements.</p>
      </div>
    );
  }

  return (
    <>
      <div className="statement-table-wrap">
        <table className="statement-table">
          <thead>
            <tr>
              <th>Description</th>
              <th className="num">{hasPrior ? `${formatDate(from, { year: false })} – ${formatDate(to, { year: false })}` : "Current period"}</th>
              {hasPrior && <th className="num">FY 2025</th>}
            </tr>
          </thead>
          <tbody>
            <tr className="statement-section-head">
              <td colSpan={hasPrior ? 3 : 2}>Revenue</td>
            </tr>
            {summary.revenueRows.map((row) => (
              <ReportRow
                key={row.account.code}
                label={row.account.name}
                code={row.account.code}
                current={row.current}
                prior={row.prior}
                hasPrior={hasPrior}
                indent
              />
            ))}
            <ReportRow
              label="Total patient service revenue"
              current={summary.revenue}
              prior={summary.prior?.revenue}
              hasPrior={hasPrior}
              emphasis="total"
            />
            <tr className="statement-section-head">
              <td colSpan={hasPrior ? 3 : 2}>Cost of sales</td>
            </tr>
            {summary.cogsRows.map((row) => (
              <ReportRow
                key={row.account.code}
                label={row.account.name}
                code={row.account.code}
                current={row.current}
                prior={row.prior}
                hasPrior={hasPrior}
                indent
              />
            ))}
            <ReportRow
              label="Total cost of sales"
              current={summary.cogs}
              prior={summary.prior?.cogs}
              hasPrior={hasPrior}
              emphasis="total"
            />
            <ReportRow
              label="Gross profit"
              current={summary.grossProfit}
              prior={summary.prior?.grossProfit}
              hasPrior={hasPrior}
              emphasis="grand"
            />
            <tr className="statement-section-head">
              <td colSpan={hasPrior ? 3 : 2}>Operating expenses</td>
            </tr>
            {showDetail
              ? operatingGroups.map((group) => (
                  <FragmentGroup key={group.name}>
                    <ReportRow
                      label={group.name}
                      current={group.current}
                      prior={group.prior}
                      hasPrior={hasPrior}
                      isGroup
                    />
                    {group.rows.map((row) => (
                      <ReportRow
                        key={row.account.code}
                        label={row.account.name}
                        code={row.account.code}
                        current={row.current}
                        prior={row.prior}
                        hasPrior={hasPrior}
                        indent
                      />
                    ))}
                  </FragmentGroup>
                ))
              : operatingGroups.map((group) => (
                  <ReportRow
                    key={group.name}
                    label={group.name}
                    current={group.current}
                    prior={group.prior}
                    hasPrior={hasPrior}
                />
                ))}
            <ReportRow
              label="Total operating expenses"
              current={summary.opex}
              prior={summary.prior?.opex}
              hasPrior={hasPrior}
              emphasis="total"
            />
            <ReportRow
              label="Operating profit"
              current={summary.operatingProfit}
              prior={summary.prior?.operatingProfit}
              hasPrior={hasPrior}
              emphasis="grand"
            />
            <tr className="statement-section-head">
              <td colSpan={hasPrior ? 3 : 2}>Other income</td>
            </tr>
            {summary.otherIncomeRows.map((row) => (
              <ReportRow
                key={row.account.code}
                label={row.account.name}
                code={row.account.code}
                current={row.current}
                prior={row.prior}
                hasPrior={hasPrior}
                indent
              />
            ))}
            <ReportRow
              label="Total other income"
              current={summary.otherIncome}
              prior={summary.prior?.otherIncome}
              hasPrior={hasPrior}
              emphasis="total"
            />
            <tr className="statement-section-head">
              <td colSpan={hasPrior ? 3 : 2}>Finance costs</td>
            </tr>
            {showDetail ? (
              summary.financeRows.map((row) => (
                <ReportRow
                  key={row.account.code}
                  label={row.account.name}
                  code={row.account.code}
                  current={row.current}
                  prior={row.prior}
                  hasPrior={hasPrior}
                  indent
                />
              ))
            ) : (
              <ReportRow
                label="Finance costs"
                current={summary.finance}
                prior={summary.prior?.finance}
                hasPrior={hasPrior}
              />
            )}
            <ReportRow
              label="Total finance costs"
              current={summary.finance}
              prior={summary.prior?.finance}
              hasPrior={hasPrior}
              emphasis="total"
            />
            <ReportRow
              label="Surplus before tax"
              current={summary.surplus}
              prior={summary.prior?.surplus}
              hasPrior={hasPrior}
              emphasis="grand"
            />
          </tbody>
        </table>
      </div>
      <div className="statement-notes">
        <p>
          <strong>Basis of preparation.</strong> Patient revenue is recognised from posted receipts by revenue head.
          Supplier bills accrue when entered; payments settle Accounts Payable. Depreciation and payroll are posted
          monthly through journals.
        </p>
        <p>
          Surplus before tax is shown before company income tax. FY 2025 comparatives are the seeded prior-year figures.
          {!hasPrior && " Comparatives are shown for the year-to-date period only."}
        </p>
      </div>
    </>
  );
}

function FragmentGroup({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function PLReportWrapper({ from, to, showDetail }: { from: string; to: string; showDetail: boolean }) {
  return (
    <>
      <StatementHeader
        title="Statement of profit or loss"
        kicker="Financial performance"
        period={periodSentence(from, to)}
      />
      <PLReport from={from} to={to} showDetail={showDetail} />
    </>
  );
}

function BalanceSheetReport({ asOf }: { asOf: string }) {
  const { state } = useApp();
  const bs = useMemo(() => getBalanceSheet(state, asOf), [state, asOf]);
  return (
    <>
      <StatementHeader
        title="Statement of financial position"
        kicker="Financial position"
        period={`As at ${formatDate(asOf, { month: "long" })}`}
        asAt
      />
      <div className="statement-table-wrap">
        <table className="statement-table">
          <thead>
            <tr>
              <th>Description</th>
              <th className="num">As at {formatDate(asOf)}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="statement-section-head">
              <td colSpan={2}>Assets</td>
            </tr>
            <tr className="statement-row statement-row--group">
              <td>Current assets</td>
              <td />
            </tr>
            {bs.currentAssets.map((row) => (
              <ReportRow key={row.code} label={row.label} code={row.code} current={row.amount} hasPrior={false} indent />
            ))}
            <ReportRow label="Total current assets" current={bs.totalCurrentAssets} hasPrior={false} emphasis="total" />
            <tr className="statement-row statement-row--group">
              <td>Non-current assets</td>
              <td />
            </tr>
            {bs.nonCurrentAssets.map((row) => (
              <ReportRow key={row.code} label={row.label} code={row.code} current={row.amount} hasPrior={false} indent />
            ))}
            <ReportRow label="Total non-current assets" current={bs.totalNonCurrentAssets} hasPrior={false} emphasis="total" />
            <ReportRow label="Total assets" current={bs.totalAssets} hasPrior={false} emphasis="grand" />
            <tr className="statement-section-head">
              <td colSpan={2}>Liabilities</td>
            </tr>
            <tr className="statement-row statement-row--group">
              <td>Current liabilities</td>
              <td />
            </tr>
            {bs.currentLiabilities.map((row) => (
              <ReportRow key={row.code} label={row.label} code={row.code} current={row.amount} hasPrior={false} indent />
            ))}
            <ReportRow label="Total current liabilities" current={bs.totalCurrentLiabilities} hasPrior={false} emphasis="total" />
            <tr className="statement-row statement-row--group">
              <td>Non-current liabilities</td>
              <td />
            </tr>
            {bs.nonCurrentLiabilities.map((row) => (
              <ReportRow key={row.code} label={row.label} code={row.code} current={row.amount} hasPrior={false} indent />
            ))}
            <ReportRow label="Total non-current liabilities" current={bs.totalNonCurrentLiabilities} hasPrior={false} emphasis="total" />
            <ReportRow label="Total liabilities" current={bs.totalLiabilities} hasPrior={false} emphasis="grand" />
            <tr className="statement-section-head">
              <td colSpan={2}>Equity</td>
            </tr>
            {bs.equity.map((row) => (
              <ReportRow key={row.code} label={row.label} code={row.code} current={row.amount} hasPrior={false} indent />
            ))}
            <ReportRow label="Surplus for the period" current={bs.currentSurplus} hasPrior={false} indent />
            <ReportRow label="Total equity" current={bs.totalEquity} hasPrior={false} emphasis="total" />
            <ReportRow
              label="Total liabilities and equity"
              current={bs.totalLiabilitiesAndEquity}
              hasPrior={false}
              emphasis="grand"
            />
          </tbody>
        </table>
      </div>
      <div className={`statement-check ${bs.balanced ? "is-balanced" : "is-unbalanced"}`}>
        <span>{bs.balanced ? "Balanced" : "Out of balance"}</span>
        <p>
          {bs.balanced
            ? "Total assets agree with total liabilities and equity."
            : `Assets differ from liabilities plus equity by ${nairaAccounting(bs.difference)}.`}
        </p>
        <strong>{nairaShort(bs.totalAssets)} = {nairaShort(bs.totalLiabilitiesAndEquity)}</strong>
      </div>
      <div className="statement-notes">
        <p>
          <strong>Basis of preparation.</strong> Assets, liabilities and equity include posted journals up to the reporting
          date. The surplus for the period is included in equity and has not been closed to retained earnings.
        </p>
      </div>
    </>
  );
}

function TrialBalanceReport({ asOf, showZero }: { asOf: string; showZero: boolean }) {
  const { state } = useApp();
  const tb = useMemo(() => getTrialBalance(state, asOf), [state, asOf]);
  const rows = showZero ? tb.rows : tb.rows.filter((row) => Math.abs(row.balance) >= 0.005);
  return (
    <>
      <StatementHeader title="Trial balance" kicker="General ledger extraction" period={`As at ${formatDate(asOf, { month: "long" })}`} asAt />
      <div className="statement-table-wrap">
        <table className="statement-table trial-balance-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Account</th>
              <th>Type</th>
              <th className="num">Debit (₦)</th>
              <th className="num">Credit (₦)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.account.code} className="statement-row">
                <td className="statement-code">{row.account.code}</td>
                <td>
                  <span className="statement-row__label">{row.account.name}</span>
                </td>
                <td className="statement-type">{row.account.type}</td>
                <td className="num">{row.debit > 0 ? nairaAccounting(row.debit) : "—"}</td>
                <td className="num">{row.credit > 0 ? nairaAccounting(row.credit) : "—"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>
                Total <span className="trial-balance-count">{rows.length} accounts shown</span>
              </td>
              <td className="num">{nairaAccounting(tb.totalDebit)}</td>
              <td className="num">{nairaAccounting(tb.totalCredit)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className={`statement-check ${tb.balanced ? "is-balanced" : "is-unbalanced"}`}>
        <span>{tb.balanced ? "Debits equal credits" : "Trial balance is out"}</span>
        <p>
          {tb.balanced
            ? "Every posted journal is balanced, so the trial balance agrees."
            : "There is a difference between total debits and total credits."}
        </p>
        <strong>{nairaShort(tb.totalDebit)}</strong>
      </div>
      <div className="statement-notes">
        <p>
          <strong>Basis of preparation.</strong> Balances include all posted and reversed journals up to the reporting
          date. Draft journals are excluded. Debit and credit columns show each account’s net balance on its natural side.
        </p>
      </div>
    </>
  );
}

function GeneralLedgerReport({ accountCode, from, to }: { accountCode: string; from: string; to: string }) {
  const { state } = useApp();
  const ledger = useMemo(() => getAccountLedger(state, accountCode, from, to), [state, accountCode, from, to]);
  const account = ledger.account;
  if (!account) {
    return (
      <div className="report-empty">
        <h3>Choose an account</h3>
        <p>Select any account to see its opening balance, posted movements and closing balance.</p>
      </div>
    );
  }
  const hasRows = ledger.rows.length > 0;
  return (
    <>
      <StatementHeader
        title="General ledger"
        kicker="Account ledger"
        period={`${account.code} · ${account.name} · ${periodSentence(from, to).replace("For the period ", "")}`}
      />
      <div className="statement-table-wrap">
        <table className="statement-table general-ledger-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Journal</th>
              <th>Description</th>
              <th className="num">Debit (₦)</th>
              <th className="num">Credit (₦)</th>
              <th className="num">Balance (₦)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="statement-row general-ledger-opening">
              <td>{formatDate(from)}</td>
              <td>—</td>
              <td>Opening balance</td>
              <td className="num">—</td>
              <td className="num">—</td>
              <td className="num">{nairaAccounting(ledger.opening)}</td>
            </tr>
            {ledger.rows.map(({ journal, line, running }) => (
              <tr key={`${journal.id}-${line.id}`} className="statement-row">
                <td className="cell-nowrap">{formatDate(journal.date)}</td>
                <td className="statement-code">{journal.number}</td>
                <td>
                  <span className="statement-row__label">
                    {line.description || journal.memo}
                    <small>{journal.memo}</small>
                  </span>
                </td>
                <td className="num">{line.debit > 0 ? nairaAccounting(line.debit) : "—"}</td>
                <td className="num">{line.credit > 0 ? nairaAccounting(line.credit) : "—"}</td>
                <td className="num">{nairaAccounting(running)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>
                Closing balance <span className="trial-balance-count">{periodSentence(from, to)}</span>
              </td>
              <td className="num">{nairaAccounting(ledger.rows.reduce((sum, row) => sum + row.line.debit, 0))}</td>
              <td className="num">{nairaAccounting(ledger.rows.reduce((sum, row) => sum + row.line.credit, 0))}</td>
              <td className="num">{nairaAccounting(ledger.closing)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {!hasRows && (
        <p className="ledger-empty-note">No posted movements in this period. The opening and closing balances agree.</p>
      )}
      <div className="statement-notes">
        <p>
          <strong>Ledger notes.</strong> The balance column follows the account’s natural side ({["Other Current Liability", "Long-Term Liability", "Equity", "Income", "Other Income", "Contra Asset"].includes(account.type) ? "credit" : "debit"}).
          Reversed journals and their reversals both remain visible and net to zero.
        </p>
      </div>
    </>
  );
}

export function ReportsPage() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const report = parseType(params.get("type"));
  const [from, setFrom] = useState(state.settings.periodStart);
  const [to, setTo] = useState(state.settings.periodEnd);
  const [showDetail, setShowDetail] = useState(false);
  const [showZero, setShowZero] = useState(false);
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const defaultGlAccount = state.accounts.find((account) => account.type === "Income")?.code ?? "1102";
  const glAccountCode = params.get("account") ?? defaultGlAccount;
  const glAccount = accounts.get(glAccountCode);
  const invalidRange = from > to;
  const pl = useMemo(() => getPLSummary(state, from, to), [state, from, to]);
  const bs = useMemo(() => getBalanceSheet(state, to), [state, to]);
  const tb = useMemo(() => getTrialBalance(state, to), [state, to]);
  const ledger = useMemo(() => getAccountLedger(state, glAccountCode, from, to), [state, glAccountCode, from, to]);
  const reportMeta = REPORT_TABS.find((item) => item.key === report) ?? REPORT_TABS[0]!;
  const hasPrior = report === "pl" && !invalidRange && pl.prior !== null;

  const setReport = (next: ReportType) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set("type", next);
    if (next === "gl" && !nextParams.get("account")) nextParams.set("account", defaultGlAccount);
    if (next !== "gl") nextParams.delete("account");
    setParams(nextParams, { replace: true });
  };
  const setGlAccount = (code: string) => {
    const next = new URLSearchParams(params);
    next.set("type", "gl");
    next.set("account", code);
    setParams(next, { replace: true });
  };

  const resetDates = () => {
    setFrom(state.settings.periodStart);
    setTo(state.settings.periodEnd);
  };

  const exportReport = () => {
    if (invalidRange) {
      toast.error("Fix the date range before exporting.");
      return;
    }
    if (report === "pl") {
      downloadCsv(
        `sahad-profit-or-loss-${from}-to-${to}`,
        ["Section", "Code", "Line", "Current period (NGN)", "FY 2025 (NGN)"],
        pLExportRows(pl).map((row) => [...row]),
      );
    } else if (report === "bs") {
      const rows: Array<Array<string | number>> = [];
      const add = (section: string, label: string, code: string, amount: number) => rows.push([section, code, label, amount]);
      for (const row of bs.currentAssets) add("Current assets", row.label, row.code ?? "", row.amount);
      add("Subtotal", "Total current assets", "", bs.totalCurrentAssets);
      for (const row of bs.nonCurrentAssets) add("Non-current assets", row.label, row.code ?? "", row.amount);
      add("Subtotal", "Total non-current assets", "", bs.totalNonCurrentAssets);
      add("Total", "Total assets", "", bs.totalAssets);
      for (const row of bs.currentLiabilities) add("Current liabilities", row.label, row.code ?? "", row.amount);
      add("Subtotal", "Total current liabilities", "", bs.totalCurrentLiabilities);
      for (const row of bs.nonCurrentLiabilities) add("Non-current liabilities", row.label, row.code ?? "", row.amount);
      add("Subtotal", "Total non-current liabilities", "", bs.totalNonCurrentLiabilities);
      for (const row of bs.equity) add("Equity", row.label, row.code ?? "", row.amount);
      add("Equity", "Surplus for the period", "", bs.currentSurplus);
      add("Subtotal", "Total equity", "", bs.totalEquity);
      add("Total", "Total liabilities and equity", "", bs.totalLiabilitiesAndEquity);
      downloadCsv(`sahad-balance-sheet-${to}`, ["Section", "Code", "Line", "Amount (NGN)"], rows);
    } else if (report === "tb") {
      downloadCsv(
        `sahad-trial-balance-${to}`,
        ["Code", "Account", "Type", "Debit (NGN)", "Credit (NGN)"],
        tb.rows.map((row) => [row.account.code, row.account.name, row.account.type, row.debit, row.credit]),
      );
    } else {
      if (!glAccount) {
        toast.error("Choose an account to export.");
        return;
      }
      downloadCsv(
        `sahad-general-ledger-${glAccount.code}-${from}-to-${to}`,
        ["Date", "Journal", "Description", "Debit (NGN)", "Credit (NGN)", "Balance (NGN)"],
        [
          [from, "—", "Opening balance", "", "", ledger.opening],
          ...ledger.rows.map(({ journal, line, running }) => [
            journal.date,
            journal.number,
            line.description || journal.memo,
            line.debit,
            line.credit,
            running,
          ]),
          [to, "—", "Closing balance", "", "", ledger.closing],
        ],
      );
    }
    toast.success(`${reportMeta.label} exported`);
  };

  return (
    <div className="reports-page">
      <PageHeader
        eyebrow="Accounting · Reports"
        title={
          <>
            Financial statements<span className="title-dot">.</span>
          </>
        }
        subtitle="Unaudited management accounts built from posted journals — the detail behind every number stays one click away."
      />

      <div className="report-tabs no-print" role="tablist" aria-label="Choose a report">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={report === tab.key}
              className={cls("report-tab", report === tab.key && "is-active")}
              onClick={() => setReport(tab.key)}
            >
              <span className="report-tab__icon">
                <Icon size={18} />
              </span>
              <span>
                <strong>{tab.label}</strong>
                <small>{tab.hint}</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="report-summary-grid no-print">
        {report === "pl" && (
          <>
            <div className="report-summary-card">
              <span>Patient collections</span>
              <strong>{nairaShort(pl.revenue)}</strong>
              <small>{hasPrior ? `${percent(pl.prior ? ((pl.revenue - pl.prior.revenue) / Math.max(1, pl.prior.revenue)) * 100 : 0, { decimals: 1, sign: true })} vs FY 2025` : "Current period"}</small>
            </div>
            <div className="report-summary-card">
              <span>Gross margin</span>
              <strong>{percent(pl.grossMargin, { decimals: 1 })}</strong>
              <small>Gross profit {nairaShort(pl.grossProfit)}</small>
            </div>
            <div className="report-summary-card">
              <span>Operating profit</span>
              <strong>{nairaShort(pl.operatingProfit)}</strong>
              <small>After operating expenses</small>
            </div>
            <div className="report-summary-card report-summary-card--accent">
              <span>Surplus before tax</span>
              <strong>{nairaShort(pl.surplus)}</strong>
              <small>{percent(pl.revenue + pl.otherIncome > 0 ? (pl.surplus / (pl.revenue + pl.otherIncome)) * 100 : 0, { decimals: 1 })} net margin</small>
            </div>
          </>
        )}
        {report === "bs" && (
          <>
            <div className="report-summary-card">
              <span>Total assets</span>
              <strong>{nairaShort(bs.totalAssets)}</strong>
              <small>{bs.currentAssets.length + bs.nonCurrentAssets.length} balance sheet lines</small>
            </div>
            <div className="report-summary-card">
              <span>Total liabilities</span>
              <strong>{nairaShort(bs.totalLiabilities)}</strong>
              <small>{percent(bs.totalAssets > 0 ? (bs.totalLiabilities / bs.totalAssets) * 100 : 0, { decimals: 1 })} of total assets</small>
            </div>
            <div className="report-summary-card">
              <span>Total equity</span>
              <strong>{nairaShort(bs.totalEquity)}</strong>
              <small>Including surplus for the period</small>
            </div>
            <div className={cls("report-summary-card", bs.balanced ? "report-summary-card--accent" : "report-summary-card--warning")}>
              <span>Accounting equation</span>
              <strong>{bs.balanced ? "Balanced" : "Out of balance"}</strong>
              <small>{bs.balanced ? "Assets = liabilities + equity" : `Out by ${nairaShort(Math.abs(bs.difference))}`}</small>
            </div>
          </>
        )}
        {report === "tb" && (
          <>
            <div className="report-summary-card">
              <span>Total debits</span>
              <strong>{nairaShort(tb.totalDebit)}</strong>
              <small>Net debit balances at {formatDate(to)}</small>
            </div>
            <div className="report-summary-card">
              <span>Total credits</span>
              <strong>{nairaShort(tb.totalCredit)}</strong>
              <small>Net credit balances at {formatDate(to)}</small>
            </div>
            <div className="report-summary-card">
              <span>Accounts in the trial balance</span>
              <strong>{tb.rows.filter((row) => Math.abs(row.balance) >= 0.005).length}</strong>
              <small>Of {tb.rows.length} accounts on the chart</small>
            </div>
            <div className={cls("report-summary-card", tb.balanced ? "report-summary-card--accent" : "report-summary-card--warning")}>
              <span>Trial balance check</span>
              <strong>{tb.balanced ? "In balance" : "Out of balance"}</strong>
              <small>Debits equal credits</small>
            </div>
          </>
        )}
        {report === "gl" && (
          <>
            <div className="report-summary-card">
              <span>Account</span>
              <strong className="report-summary-card__text">{glAccount ? `${glAccount.code} · ${glAccount.name}` : "Choose an account"}</strong>
              <small>{glAccount?.type ?? "Select below"}</small>
            </div>
            <div className="report-summary-card">
              <span>Opening balance</span>
              <strong>{nairaShort(ledger.opening)}</strong>
              <small>At {formatDate(from)}</small>
            </div>
            <div className="report-summary-card">
              <span>Movement in period</span>
              <strong>{nairaShort(ledger.closing - ledger.opening, { signed: true })}</strong>
              <small>{ledger.rows.length} posted lines</small>
            </div>
            <div className="report-summary-card report-summary-card--accent">
              <span>Closing balance</span>
              <strong>{nairaShort(ledger.closing)}</strong>
              <small>At {formatDate(to)}</small>
            </div>
          </>
        )}
      </div>

      <div className="report-bounds no-print">
        <div className="report-controls">
          {report === "gl" && (
            <label className="report-control">
              <span>Account</span>
              <AccountSelect
                accounts={state.accounts}
                value={glAccountCode}
                onChange={setGlAccount}
                placeholder="Choose account"
                className="report-account-select"
              />
            </label>
          )}
          {report !== "bs" && report !== "tb" && (
            <label className="report-control">
              <span>From</span>
              <Input
                type="date"
                value={from}
                min={state.settings.periodStart}
                max={state.settings.periodEnd}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
          )}
          <label className="report-control">
            <span>{report === "bs" || report === "tb" ? "As at" : "To"}</span>
            <Input
              type="date"
              value={to}
              min={state.settings.periodStart}
              max={state.settings.periodEnd}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
          {(report === "pl" || report === "tb") && (
            <label className="report-toggle">
              <input
                type="checkbox"
                checked={report === "pl" ? showDetail : showZero}
                onChange={(event) => (report === "pl" ? setShowDetail(event.target.checked) : setShowZero(event.target.checked))}
              />
              <span>{report === "pl" ? "Show account lines" : "Show zero-balance accounts"}</span>
            </label>
          )}
          {(from !== state.settings.periodStart || to !== state.settings.periodEnd) && (
            <button type="button" className="text-link text-link--button" onClick={resetDates}>
              Reset to year-to-date
            </button>
          )}
        </div>
        <div className="report-controls__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={exportReport}>
            <Download size={16} /> Export CSV
          </button>
          <button type="button" className="btn btn--primary btn--md" onClick={() => window.print()}>
            <Printer size={16} /> Print / Save PDF
          </button>
        </div>
      </div>
      {invalidRange && (
        <div className="form-alert no-print" role="alert">
          The start date comes after the end date. Choose a valid period to see the statement.
        </div>
      )}

      {!invalidRange && (
        <div className="report-canvas">
          <article className="report-document">
            {report === "pl" && <PLReportWrapper from={from} to={to} showDetail={showDetail} />}
            {report === "bs" && <BalanceSheetReport asOf={to} />}
            {report === "tb" && <TrialBalanceReport asOf={to} showZero={showZero} />}
            {report === "gl" && <GeneralLedgerReport accountCode={glAccountCode} from={from} to={to} />}
            <footer className="statement-footer">
              <span>
                Prepared by {state.settings.preparedBy} · {state.settings.companyName}
              </span>
              <span>Unaudited management accounts · Generated from posted ledger transactions</span>
            </footer>
          </article>
        </div>
      )}
      <p className="page-footnote no-print">
        <BarChart3 size={13} /> Reports are generated in your browser from the posted journals. Drafts never appear.
        Use Print / Save PDF to share a letterhead-ready copy.
      </p>
    </div>
  );
}
