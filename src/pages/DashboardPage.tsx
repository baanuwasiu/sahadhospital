import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  CircleDollarSign,
  Clock3,
  FileText,
  Landmark,
  Plus,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "../context/AppContext";
import {
  accountMap,
  billBalance,
  getBalanceSheet,
  getBankLedgerState,
  getCashAccounts,
  getMonthlySeries,
  getOutstandingBills,
  getPLSummary,
  getRevenueSummary,
  isPosted,
  JOURNAL_KIND_LABEL,
  journalAmount,
} from "../lib/accounting";
import { cls, compactMillions, formatDate, naira, nairaShort, percent } from "../lib/format";
import { Badge, Card, PageHeader, StatusBadge } from "../components/ui";

const MIX_COLORS = ["#0d7c59", "#1f9c75", "#173f5f", "#5e9ec1", "#d2a64b", "#b7c8bd"];

function Sparkline({
  values,
  color,
  fill,
}: {
  values: number[];
  color: string;
  fill: string;
}) {
  const width = 104;
  const height = 36;
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 1;
  const points = values.map((value, index) => ({
    x: (index / (values.length - 1)) * width,
    y: height - 4 - ((value - min) / spread) * (height - 8),
  }));
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="sparkline" aria-hidden="true">
      <path d={area} fill={fill} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={points[points.length - 1]?.x} cy={points[points.length - 1]?.y} r="2.6" fill={color} />
    </svg>
  );
}

interface DashboardTooltipProps {
  active?: boolean;
  payload?: Array<{ dataKey?: string | number; value?: number | string; color?: string }>;
  label?: string | number;
}

