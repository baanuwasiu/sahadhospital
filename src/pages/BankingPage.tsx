import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Landmark,
  Plus,
  Scale,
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
  accountMap,
  getCashAccounts,
  isBankCode,
  isPosted,
} from "../lib/accounting";
import {
  compactMillions,
  downloadCsv,
  formatDate,
  naira,
  nairaShort,
} from "../lib/format";
import {
  Badge,
  Card,
  PageHeader,
  Pagination,
  SearchInput,
} from "../components/ui";

const PAGE_SIZE = 10;

interface BankTooltipProps {
  active?: boolean;
  payload?: Array<{ dataKey?: string | number; value?: number | string }>;
  label?: string | number;
}

function BankTooltip({ active, payload, label }: BankTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p>{label} 2026</p>
      {payload.map((item) => (
        <div key={String(item.dataKey)}>
          <span>
            <i style={{ background: item.dataKey === "inflow" ? "#0d7c59" : "#e3bd79" }} />
            {item.dataKey === "inflow" ? "Money in" : "Money out"}
          </span>
          <strong>{naira(Number(item.value ?? 0))}</strong>
        </div>
      ))}
    </div>
  );
}

export function BankingPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const cashAccounts = useMemo(() => getCashAccounts(state), [state]);
  const [bankFilter, setBankFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [bankFilter, query]);

  const totalCash = cashAccounts.reduce((sum, item) => sum + item.balance, 0);

  const monthlyMovement = useMemo(() => {
    const months: Array<{ key: string; label: string; inflow: number; outflow: number }> = [];
    const startYear = Number(state.settings.periodStart.slice(0, 4));
    const startMonth = Number(state.settings.periodStart.slice(5, 7));
    const endYear = Number(state.settings.periodEnd.slice(0, 4));
    const endMonth = Number(state.settings.periodEnd.slice(5, 7));
    let year = startYear;
    let month = startMonth;
    while (year < endYear || (year === endYear && month <= endMonth)) {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      const label = new Intl.DateTimeFormat("en-GB", { month: "short" }).format(new Date(year, month - 1, 1));
      let inflow = 0;
      let outflow = 0;
      for (const journal of state.journals) {
        if (journal.status !== "posted" || journal.kind === "opening") continue;
        if (!journal.date.startsWith(key)) continue;
        for (const line of journal.lines) {
          if (!isBankCode(line.accountCode)) continue;
          if (bankFilter !== "all" && line.accountCode !== bankFilter) continue;
          inflow += line.debit;
          outflow += line.credit;
        }
      }
      months.push({ key, label, inflow, outflow });
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return months;
  }, [state.journals, state.settings.periodStart, state.settings.periodEnd, bankFilter]);

  const transactions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows: Array<{
      journal: (typeof state.journals)[number];
      line: (typeof state.journals)[number]["lines"][number];
    }> = [];
    for (const journal of state.journals) {
      if (!isPosted(journal) || journal.kind === "opening") continue;
      if (journal.date < state.settings.periodStart || journal.date > state.settings.periodEnd) continue;
      if (!q && bankFilter === "all") {
        // Still gather everything; filtering happens below.
      }
      const contacts = state.contacts.find((contact) => contact.id === journal.contactId)?.name ?? "";
      for (const line of journal.lines) {
        if (!isBankCode(line.accountCode)) continue;
        if (bankFilter !== "all" && line.accountCode !== bankFilter) continue;
        const haystack = `${journal.number} ${journal.reference} ${journal.memo} ${contacts} ${accounts.get(line.accountCode)?.name ?? ""} ${line.description}`.toLowerCase();
        if (q && !haystack.includes(q)) continue;
        rows.push({ journal, line });
      }
    }
    return rows.sort((a, b) => {
      if (a.journal.date !== b.journal.date) return b.journal.date.localeCompare(a.journal.date);
      if (a.journal.number !== b.journal.number) return b.journal.number.localeCompare(a.journal.number);
      return a.line.id.localeCompare(b.line.id);
    });
  }, [state.journals, state.contacts, state.settings.periodStart, state.settings.periodEnd, bankFilter, query, accounts]);

  const pageCount = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = transactions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const exportTransactions = () => {
    if (transactions.length === 0) {
      toast.error("There is nothing to export in this view.");
      return;
    }
    downloadCsv(
      "sahad-bank-transactions-november-2026",
      ["Date", "Journal", "Reference", "Description", "Bank account", "Direction", "Amount (NGN)", "Cleared"],
      transactions.map(({ journal, line }) => [
        journal.date,
        journal.number,
        journal.reference,
        journal.memo,
        accounts.get(line.accountCode)?.name ?? line.accountCode,
        line.debit > 0 ? "Money in" : "Money out",
        line.debit > 0 ? line.debit : line.credit,
        journal.cleared ? "Cleared" : "Uncleared",
      ]),
    );
    toast.success(`Exported ${transactions.length} bank transactions`);
  };

  const selectedName = bankFilter === "all" ? "all bank accounts" : accounts.get(bankFilter)?.name ?? "bank account";

  return (
    <>
      <PageHeader
        eyebrow="Accounting · Banking"
        title={
          <>
            Bank transactions<span className="title-dot">.</span>
          </>
        }
        subtitle="Every naira in and out of Sahad’s bank accounts — straight from the ledger and ready to reconcile."
        actions={
          <>
            <Link to="/journals/new?template=receipt" className="btn btn--outline btn--md">
              <Plus size={16} /> Record receipt
            </Link>
            <Link to="/reconcile" className="btn btn--primary btn--md">
              <Scale size={16} /> Reconcile accounts
            </Link>
          </>
        }
      />

      <div className="bank-accounts">
        {cashAccounts.map(({ account, balance, inflows, outflows, lastMovement }) => {
          const active = bankFilter === account.code;
          const rec = state.reconciliations[account.code];
          return (
            <button
              key={account.code}
              type="button"
              className={`bank-account-card ${active ? "is-active" : ""}`}
              onClick={() => setBankFilter(active ? "all" : account.code)}
              aria-pressed={active}
            >
              <div className="bank-account-card__top">
                <span className="bank-account-card__icon">
                  <Landmark size={17} />
                </span>
                <span className="bank-account-card__code">{account.code}</span>
                {active && <Badge tone="green">Filtering</Badge>}
              </div>
              <p className="bank-account-card__name" title={account.name}>
                {account.name}
              </p>
              <strong className="bank-account-card__balance" title={naira(balance)}>
                {nairaShort(balance)}
              </strong>
              <div className="bank-account-card__flows">
                <span>
                  <ArrowDownLeft size={13} /> {nairaShort(inflows)} in
                </span>
                <span>
                  <ArrowUpRight size={13} /> {nairaShort(outflows)} out
                </span>
              </div>
              <div className="bank-account-card__foot">
                <span>{lastMovement ? `Last activity ${formatDate(lastMovement, { year: false })}` : "No activity yet"}</span>
                {rec?.lastReconciledAt && (
                  <span>
                    <CheckCircle2 size={12} /> {formatDate(rec.lastReconciledAt, { year: false })}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <p className="page-footnote page-footnote--tight">
        <strong>{naira(totalCash)}</strong> in total cash and bank at 30 November 2026. Click an account to filter the
        activity below.
      </p>

      <Card className="chart-card bank-chart-card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Cash movement</p>
            <h2>Money in and out · {selectedName}</h2>
          </div>
          <div className="chart-legend">
            <span>
              <i style={{ background: "#0d7c59" }} /> Money in
            </span>
            <span>
              <i style={{ background: "#e3bd79" }} /> Money out
            </span>
            {bankFilter !== "all" && (
              <button type="button" className="text-link text-link--button" onClick={() => setBankFilter("all")}>
                Show all accounts
              </button>
            )}
          </div>
        </div>
        <div className="bank-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyMovement} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={6}>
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
              <Tooltip content={<BankTooltip />} cursor={{ fill: "rgba(13,124,89,.045)" }} />
              <Bar dataKey="inflow" fill="#0d7c59" radius={[5, 5, 2, 2]} maxBarSize={22} isAnimationActive={false} />
              <Bar dataKey="outflow" fill="#e3bd79" radius={[5, 5, 2, 2]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card padded={false} className="bank-table-card">
        <div className="table-card-heading">
          <div>
            <p className="eyebrow">Ledger activity</p>
            <h2>{bankFilter === "all" ? "All bank transactions" : accounts.get(bankFilter)?.name}</h2>
          </div>
          <span>{transactions.length} transactions</span>
        </div>
        <div className="register-toolbar register-toolbar--embedded">
          <SearchInput value={query} onChange={setQuery} placeholder="Search description, journal, payee…" />
          <button type="button" className="btn btn--outline btn--sm" onClick={exportTransactions}>
            <Download size={15} /> Export
          </button>
        </div>
        {pageRows.length === 0 ? (
          <div className="blank-table">
            <h3>No bank transactions match</h3>
            <p>Clear the filters or record a receipt or payment to see it here.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setQuery("");
                setBankFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table bank-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Journal</th>
                    <th>Description</th>
                    <th>Bank account</th>
                    <th className="num">Money in</th>
                    <th className="num">Money out</th>
                    <th>Clearing</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ journal, line }) => {
                    const moneyIn = line.debit > line.credit;
                    return (
                      <tr
                        key={`${journal.id}-${line.id}`}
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
                            <strong title={journal.memo}>{journal.memo}</strong>
                            <small title={line.description}>{line.description}</small>
                          </div>
                        </td>
                        <td className="cell-nowrap">
                          <span className="bank-table__account">{accounts.get(line.accountCode)?.name}</span>
                        </td>
                        <td className="num">
                          {moneyIn ? <strong className="text-green">{naira(Math.abs(line.debit - line.credit))}</strong> : <span className="muted">—</span>}
                        </td>
                        <td className="num">
                          {!moneyIn ? <strong>{naira(Math.abs(line.debit - line.credit))}</strong> : <span className="muted">—</span>}
                        </td>
                        <td>
                          <Badge tone={journal.cleared ? "green" : "amber"} dot>
                            {journal.cleared ? "Cleared" : "Uncleared"}
                          </Badge>
                        </td>
                        <td>
                          <ArrowRight size={15} className="row-arrow" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-card-footer">
              <Pagination page={safePage} pageSize={PAGE_SIZE} total={transactions.length} onPageChange={setPage} label="transactions" />
            </div>
          </>
        )}
      </Card>
      <p className="page-footnote">
        Opening balances are excluded from this register but included in account balances. Cleared lines feed the
        reconciliation workspace; uncleared lines stay open until you match them to the bank statement.
      </p>
    </>
  );
}
