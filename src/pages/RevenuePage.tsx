import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CircleDollarSign,
  Download,
  Landmark,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "../context/AppContext";
import {
  accountMap,
  getRevenueSummary,
  isBankCode,
  isIncomeType,
  isReceiptJournal,
  journalAmount,
  journalLines,
  type RevenueHeadRow,
} from "../lib/accounting";
import {
  cls,
  compactMillions,
  downloadCsv,
  formatDate,
  naira,
  nairaShort,
  percent,
} from "../lib/format";
import {
  Badge,
  Card,
  Drawer,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
} from "../components/ui";

const REVENUE_COLORS = [
  "#0d7c59",
  "#1d9870",
  "#173f5f",
  "#5798ba",
  "#d2a64b",
  "#7cae9c",
  "#8d79bb",
  "#c7796e",
];

function MicroBars({ values, color = "#0d7c59" }: { values: number[]; color?: string }) {
  const max = Math.max(...values, 1);
  return (
    <span className="micro-bars" aria-hidden="true">
      {values.map((value, index) => (
        <i
          key={index}
          style={{
            height: `${Math.max(4, (value / max) * 24)}px`,
            background: index === values.length - 1 ? color : "rgba(13,124,89,.24)",
          }}
        />
      ))}
    </span>
  );
}

interface RevenueTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number | string; payload?: { longLabel?: string } }>;
  label?: string | number;
}

function RevenueTooltip({ active, payload, label }: RevenueTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip chart-tooltip--single">
      <p>{payload[0]?.payload?.longLabel ?? label}</p>
      <div>
        <span>
          <i style={{ background: "#0d7c59" }} /> Patient collections
        </span>
        <strong>{naira(Number(payload[0]?.value ?? 0))}</strong>
      </div>
    </div>
  );
}

function headExport(summary: ReturnType<typeof getRevenueSummary>): void {
  downloadCsv(
    "sahad-revenue-by-head-november-2026",
    ["Code", "Revenue head", "Collected YTD (NGN)", "Share (%)", "FY 2025 (NGN)", "Growth (%)"],
    summary.heads.map((row) => [
      row.account.code,
      row.account.name,
      row.current,
      row.share.toFixed(2),
      row.prior,
      row.growth === null ? "" : row.growth.toFixed(2),
    ]),
  );
  toast.success("Revenue by head exported");
}

function HeadDrawer({
  head,
  onClose,
}: {
  head: RevenueHeadRow | null;
  onClose: () => void;
}) {
  const { state } = useApp();
  const navigate = useNavigate();
  const entries = useMemo(() => {
    if (!head) return [];
    return journalLines(state.journals, {
      accountCode: head.account.code,
      from: state.settings.periodStart,
      to: state.settings.periodEnd,
    })
      .filter(({ line }) => line.credit > line.debit)
      .sort((a, b) => b.journal.date.localeCompare(a.journal.date))
      .slice(0, 7);
  }, [head, state.journals, state.settings.periodStart, state.settings.periodEnd]);

  return (
    <Drawer
      open={Boolean(head)}
      onClose={onClose}
      title={head?.account.name ?? "Revenue head"}
      subtitle={head ? `${head.account.code} · Patient service revenue` : undefined}
      footer={
        head ? (
          <div className="drawer__footer-actions drawer__footer-actions--two">
            <Link to={`/reports?type=gl&account=${head.account.code}`} className="btn btn--outline btn--md">
              General ledger
            </Link>
            <Link to="/journals/new?template=receipt" className="btn btn--primary btn--md">
              <Plus size={15} /> Record receipt
            </Link>
          </div>
        ) : undefined
      }
    >
      {head && (
        <>
          <div className="head-drawer__hero">
            <span>Collected YTD</span>
            <strong>{naira(head.current)}</strong>
            <div>
              <span className={cls("change-chip", (head.growth ?? 0) >= 0 ? "is-up" : "is-down")}>
                {(head.growth ?? 0) >= 0 ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}
                {head.growth === null ? "No prior year" : percent(Math.abs(head.growth), { decimals: 1 })}
              </span>
              <small>vs {nairaShort(head.prior)} in FY 2025</small>
            </div>
          </div>
          <div className="head-drawer__stats">
            <div>
              <span>Share of collections</span>
              <strong>{percent(head.share, { decimals: 1 })}</strong>
            </div>
            <div>
              <span>Average per month</span>
              <strong>{nairaShort(head.current / Math.max(1, head.monthly.length))}</strong>
            </div>
          </div>
          <div className="drawer-section-heading">
            <h3>Month by month</h3>
            <span>FY 2026</span>
          </div>
          <div className="head-month-list">
            {head.monthly.map((value, index) => {
              const max = Math.max(...head.monthly, 1);
              return (
                <div key={index} className="head-month-row">
                  <span>{summaryMonth(index)}</span>
                  <div className="progress-track progress-track--thin">
                    <span style={{ width: `${(value / max) * 100}%` }} />
                  </div>
                  <strong>{nairaShort(value)}</strong>
                </div>
              );
            })}
          </div>
          <div className="drawer-section-heading">
            <h3>Recent receipts</h3>
            <span>{entries.length} shown</span>
          </div>
          <div className="account-movements">
            {entries.map(({ journal, line }) => (
              <button
                key={`${journal.id}-${line.id}`}
                type="button"
                className="account-movement"
                onClick={() => navigate(`/journals/${journal.id}`)}
              >
                <span className="account-movement__date">{formatDate(journal.date, { year: false })}</span>
                <span className="account-movement__copy">
                  <strong>{journal.memo}</strong>
                  <small>{journal.number}</small>
                </span>
                <span className="account-movement__amount is-credit">{naira(line.credit)}</span>
                <ArrowRight size={14} />
              </button>
            ))}
          </div>
        </>
      )}
    </Drawer>
  );
}