function DashboardTooltip({ active, payload, label }: DashboardTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p>{label} 2026</p>
      {payload.map((item) => (
        <div key={String(item.dataKey)}>
          <span>
            <i style={{ background: item.color }} />
            {item.dataKey === "income" ? "Patient collections" : item.dataKey === "spend" ? "Total spend" : "Surplus"}
          </span>
          <strong>{naira(Number(item.value ?? 0))}</strong>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const { state, user } = useApp();
  const navigate = useNavigate();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const data = useMemo(() => {
    const months = getMonthlySeries(state);
    const revenue = getRevenueSummary(state);
    const pl = getPLSummary(state, state.settings.periodStart, state.settings.periodEnd);
    const balanceSheet = getBalanceSheet(state, state.settings.periodEnd);
    const cash = getCashAccounts(state);
    const totalCash = cash.reduce((sum, item) => sum + item.balance, 0);
    const totalSpend = pl.cogs + pl.opex + pl.finance;
    const totalPriorSpend = pl.prior ? pl.prior.cogs + pl.prior.opex + pl.prior.finance : 0;
    const totalIncome = pl.revenue + pl.otherIncome;
    const priorIncome = pl.prior ? pl.prior.revenue + pl.prior.otherIncome : 0;
    const spendGrowth = totalPriorSpend > 0 ? ((totalSpend - totalPriorSpend) / totalPriorSpend) * 100 : 0;
    const surplusGrowth = pl.prior && pl.prior.surplus > 0 ? ((pl.surplus - pl.prior.surplus) / pl.prior.surplus) * 100 : 0;
    const drafts = state.journals.filter((journal) => journal.status === "draft");
    const overdueBills = getOutstandingBills(state).filter((bill) => bill.dueDate < state.settings.periodEnd);
    const uncleared =
      getBankLedgerState(state, "1102").unclearedCount + getBankLedgerState(state, "1103").unclearedCount;
    const recent = [...state.journals]
      .filter(isPosted)
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
      .slice(0, 7);
    const topHeads = [...revenue.heads].sort((a, b) => b.current - a.current);
    const mixTop = topHeads.slice(0, 5).map((head) => ({
      name: head.account.name,
      code: head.account.code,
      value: head.current,
      share: head.share,
    }));
    const rest = topHeads.slice(5);
    if (rest.length > 0) {
      const restValue = rest.reduce((sum, head) => sum + head.current, 0);
      mixTop.push({
        name: rest.length === 1 ? rest[0]?.account.name ?? "Other" : `${rest.length} other heads`,
        code: "other",
        value: restValue,
        share: revenue.total > 0 ? (restValue / revenue.total) * 100 : 0,
      });
    }
    return {
      months,
      revenue,
      pl,
      balanceSheet,
      cash,
      totalCash,
      totalSpend,
      totalIncome,
      priorIncome,
      spendGrowth,
      surplusGrowth,
      incomeGrowth: priorIncome > 0 ? ((totalIncome - priorIncome) / priorIncome) * 100 : 0,
      drafts,
      overdueBills,
      overdueTotal: overdueBills.reduce((sum, bill) => sum + billBalance(state, bill), 0),
      uncleared,
      recent,
      topHeads,
      mixTop,
      margin: totalIncome > 0 ? (pl.surplus / totalIncome) * 100 : 0,
      priorMargin: pl.prior && priorIncome > 0 ? (pl.prior.surplus / priorIncome) * 100 : 0,
    };
  }, [state]);

  const checks = [
    {
      label: "Draft journals posted",
      detail: data.drafts.length === 0 ? "All entries are in the ledger" : `${data.drafts.length} waiting for posting`,
      done: data.drafts.length === 0,
      to: "/journals?status=draft",
      action: data.drafts.length === 0 ? "View journals" : "Review drafts",
      icon: BookOpen,
    },
    {
      label: "Bank accounts cleared",
      detail: data.uncleared === 0 ? "Current and savings match" : `${data.uncleared} item${data.uncleared === 1 ? "" : "s"} still open`,
      done: data.uncleared === 0,
      to: "/reconcile",
      action: "Open reconciliation",
      icon: Scale,
    },
    {
      label: "Supplier bills on time",
      detail:
        data.overdueBills.length === 0
          ? "Nothing is overdue"
          : `${data.overdueBills.length} overdue · ${nairaShort(data.overdueTotal)}`,
      done: data.overdueBills.length === 0,
      to: "/bills",
      action: "Review bills",
      icon: FileText,
    },
    {
      label: "Trial balance in balance",
      detail: data.balanceSheet.balanced ? "Assets = liabilities + equity" : "A difference needs investigation",
      done: data.balanceSheet.balanced,
      to: "/reports?type=tb",
      action: "View trial balance",
      icon: Check,
    },
  ];
  const checksDone = checks.filter((check) => check.done).length;
  const firstName = (user?.name ?? "Adaeze").split(" ")[0];

  return (
    <>
      <PageHeader
        eyebrow={`Overview · FY ${state.settings.fiscalYear}`}
        title={
          <>
            Financial overview<span className="title-dot">.</span>
          </>
        }
        subtitle={`Good to see you, ${firstName}. Here’s Sahad’s position for the eleven months to 30 November 2026 — all amounts in Naira.`}
        actions={
          <>
            <Link to="/reports" className="btn btn--outline btn--md">
              <BarChart3 size={16} /> Reports
            </Link>
            <Link to="/journals/new" className="btn btn--primary btn--md">
              <Plus size={16} /> New journal
            </Link>
          </>
        }
      />

      <div className="kpi-grid">
        <article className="kpi-card kpi-card--teal">
          <div className="kpi-card__head">
            <span className="kpi-card__icon">
              <Landmark size={18} />
            </span>
            <span className="kpi-card__label">Cash &amp; bank</span>
            <span className="kpi-card__menu">As at 30 Nov</span>
          </div>
          <p className="kpi-card__value" title={naira(data.totalCash)}>
            {nairaShort(data.totalCash)}
          </p>
          <div className="kpi-card__bottom">
            <div>
              <p className="kpi-card__meta">Across {data.cash.length} bank accounts</p>
              <p className="kpi-card__sub">
                Current {nairaShort(data.cash.find((item) => item.account.code === "1102")?.balance ?? 0)} · Savings{" "}
                {nairaShort(data.cash.find((item) => item.account.code === "1103")?.balance ?? 0)}
              </p>
            </div>
            <Sparkline
              values={data.months.map((month) => month.income - month.spend + 45_000_000)}
              color="#0d7c59"
              fill="rgba(13,124,89,.1)"
            />
          </div>
        </article>

        <article className="kpi-card kpi-card--green">
          <div className="kpi-card__head">
            <span className="kpi-card__icon">
              <CircleDollarSign size={18} />
            </span>
            <span className="kpi-card__label">Patient collections</span>
            <span className="kpi-card__menu">YTD</span>
          </div>
          <p className="kpi-card__value" title={naira(data.revenue.total)}>
            {nairaShort(data.revenue.total)}
          </p>
          <div className="kpi-card__bottom">
            <div>
              <p className="kpi-card__meta">
                <span className={cls("delta", (data.revenue.growth ?? 0) >= 0 ? "delta--up" : "delta--down")}>
                  {(data.revenue.growth ?? 0) >= 0 ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}
                  {percent(Math.abs(data.revenue.growth ?? 0), { decimals: 1 })}
                </span>{" "}
                vs FY 2025
              </p>
              <p className="kpi-card__sub">Revenue across all 8 collection heads</p>
            </div>
            <Sparkline
              values={data.months.map((month) => month.income)}
              color="#0d7c59"
              fill="rgba(13,124,89,.12)"
            />
          </div>
        </article>

        <article className="kpi-card kpi-card--gold">
          <div className="kpi-card__head">
            <span className="kpi-card__icon">
              <Wallet size={18} />
            </span>
            <span className="kpi-card__label">Total spend</span>
            <span className="kpi-card__menu">YTD</span>
          </div>
          <p className="kpi-card__value" title={naira(data.totalSpend)}>
            {nairaShort(data.totalSpend)}
          </p>
          <div className="kpi-card__bottom">
            <div>
              <p className="kpi-card__meta">
                <span className="delta delta--warm">
                  <TrendingUp size={13} />
                  {percent(Math.abs(data.spendGrowth), { decimals: 1 })}
                </span>{" "}
                vs FY 2025
              </p>
              <p className="kpi-card__sub">Clinical supplies, people, operations &amp; finance</p>
            </div>
            <Sparkline
              values={data.months.map((month) => month.spend)}
              color="#c49156"
              fill="rgba(196,145,86,.12)"
            />
          </div>
        </article>

        <article className="kpi-card kpi-card--navy">
          <div className="kpi-card__head">
            <span className="kpi-card__icon">
              <Sparkles size={18} />
            </span>
            <span className="kpi-card__label">Surplus before tax</span>
            <span className="kpi-card__menu">YTD</span>
          </div>
          <p className="kpi-card__value" title={naira(data.pl.surplus)}>
            {nairaShort(data.pl.surplus)}
          </p>
          <div className="kpi-card__bottom">
            <div>
              <p className="kpi-card__meta">
                <span className={cls("delta", data.surplusGrowth >= 0 ? "delta--up" : "delta--down")}>
                  {data.surplusGrowth >= 0 ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}
                  {percent(Math.abs(data.surplusGrowth), { decimals: 1 })}
                </span>{" "}
                vs FY 2025
              </p>
              <p className="kpi-card__sub">
                {percent(data.margin, { decimals: 1 })} net margin · FY 2025 {percent(data.priorMargin, { decimals: 1 })}
              </p>
            </div>
            <Sparkline
              values={data.months.map((month) => month.surplus)}
              color="#173f5f"
              fill="rgba(23,63,95,.1)"
            />
          </div>
        </article>
      </div>

      <div className="dashboard-grid dashboard-grid--charts">
        <Card className="chart-card chart-card--wide">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Monthly performance</p>
              <h2>Collections vs spending</h2>
            </div>
            <div className="chart-legend">
              <span>
                <i style={{ background: "#0d7c59" }} /> Patient collections
              </span>
              <span>
                <i style={{ background: "#e3bd79" }} /> Total spend
              </span>
              <span>
                <i className="chart-legend__line" /> Surplus
              </span>
            </div>
          </div>
          <div className="chart-summary-row">
            <div>
              <span>Collected</span>
              <strong>{nairaShort(data.revenue.total)}</strong>
            </div>
            <div>
              <span>Spent</span>
              <strong>{nairaShort(data.totalSpend)}</strong>
            </div>
            <div>
              <span>Surplus</span>
              <strong>{nairaShort(data.pl.surplus)}</strong>
            </div>
            <span className="chart-summary-row__note">
              <TrendingUp size={14} /> Collections up {percent(Math.abs(data.revenue.growth ?? 0), { decimals: 1 })} year on year
            </span>
          </div>
          <div className="dashboard-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.months} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={6}>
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
                <Tooltip content={<DashboardTooltip />} cursor={{ fill: "rgba(13,124,89,.045)" }} />
                <Bar dataKey="income" fill="#0d7c59" radius={[5, 5, 2, 2]} maxBarSize={18} isAnimationActive={false} />
                <Bar dataKey="spend" fill="#e3bd79" radius={[5, 5, 2, 2]} maxBarSize={18} isAnimationActive={false} />
                <Line
                  type="monotone"
                  dataKey="surplus"
                  stroke="#173f5f"
                  strokeWidth={2.2}
                  dot={{ r: 2.6, fill: "#173f5f", strokeWidth: 0 }}
                  activeDot={{ r: 4.5, fill: "#173f5f", stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="chart-card chart-card--mix">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Where it comes from</p>
              <h2>Collections mix</h2>
            </div>
            <Badge tone="neutral">FY 2026</Badge>
          </div>
          <div className="mix-chart-wrap">
            <div className="mix-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.mixTop}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={91}
                    paddingAngle={2.5}
                    cornerRadius={4}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {data.mixTop.map((entry, index) => (
                      <Cell key={entry.code} fill={MIX_COLORS[index % MIX_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number | string | Array<number | string>) => naira(Number(value))}
                    contentStyle={{ fontSize: 12, borderRadius: 10, border: "1px solid #e2e9e3" }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="mix-chart__center">
                <span>Patient revenue</span>
                <strong>{nairaShort(data.revenue.total)}</strong>
                <small>{data.revenue.heads.length} heads</small>
              </div>
            </div>
            <div className="mix-legend">
              {data.mixTop.map((entry, index) => (
                <div key={entry.code} className="mix-legend__item">
                  <span className="mix-legend__dot" style={{ background: MIX_COLORS[index % MIX_COLORS.length] }} />
                  <span className="mix-legend__name" title={entry.name}>
                    {entry.name}
                  </span>
                  <strong>{percent(entry.share, { decimals: 1 })}</strong>
                  <small>{nairaShort(entry.value)}</small>
                </div>
              ))}
            </div>
          </div>
          <Link to="/revenue" className="text-link card-footer-link">
            Explore revenue by head <ArrowRight size={14} />
          </Link>
        </Card>
      </div>

      <div className="dashboard-grid dashboard-grid--lower">
        <Card className="revenue-snapshot-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Collections by revenue head</p>
              <h2>What came in this year</h2>
            </div>
            <Link to="/revenue" className="text-link">
              Full breakdown <ArrowRight size={14} />
            </Link>
          </div>
          <div className="table-wrap table-wrap--clean">
            <table className="data-table revenue-snapshot-table">
              <thead>
                <tr>
                  <th>Revenue head</th>
                  <th className="num">Collected YTD</th>
                  <th>Share</th>
                  <th className="num">vs FY 2025</th>
                </tr>
              </thead>
              <tbody>
                {data.topHeads.map((head, index) => (
                  <tr key={head.account.code}>
                    <td>
                      <div className="revenue-cell">
                        <span className="revenue-cell__rank">{String(index + 1).padStart(2, "0")}</span>
                        <span>
                          <strong>{head.account.name}</strong>
                          <small>{head.account.code} · Patient service revenue</small>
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
                    <td className="num">
                      <span className={cls("change-chip", (head.growth ?? 0) >= 0 ? "is-up" : "is-down")}>
                        {(head.growth ?? 0) >= 0 ? <ArrowUpRight size={13} /> : <TrendingDown size={13} />}
                        {percent(Math.abs(head.growth ?? 0), { decimals: 1 })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="checklist-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">November close</p>
              <h2>Close checklist</h2>
            </div>
            <span className={cls("checklist-ring", checksDone === checks.length && "is-complete")}>
              <strong>{checksDone}</strong>/{checks.length}
            </span>
          </div>
          <div className="checklist-progress">
            <div className="progress-track">
              <span style={{ width: `${(checksDone / checks.length) * 100}%` }} />
            </div>
            <p>{checksDone === checks.length ? "Everything is clear for review." : "A few small things, then November is ready."}</p>
          </div>
          <div className="checklist-list">
            {checks.map((check) => {
              const Icon = check.icon;
              return (
                <Link key={check.label} to={check.to} className="checklist-item">
                  <span className={cls("checklist-item__icon", check.done ? "is-done" : "is-open")}>
                    {check.done ? <Check size={15} /> : <Icon size={15} />}
                  </span>
                  <span className="checklist-item__copy">
                    <strong>{check.label}</strong>
                    <small>{check.detail}</small>
                  </span>
                  <span className="checklist-item__action">{check.action}</span>
                  <ArrowRight size={14} className="checklist-item__arrow" />
                </Link>
              );
            })}
          </div>
          <div className="checklist-card__foot">
            <Clock3 size={14} /> Period ends 30 Nov 2026 <span>·</span> Open for posting
          </div>
        </Card>
      </div>

      <Card className="recent-card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Ledger activity</p>
            <h2>Recent journals</h2>
          </div>
          <Link to="/journals" className="text-link">
            View all journals <ArrowRight size={14} />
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
                const debitAccount = journal.lines.find((line) => line.debit > 0)?.accountCode;
                return (
                  <tr
                    key={journal.id}
                    className="row-link"
                    onClick={() => navigate(`/journals/${journal.id}`)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") navigate(`/journals/${journal.id}`);
                    }}
                  >
                    <td className="cell-nowrap muted">{formatDate(journal.date)}</td>
                    <td className="cell-nowrap">
                      <span className="journal-number">{journal.number}</span>
                    </td>
                    <td>
                      <div className="memo-cell">
                        <strong title={journal.memo}>{journal.memo}</strong>
                        <small title={accounts.get(debitAccount ?? "")?.name}>
                          {accounts.get(debitAccount ?? "")?.name ?? "Multiple accounts"}
                        </small>
                      </div>
                    </td>
                    <td>
                      <Badge tone="neutral">{JOURNAL_KIND_LABEL[journal.kind]}</Badge>
                    </td>
                    <td className="num">
                      <strong>{naira(journalAmount(journal))}</strong>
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
