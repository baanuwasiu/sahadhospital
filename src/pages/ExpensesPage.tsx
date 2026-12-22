import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  Plus,
  TrendingDown,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "../context/AppContext";
import {
  JOURNAL_KIND_LABEL,
  accountMap,
  getExpenseGroups,
  getMonthlySeries,
  getPLSummary,
  type ExpenseGroupName,
} from "../lib/accounting";
import {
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
  PageHeader,
  StatusBadge,
} from "../components/ui";

const BUCKETS: Array<{
  key: string;
  label: string;
  color: string;
  groups: ExpenseGroupName[];
}> = [
  { key: "clinicalSupplies", label: "Clinical supplies", color: "#0d7c59", groups: ["Clinical supplies"] },
  {
    key: "patientServices",
    label: "Clinical & patient services",
    color: "#45a783",
    groups: ["Clinical & patient services"],
  },
  { key: "staff", label: "Staff costs", color: "#173f5f", groups: ["Staff costs"] },
  {
    key: "operations",
    label: "Operations & facilities",
    color: "#d2a64b",
    groups: [
      "Office & administration",
      "Repairs & maintenance",
      "Utilities & facilities",
      "Insurance",
      "Technology & communications",
      "Training & development",
      "Marketing & community",
      "Depreciation",
      "Other operating expenses",
    ],
  },
  { key: "finance", label: "Finance costs", color: "#c49156", groups: ["Finance costs"] },
];

const BUCKET_LABEL_BY_KEY: Record<string, string> = Object.fromEntries(
  BUCKETS.map((bucket) => [bucket.key, bucket.label]),
);
const BUCKET_COLOR_BY_KEY: Record<string, string> = Object.fromEntries(
  BUCKETS.map((bucket) => [bucket.key, bucket.color]),
);

interface ExpenseTooltipProps {
  active?: boolean;
  payload?: Array<{ dataKey?: string | number; value?: number | string; fill?: string }>;
  label?: string | number;
}

function ExpenseTooltip({ active, payload, label }: ExpenseTooltipProps) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((sum, item) => sum + Number(item.value ?? 0), 0);
  return (
    <div className="chart-tooltip">
      <p>
        {label} 2026 <strong className="chart-tooltip__total">{nairaShort(total)}</strong>
      </p>
      {[...payload].reverse().map((item) => (
        <div key={String(item.dataKey)}>
          <span>
            <i style={{ background: BUCKET_COLOR_BY_KEY[String(item.dataKey)] }} />
            {BUCKET_LABEL_BY_KEY[String(item.dataKey)]}
          </span>
          <strong>{naira(Number(item.value ?? 0))}</strong>
        </div>
      ))}
    </div>
  );
}