function summaryMonth(index: number): string {
  return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"][index] ?? "";
}

export function RevenuePage() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const summary = useMemo(() => getRevenueSummary(state), [state]);
  const sortedHeads = useMemo(() => [...summary.heads].sort((a, b) => b.current - a.current), [summary.heads]);
  const selectedCode = params.get("head");
  const selected = selectedCode ? summary.heads.find((head) => head.account.code === selectedCode) ?? null : null;
  const topHead = sortedHeads[0];
  const largestShare = topHead?.share ?? 0;
  const avgMonth = summary.total / Math.max(1, summary.months.length);
  const otherGrowth = summary.otherIncomePrior > 0
    ? ((summary.otherIncome - summary.otherIncomePrior) / summary.otherIncomePrior) * 100
    : null;

  const openHead = (head: RevenueHeadRow) => {
    const next = new URLSearchParams(params);
    next.set("head", head.account.code);
    setParams(next, { replace: true });
  };
  const closeHead = () => {
    const next = new URLSearchParams(params);
    next.delete("head");
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        eyebrow="Sales & get paid · Revenue"
        title={
          <>
            Revenue by head<span className="title-dot">.</span>
          </>
        }
        subtitle="Patient collections recorded in the ledger, attributed to the eight heads that matter to Sahad."
        actions={
          <>
            <button type="button" className="btn btn--outline btn--md" onClick={() => headExport(summary)}>
              <Download size={16} /> Export
            </button>
            <Link to="/journals/new?template=receipt" className="btn btn--primary btn--md">
              <Plus size={16} /> Record receipt
            </Link>
          </>
        }
      />

      <div className="metric-tiles">
        <div className="metric-tile metric-tile--primary">
          <div className="metric-tile__head">
            <span className="metric-tile__icon">
              <CircleDollarSign size={18} />
            </span>
            <span>Patient collections · YTD</span>
          </div>
          <strong title={naira(summary.total)}>{nairaShort(summary.total)}</strong>
          <small>
            <span className="delta delta--up">
              <ArrowUpRight size={13} /> {percent(Math.abs(summary.growth ?? 0), { decimals: 1 })}
            </span>{" "}
            vs {nairaShort(summary.prior)} FY 2025
          </small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <TrendingUp size={17} />
            </span>
            <span>Average per month</span>
          </div>
          <strong>{nairaShort(avgMonth)}</strong>
          <small>Across the {summary.months.length} months to November</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Receipt size={17} />
            </span>
            <span>Largest revenue head</span>
          </div>
          <strong className="metric-tile__name">{topHead?.account.name ?? "—"}</strong>
          <small>
            {nairaShort(topHead?.current ?? 0)} · {percent(largestShare, { decimals: 1 })} of collections
          </small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Landmark size={17} />
            </span>
            <span>Other income</span>
          </div>
          <strong>{nairaShort(summary.otherIncome)}</strong>
          <small>
            {otherGrowth === null ? "Rentals, grants & other" : `${percent(Math.abs(otherGrowth), { decimals: 1 })} vs FY 2025 · rentals & grants`}
          </small>
        </div>
      </div>

      <div className="revenue-chart-grid">
        <Card className="chart-card revenue-trend-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Monthly rhythm</p>
              <h2>Patient collections</h2>
            </div>
            <Badge tone="green">11 months</Badge>
          </div>
          <div className="revenue-trend-card__headline">
            <strong>{nairaShort(summary.monthlyTotals[summary.monthlyTotals.length - 1] ?? 0)}</strong>
            <span>collected in November</span>
            <span className="delta delta--up">
              <ArrowUpRight size={13} />
              {percent(
                summary.monthlyTotals.length > 1
                  ? Math.abs(
                      (((summary.monthlyTotals[summary.monthlyTotals.length - 1] ?? 0) -
                        (summary.monthlyTotals[summary.monthlyTotals.length - 2] ?? 0)) /
                        Math.max(1, summary.monthlyTotals[summary.monthlyTotals.length - 2] ?? 0)) *
                        100,
                    )
                  : 0,
                { decimals: 1 },
              )}{" "}
              vs October
            </span>
          </div>
          <div className="revenue-trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={summary.months.map((month, index) => ({
                  label: month.label,
                  longLabel: month.longLabel,
                  value: summary.monthlyTotals[index] ?? 0,
                }))}
                margin={{ top: 12, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="collectionFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d7c59" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#0d7c59" stopOpacity={0.015} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e9eee9" strokeDasharray="2 5" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64736c", fontSize: 11.5, fontWeight: 600 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#7b8982", fontSize: 11 }}
                  tickFormatter={(value: number) => `₦${compactMillions(value)}`}
                  width={58}
                />
                <Tooltip content={<RevenueTooltip />} cursor={{ stroke: "#b9d5c8", strokeWidth: 1 }} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#0d7c59"
                  strokeWidth={2.6}
                  fill="url(#collectionFill)"
                  dot={{ r: 2.8, fill: "#0d7c59", stroke: "#fff", strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: "#0d7c59", stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="revenue-split-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Share of wallet</p>
              <h2>How collections split</h2>
            </div>
          </div>
          <div className="revenue-split-list">
            {sortedHeads.map((head, index) => (
              <button key={head.account.code} type="button" className="revenue-split-row" onClick={() => openHead(head)}>
                <span className="revenue-split-row__dot" style={{ background: REVENUE_COLORS[summary.heads.indexOf(head) % REVENUE_COLORS.length] }} />
                <span className="revenue-split-row__name" title={head.account.name}>
                  {head.account.name}
                </span>
                <strong>{percent(head.share, { decimals: 1 })}</strong>
                <div className="progress-track progress-track--thin revenue-split-row__bar">
                  <span
                    style={{
                      width: `${Math.min(100, head.share)}%`,
                      background: REVENUE_COLORS[summary.heads.indexOf(head) % REVENUE_COLORS.length],
                    }}
                  />
                </div>
                <ArrowRight size={13} />
                <span className="sr-only">Rank {index + 1}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Card padded={false} className="revenue-table-card">
        <div className="table-card-heading">
          <div>
            <p className="eyebrow">All eight heads</p>
            <h2>Collections detail</h2>
          </div>
          <span>Click a head to see its monthly trend and receipts</span>
        </div>
        <div className="table-wrap table-wrap--clean">
          <table className="data-table revenue-detail-table">
            <thead>
              <tr>
                <th>Revenue head</th>
                <th className="num">Collected YTD</th>
                <th>Share</th>
                <th className="num">FY 2025</th>
                <th className="num">Growth</th>
                <th>Monthly trend</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sortedHeads.map((head) => (
                <tr key={head.account.code} className="row-link" onClick={() => openHead(head)} tabIndex={0} onKeyDown={(event) => event.key === "Enter" && openHead(head)}>
                  <td>
                    <div className="revenue-cell">
                      <span className="revenue-head-swatch" style={{ background: REVENUE_COLORS[summary.heads.indexOf(head) % REVENUE_COLORS.length] }} />
                      <span>
                        <strong>{head.account.name}</strong>
                        <small>{head.account.code} · {head.account.detailType}</small>
                      </span>
                    </div>
                  </td>
                  <td className="num">
                    <strong>{naira(head.current)}</strong>
                  </td>
                  <td>
                    <div className="share-cell">
                      <div className="progress-track progress-track--thin">
                        <span style={{ width: `${Math.min(100, head.share)}%` }} />
                      </div>
                      <span>{percent(head.share, { decimals: 1 })}</span>
                    </div>
                  </td>
                  <td className="num muted">{naira(head.prior)}</td>
                  <td className="num">
                    <span className={cls("change-chip", (head.growth ?? 0) >= 0 ? "is-up" : "is-down")}>
                      {(head.growth ?? 0) >= 0 ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}
                      {percent(Math.abs(head.growth ?? 0), { decimals: 1 })}
                    </span>
                  </td>
                  <td>
                    <MicroBars values={head.monthly} color={REVENUE_COLORS[summary.heads.indexOf(head) % REVENUE_COLORS.length]} />
                  </td>
                  <td>
                    <ArrowRight size={15} className="row-arrow" />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total patient collections</td>
                <td className="num">{naira(summary.total)}</td>
                <td>100.0%</td>
                <td className="num">{naira(summary.prior)}</td>
                <td className="num">
                  <span className="change-chip is-up">
                    <ArrowUpRight size={13} /> {percent(Math.abs(summary.growth ?? 0), { decimals: 1 })}
                  </span>
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
      <HeadDrawer head={selected} onClose={closeHead} />
    </>
  );
}

const RECEIPTS_PAGE_SIZE = 12;

export function ReceiptsPage() {
  const { state } = useApp();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [bank, setBank] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [query, category, bank]);

  const allReceipts = useMemo(
    () =>
      state.journals
        .filter(
          (journal) =>
            isReceiptJournal(journal, state.accounts) &&
            journal.date >= state.settings.periodStart &&
            journal.date <= state.settings.periodEnd,
        )
        .map((journal) => {
          const incomeLines = journal.lines
            .filter((line) => {
              const account = accounts.get(line.accountCode);
              return account !== undefined && isIncomeType(account.type);
            })
            .sort((a, b) => b.credit - a.credit);
          const patient = incomeLines.some((line) => accounts.get(line.accountCode)?.type === "Income");
          const bankLine = journal.lines.find((line) => isBankCode(line.accountCode));
          const contact = state.contacts.find((item) => item.id === journal.contactId);
          return {
            journal,
            incomeLines,
            category: patient ? "patient" : "other",
            bankCode: bankLine?.accountCode ?? "",
            contactName:
              contact?.name ??
              (patient ? "Self-pay patients" : "Other hospital income"),
          };
        })
        .sort((a, b) => b.journal.date.localeCompare(a.journal.date) || b.journal.number.localeCompare(a.journal.number)),
    [state.journals, state.accounts, state.contacts, state.settings.periodStart, state.settings.periodEnd, accounts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allReceipts.filter((receipt) => {
      if (category !== "all" && receipt.category !== category) return false;
      if (bank !== "all" && receipt.bankCode !== bank) return false;
      if (!q) return true;
      return `${receipt.journal.number} ${receipt.journal.reference} ${receipt.journal.memo} ${receipt.contactName} ${receipt.incomeLines
        .map((line) => accounts.get(line.accountCode)?.name ?? "")
        .join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [allReceipts, query, category, bank, accounts]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / RECEIPTS_PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * RECEIPTS_PAGE_SIZE, safePage * RECEIPTS_PAGE_SIZE);

  const totals = useMemo(
    () => ({
      all: allReceipts.reduce((sum, receipt) => sum + journalAmount(receipt.journal), 0),
      patient: allReceipts
        .filter((receipt) => receipt.category === "patient")
        .reduce((sum, receipt) => sum + journalAmount(receipt.journal), 0),
      other: allReceipts
        .filter((receipt) => receipt.category === "other")
        .reduce((sum, receipt) => sum + journalAmount(receipt.journal), 0),
    }),
    [allReceipts],
  );

  const exportReceipts = () => {
    if (filtered.length === 0) {
      toast.error("There is nothing to export in this view.");
      return;
    }
    downloadCsv(
      "sahad-receipts-november-2026",
      ["Date", "Journal", "Reference", "Payer", "Revenue head(s)", "Bank account", "Amount (NGN)", "Description"],
      filtered.map(({ journal, incomeLines, bankCode, contactName }) => [
        journal.date,
        journal.number,
        journal.reference,
        contactName,
        incomeLines.map((line) => accounts.get(line.accountCode)?.name ?? line.accountCode).join("; "),
        accounts.get(bankCode)?.name ?? bankCode,
        journalAmount(journal),
        journal.memo,
      ]),
    );
    toast.success(`Exported ${filtered.length} receipts`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Sales & get paid · Receipts"
        title={
          <>
            Receipts<span className="title-dot">.</span>
          </>
        }
        subtitle="Every collection recognised in the ledger — patient payments, HMO remittances, rentals and grants."
        actions={
          <>
            <button type="button" className="btn btn--outline btn--md" onClick={exportReceipts}>
              <Download size={16} /> Export
            </button>
            <Link to="/journals/new?template=receipt" className="btn btn--primary btn--md">
              <Plus size={16} /> Record receipt
            </Link>
          </>
        }
      />

      <div className="receipt-summary">
        <div>
          <span>Total receipts</span>
          <strong>{nairaShort(totals.all)}</strong>
          <small>{allReceipts.length} posted collections</small>
        </div>
        <div>
          <span>Patient collections</span>
          <strong>{nairaShort(totals.patient)}</strong>
          <small>Eight revenue heads</small>
        </div>
        <div>
          <span>Other income</span>
          <strong>{nairaShort(totals.other)}</strong>
          <small>Rentals, grants &amp; other</small>
        </div>
      </div>

      <Card padded={false} className="receipts-card">
        <div className="register-toolbar">
          <div className="register-toolbar__filters">
            <Select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter receipts by category">
              <option value="all">All receipts</option>
              <option value="patient">Patient collections</option>
              <option value="other">Other income</option>
            </Select>
            <Select value={bank} onChange={(event) => setBank(event.target.value)} aria-label="Filter receipts by bank account">
              <option value="all">All bank accounts</option>
              {state.accounts
                .filter((account) => isBankCode(account.code))
                .map((account) => (
                  <option key={account.code} value={account.code}>
                    {account.name}
                  </option>
                ))}
            </Select>
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search receipts…" />
        </div>
        {rows.length === 0 ? (
          <div className="blank-table">
            <h3>No receipts match this view</h3>
            <p>Try a different category, bank account or search.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setBank("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table receipts-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Receipt</th>
                    <th>Payer</th>
                    <th>Revenue head</th>
                    <th>Bank account</th>
                    <th className="num">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ journal, incomeLines, category: receiptCategory, bankCode, contactName }) => (
                    <tr
                      key={journal.id}
                      className="row-link"
                      onClick={() => navigate(`/journals/${journal.id}`)}
                      tabIndex={0}
                      onKeyDown={(event) => event.key === "Enter" && navigate(`/journals/${journal.id}`)}
                    >
                      <td className="cell-nowrap muted">{formatDate(journal.date)}</td>
                      <td className="cell-nowrap">
                        <div className="journal-no-cell">
                          <span className="journal-number">{journal.number}</span>
                          <small>{journal.reference}</small>
                        </div>
                      </td>
                      <td>
                        <div className="memo-cell">
                          <strong>{contactName}</strong>
                          <small title={journal.memo}>{journal.memo}</small>
                        </div>
                      </td>
                      <td>
                        <div className="receipt-heads">
                          {incomeLines.slice(0, 2).map((line) => (
                            <Badge key={line.id} tone={receiptCategory === "patient" ? "green" : "blue"}>
                              {accounts.get(line.accountCode)?.name ?? line.accountCode}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="cell-nowrap muted">{accounts.get(bankCode)?.name ?? "—"}</td>
                      <td className="num">
                        <strong>{naira(journalAmount(journal))}</strong>
                      </td>
                      <td>
                        <ArrowRight size={15} className="row-arrow" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-card-footer">
              <Pagination
                page={safePage}
                pageSize={RECEIPTS_PAGE_SIZE}
                total={filtered.length}
                onPageChange={setPage}
                label="receipts"
              />
            </div>
          </>
        )}
      </Card>
      <p className="page-footnote">
        A receipt is any posted journal that debits a bank account and recognises income. Reversed receipts and drafts do
        not appear here.
      </p>
    </>
  );
}