export function ExpensesPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);

  const data = useMemo(() => {
    const pl = getPLSummary(state, state.settings.periodStart, state.settings.periodEnd);
    const groups = getExpenseGroups(state, state.settings.periodStart, state.settings.periodEnd);
    const months = getMonthlySeries(state);
    const totalSpend = pl.cogs + pl.opex + pl.finance;
    const priorSpend = pl.prior ? pl.prior.cogs + pl.prior.opex + pl.prior.finance : 0;
    const totalPrior = priorSpend;
    const stackMonths = months.map((month, index) => {
      const monthGroups = getExpenseGroups(
        state,
        `${month.key}-01`,
        `${month.key}-${String(new Date(Number(month.key.slice(0, 4)), Number(month.key.slice(5, 7)), 0).getDate()).padStart(2, "0")}`,
        false,
      );
      const row: Record<string, string | number> = { label: month.label };
      for (const bucket of BUCKETS) {
        row[bucket.key] = monthGroups
          .filter((group) => bucket.groups.includes(group.name))
          .reduce((sum, group) => sum + group.current, 0);
      }
      void index;
      return row;
    });
    const topAccounts = groups
      .flatMap((group) => group.rows.map((row) => ({ ...row, group: group.name, color: group.color })))
      .sort((a, b) => b.current - a.current)
      .slice(0, 10);
    const recent = [...state.journals]
      .filter(
        (journal) =>
          journal.status === "posted" &&
          journal.date >= state.settings.periodStart &&
          journal.date <= state.settings.periodEnd &&
          !["receipt", "opening", "reversal"].includes(journal.kind) &&
          journal.lines.some((line) => {
            const account = accounts.get(line.accountCode);
            return account !== undefined && (account.type === "Expense" || account.type === "Cost of Goods Sold") && line.debit > 0;
          }),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
      .slice(0, 7);
    return {
      pl,
      groups,
      months,
      totalSpend,
      priorSpend,
      spendGrowth: priorSpend > 0 ? ((totalSpend - priorSpend) / priorSpend) * 100 : 0,
      stackMonths,
      topAccounts,
      recent,
      totalPrior,
    };
  }, [state, accounts]);

  const group = (name: ExpenseGroupName) => data.groups.find((item) => item.name === name);
  const clinical = group("Clinical supplies");
  const staff = group("Staff costs");
  const operationsTotal = data.groups
    .filter((item) => BUCKETS[3]?.groups.includes(item.name))
    .reduce((sum, item) => sum + item.current, 0);
  const operationsPrior = data.groups
    .filter((item) => BUCKETS[3]?.groups.includes(item.name))
    .reduce((sum, item) => sum + item.prior, 0);

  const exportCsv = () => {
    downloadCsv(
      "sahad-expenses-by-category-november-2026",
      ["Category", "Spend YTD (NGN)", "Share (%)", "FY 2025 (NGN)", "Growth (%)"],
      data.groups.map((item) => [
        item.name,
        item.current,
        data.totalSpend > 0 ? ((item.current / data.totalSpend) * 100).toFixed(2) : "0.00",
        item.prior,
        item.prior > 0 ? (((item.current - item.prior) / item.prior) * 100).toFixed(2) : "",
      ]),
    );
    toast.success("Expense summary exported");
  };

  return (
    <>
      <PageHeader
        eyebrow="Expenses & bills · Spend overview"
        title={
          <>
            Where the money goes<span className="title-dot">.</span>
          </>
        }
        subtitle="Operating costs recorded in the ledger — clinical supplies, people, facilities and the cost of running Sahad."
        actions={
          <>
            <button type="button" className="btn btn--outline btn--md" onClick={exportCsv}>
              <Download size={16} /> Export
            </button>
            <Link to="/journals/new?template=expense" className="btn btn--primary btn--md">
              <Plus size={16} /> Record expense
            </Link>
          </>
        }
      />

      <div className="metric-tiles">
        <div className="metric-tile metric-tile--primary">
          <div className="metric-tile__head">
            <span className="metric-tile__icon">
              <Wallet size={18} />
            </span>
            <span>Total spend · YTD</span>
          </div>
          <strong title={naira(data.totalSpend)}>{nairaShort(data.totalSpend)}</strong>
          <small>
            <span className="delta delta--warm">
              <ArrowUpRight size={13} /> {percent(Math.abs(data.spendGrowth), { decimals: 1 })}
            </span>{" "}
            vs {nairaShort(data.priorSpend)} in FY 2025
          </small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Wallet size={17} />
            </span>
            <span>Clinical supplies</span>
          </div>
          <strong>{nairaShort(clinical?.current ?? 0)}</strong>
          <small>{percent(clinical ? (clinical.current / Math.max(1, data.totalSpend)) * 100 : 0, { decimals: 1 })} of spend · drugs, consumables & blood</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Users size={17} />
            </span>
            <span>Staff costs</span>
          </div>
          <strong>{nairaShort(staff?.current ?? 0)}</strong>
          <small>
            {staff && staff.prior > 0 && (
              <span className="delta delta--warm">
                <ArrowUpRight size={13} /> {percent(Math.abs(((staff.current - staff.prior) / staff.prior) * 100), { decimals: 1 })}
              </span>
            )}{" "}
            Salaries, locum &amp; agency
          </small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Wallet size={17} />
            </span>
            <span>Operations &amp; facilities</span>
          </div>
          <strong>{nairaShort(operationsTotal)}</strong>
          <small>
            {operationsPrior > 0
              ? `${percent(Math.abs(((operationsTotal - operationsPrior) / operationsPrior) * 100), { decimals: 1 })} vs FY 2025 · utilities, repairs, IT & more`
              : "Utilities, repairs, IT & more"}
          </small>
        </div>
      </div>

      <div className="expense-chart-grid">
        <Card className="chart-card expense-trend-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Month by month</p>
              <h2>What spending looks like</h2>
            </div>
            <div className="chart-legend chart-legend--wrap">
              {BUCKETS.map((bucket) => (
                <span key={bucket.key}>
                  <i style={{ background: bucket.color }} /> {bucket.label}
                </span>
              ))}
            </div>
          </div>
          <div className="expense-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.stackMonths} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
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
                <Tooltip content={<ExpenseTooltip />} cursor={{ fill: "rgba(13,124,89,.045)" }} />
                {BUCKETS.map((bucket) => (
                  <Bar
                    key={bucket.key}
                    dataKey={bucket.key}
                    stackId="spend"
                    fill={bucket.color}
                    maxBarSize={27}
                    isAnimationActive={false}
                    radius={
                      bucket.key === "finance"
                        ? [4, 4, 0, 0]
                        : bucket.key === "clinicalSupplies"
                          ? [0, 0, 2, 2]
                          : undefined
                    }
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="expense-mix-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Cost structure</p>
              <h2>Spend by category</h2>
            </div>
          </div>
          <div className="expense-mix-list">
            {data.groups.slice(0, 7).map((item) => (
              <div key={item.name} className="expense-mix-row">
                <span className="expense-mix-row__dot" style={{ background: item.color }} />
                <span className="expense-mix-row__name" title={item.name}>
                  {item.name}
                </span>
                <strong>{percent(data.totalSpend > 0 ? (item.current / data.totalSpend) * 100 : 0, { decimals: 1 })}</strong>
                <small>{nairaShort(item.current)}</small>
              </div>
            ))}
          </div>
          <div className="expense-mix-card__bar">
            {data.groups.slice(0, 7).map((item) => (
              <span
                key={item.name}
                title={`${item.name}: ${percent(data.totalSpend > 0 ? (item.current / data.totalSpend) * 100 : 0, { decimals: 1 })}`}
                style={{
                  width: `${data.totalSpend > 0 ? (item.current / data.totalSpend) * 100 : 0}%`,
                  background: item.color,
                }}
              />
            ))}
          </div>
          <p className="expense-mix-card__foot">
            Finance costs were {nairaShort(data.pl.finance)} — {percent(data.totalSpend > 0 ? (data.pl.finance / data.totalSpend) * 100 : 0, { decimals: 1 })} of total spend.
          </p>
        </Card>
      </div>

      <div className="expense-detail-grid">
        <Card padded={false} className="expense-groups-card">
          <div className="table-card-heading">
            <div>
              <p className="eyebrow">Summary</p>
              <h2>Spend by category</h2>
            </div>
            <span>Year to 30 November 2026</span>
          </div>
          <div className="table-wrap table-wrap--clean">
            <table className="data-table expense-groups-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="num">Spend YTD</th>
                  <th>Share</th>
                  <th className="num">vs FY 2025</th>
                </tr>
              </thead>
              <tbody>
                {[...data.groups]
                  .sort((a, b) => b.current - a.current)
                  .map((item) => {
                    const growth = item.prior > 0 ? ((item.current - item.prior) / item.prior) * 100 : null;
                    return (
                      <tr key={item.name}>
                        <td>
                          <div className="expense-group-cell">
                            <span className="expense-group-cell__swatch" style={{ background: item.color }} />
                            <span>
                              <strong>{item.name}</strong>
                              <small>{item.rows.length} account{item.rows.length === 1 ? "" : "s"}</small>
                            </span>
                          </div>
                        </td>
                        <td className="num">
                          <strong>{naira(item.current)}</strong>
                        </td>
                        <td>
                          <div className="share-cell">
                            <div className="progress-track progress-track--thin">
                              <span style={{ width: `${Math.min(100, (item.current / Math.max(1, data.totalSpend)) * 100)}%`, background: item.color }} />
                            </div>
                            <span>{percent(data.totalSpend > 0 ? (item.current / data.totalSpend) * 100 : 0, { decimals: 1 })}</span>
                          </div>
                        </td>
                        <td className="num">
                          {growth === null ? (
                            <span className="muted">—</span>
                          ) : (
                            <span className={`change-chip ${growth >= 0 ? "is-warm" : "is-up"}`}>
                              {growth >= 0 ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}
                              {percent(Math.abs(growth), { decimals: 1 })}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total spend</td>
                  <td className="num">{naira(data.totalSpend)}</td>
                  <td>100.0%</td>
                  <td className="num">
                    <span className="change-chip is-warm">
                      <ArrowUpRight size={13} /> {percent(Math.abs(data.spendGrowth), { decimals: 1 })}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card className="largest-accounts-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Largest lines</p>
              <h2>Top spend accounts</h2>
            </div>
          </div>
          <div className="largest-accounts-list">
            {data.topAccounts.map((row, index) => (
              <div key={row.account.code} className="largest-account-row">
                <span className="largest-account-row__rank">{String(index + 1).padStart(2, "0")}</span>
                <span className="largest-account-row__copy">
                  <strong title={row.account.name}>{row.account.name}</strong>
                  <small>{row.account.code} · {row.account.detailType}</small>
                </span>
                <strong className="largest-account-row__amount">{nairaShort(row.current)}</strong>
                <div className="progress-track progress-track--thin largest-account-row__bar">
                  <span
                    style={{
                      width: `${Math.min(100, (row.current / Math.max(1, data.topAccounts[0]?.current ?? 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <Link to="/reports?type=pl" className="text-link card-footer-link">
            See the full profit or loss <ArrowRight size={14} />
          </Link>
        </Card>
      </div>

      <Card padded={false} className="recent-spend-card">
        <div className="table-card-heading">
          <div>
            <p className="eyebrow">Posted to the ledger</p>
            <h2>Recent expense journals</h2>
          </div>
          <Link to="/journals" className="text-link">
            All journals <ArrowRight size={14} />
          </Link>
        </div>
        <div className="table-wrap table-wrap--clean">
          <table className="data-table recent-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Journal</th>
                <th>Description</th>
                <th>Source</th>
                <th className="num">Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.recent.map((journal) => {
                const expenseAccount = journal.lines.find((line) => {
                  const account = accounts.get(line.accountCode);
                  return account && (account.type === "Expense" || account.type === "Cost of Goods Sold") && line.debit > 0;
                });
                return (
                  <tr
                    key={journal.id}
                    className="row-link"
                    onClick={() => navigate(`/journals/${journal.id}`)}
                    tabIndex={0}
                    onKeyDown={(event) => event.key === "Enter" && navigate(`/journals/${journal.id}`)}
                  >
                    <td className="cell-nowrap muted">{formatDate(journal.date)}</td>
                    <td className="cell-nowrap">
                      <span className="journal-number">{journal.number}</span>
                    </td>
                    <td>
                      <div className="memo-cell">
                        <strong title={journal.memo}>{journal.memo}</strong>
                        <small>{expenseAccount ? accounts.get(expenseAccount.accountCode)?.name : "Multiple accounts"}</small>
                      </div>
                    </td>
                    <td>
                      <Badge tone="neutral">{JOURNAL_KIND_LABEL[journal.kind]}</Badge>
                    </td>
                    <td className="num">
                      <strong>{naira(journal.lines.reduce((sum, line) => sum + line.debit, 0))}</strong>
                    </td>
                    <td>
                      <StatusBadge status={journal.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
