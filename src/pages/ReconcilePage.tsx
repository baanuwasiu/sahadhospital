import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Landmark,
  RefreshCw,
  Scale,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import {
  accountMap,
  getBankLedgerState,
  isPosted,
} from "../lib/accounting";
import { cls, formatDate, naira, parseMoney } from "../lib/format";
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Pagination,
  SearchInput,
} from "../components/ui";

const RECON_CARDS = [
  { code: "1102", label: "Current account" },
  { code: "1103", label: "Savings account" },
];
const PAGE_SIZE = 10;

export function ReconcilePage() {
  const { state, toggleCleared, setStatementBalance, completeReconciliation } = useApp();
  const [params, setParams] = useSearchParams();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const selectedCode = RECON_CARDS.some((card) => card.code === params.get("account"))
    ? (params.get("account") as string)
    : "1102";
  const selectedAccount = accounts.get(selectedCode);
  const ledgerState = getBankLedgerState(state, selectedCode);
  const rec = state.reconciliations[selectedCode];
  const [statementValue, setStatementValue] = useState(String(normalizeStatementValue(rec?.statementBalance)));
  const [statementError, setStatementError] = useState("");
  const [view, setView] = useState<"uncleared" | "all">("uncleared");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setStatementValue(String(normalizeStatementValue(rec?.statementBalance)));
    setStatementError("");
  }, [selectedCode, rec?.statementBalance]);

  useEffect(() => {
    setPage(1);
  }, [selectedCode, view, query]);

  const bankEntries = useMemo(() => {
    return state.journals
      .filter(
        (journal) =>
          isPosted(journal) &&
          journal.kind !== "opening" &&
          journal.date <= state.settings.periodEnd &&
          journal.lines.some((line) => line.accountCode === selectedCode),
      )
      .map((journal) => ({
        journal,
        line: journal.lines.find((line) => line.accountCode === selectedCode)!,
      }))
      .sort((a, b) => {
        if (a.journal.date !== b.journal.date) return b.journal.date.localeCompare(a.journal.date);
        return b.journal.number.localeCompare(a.journal.number);
      });
  }, [state.journals, state.settings.periodEnd, selectedCode]);

  const uncleared = bankEntries.filter((entry) => entry.journal.cleared !== true);
  const normalizedQuery = query.trim().toLowerCase();
  const listedEntries = (view === "uncleared" ? uncleared : bankEntries).filter(
    ({ journal, line }) =>
      !normalizedQuery ||
      `${journal.number} ${journal.reference} ${journal.memo} ${journal.reference} ${line.description}`
        .toLowerCase()
        .includes(normalizedQuery),
  );
  const pageCount = Math.max(1, Math.ceil(listedEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageEntries = listedEntries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const difference = ledgerState.statementDifference;
  const matched = Math.abs(difference) < 0.005 && Math.abs(ledgerState.difference) < 0.005;
  const clearedPercent =
    Math.abs(ledgerState.ledger) > 0.005
      ? Math.max(0, Math.min(100, (ledgerState.cleared / ledgerState.ledger) * 100))
      : 100;

  const switchAccount = (code: string) => {
    const next = new URLSearchParams(params);
    next.set("account", code);
    setParams(next, { replace: true });
  };

  const saveStatement = () => {
    const parsed = parseMoney(statementValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setStatementError("Enter a valid statement closing balance.");
      return;
    }
    const result = setStatementBalance(selectedCode, parsed);
    if (!result.ok) {
      setStatementError(result.error);
      return;
    }
    setStatementError("");
    toast.success("Statement closing balance updated");
  };

  const finish = () => {
    const result = completeReconciliation(selectedCode);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`${selectedAccount?.name ?? "Account"} reconciled at 30 November 2026`);
  };

  const toggle = (journalId: string) => {
    const result = toggleCleared(journalId);
    if (!result.ok) toast.error(result.error);
  };

  const statementChanged = statementValue !== String(normalizeStatementValue(rec?.statementBalance));

  return (
    <>
      <PageHeader
        eyebrow="Accounting · Reconcile"
        title={
          <>
            Reconcile<span className="title-dot">.</span>
          </>
        }
        subtitle="Match the bank statement to the ledger. Clear each line that appears on the statement, then close the reconciliation."
        actions={
          <Link to="/banking" className="btn btn--outline btn--md">
            <Landmark size={16} /> Bank transactions
          </Link>
        }
      />

      <div className="recon-account-tabs" role="tablist" aria-label="Choose bank account to reconcile">
        {RECON_CARDS.map((card) => {
          const account = accounts.get(card.code);
          const cardState = getBankLedgerState(state, card.code);
          const cardRec = state.reconciliations[card.code];
          const active = selectedCode === card.code;
          return (
            <button
              key={card.code}
              type="button"
              role="tab"
              aria-selected={active}
              className={cls("recon-account-tab", active && "is-active")}
              onClick={() => switchAccount(card.code)}
            >
              <span className="recon-account-tab__icon">
                <Landmark size={18} />
              </span>
              <span className="recon-account-tab__copy">
                <strong>{account?.name}</strong>
                <small>
                  {card.code} · {card.label}
                </small>
              </span>
              <span className="recon-account-tab__right">
                <strong>{naira(cardState.ledger)}</strong>
                {cardRec?.lastReconciledAt && (
                  <small>
                    {cardRec.lastReconciledAt === state.settings.periodEnd ? "Reconciled" : "Last closed"} {formatDate(cardRec.lastReconciledAt, { year: false })}
                  </small>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="recon-kpis">
        <div className="recon-kpi">
          <span>Ledger balance</span>
          <strong>{naira(ledgerState.ledger)}</strong>
          <small>{bankEntries.length} bank entries in the ledger</small>
        </div>
        <div className="recon-kpi">
          <span>Cleared balance</span>
          <strong>{naira(ledgerState.cleared)}</strong>
          <small>{bankEntries.length - uncleared.length} of {bankEntries.length} entries cleared</small>
        </div>
        <div className="recon-kpi">
          <span>Statement balance</span>
          <strong>{naira(ledgerState.statementBalance)}</strong>
          <small>Closing balance you entered</small>
        </div>
        <div className={cls("recon-kpi recon-kpi--result", matched ? "is-matched" : "is-open")}>
          <span>Difference</span>
          <strong>{naira(difference, { signed: true })}</strong>
          <small>{matched ? "Ledger and statement agree" : "Clear items to bring the difference to zero"}</small>
        </div>
      </div>

      <div className="recon-grid">
        <Card padded={false} className="recon-transactions-card">
          <div className="table-card-heading">
            <div>
              <p className="eyebrow">Step 1 · Match the lines</p>
              <h2>Bank activity to clear</h2>
            </div>
            <Badge tone={uncleared.length === 0 ? "green" : "amber"} dot>
              {uncleared.length === 0 ? "All clear" : `${uncleared.length} left`}
            </Badge>
          </div>
          <div className="register-toolbar register-toolbar--embedded recon-toolbar">
            <div className="filter-tabs" role="tablist" aria-label="Filter reconciliation lines">
              <button
                type="button"
                role="tab"
                aria-selected={view === "uncleared"}
                className={cls("filter-tab", view === "uncleared" && "is-active")}
                onClick={() => setView("uncleared")}
              >
                Uncleared <span>{uncleared.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "all"}
                className={cls("filter-tab", view === "all" && "is-active")}
                onClick={() => setView("all")}
              >
                All entries <span>{bankEntries.length}</span>
              </button>
            </div>
            <SearchInput value={query} onChange={setQuery} placeholder="Search bank entries…" />
          </div>
          {bankEntries.length === 0 ? (
            <div className="blank-table">
              <h3>No bank activity yet</h3>
              <p>Record a receipt or a bank payment and it will show up here.</p>
            </div>
          ) : pageEntries.length === 0 ? (
            <div className="blank-table">
              <h3>{normalizedQuery ? "No bank entries match your search" : "Nothing left to clear"}</h3>
              <p>
                {normalizedQuery
                  ? "Try a different journal number, reference or description."
                  : "Every line in this account has been marked against the bank statement."}
              </p>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  setQuery("");
                  setView("all");
                }}
              >
                {normalizedQuery ? "Clear search" : "Show all entries"}
              </button>
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table recon-table">
                  <thead>
                    <tr>
                      <th className="recon-col-check">Clear</th>
                      <th>Date</th>
                      <th>Journal &amp; description</th>
                      <th className="num">Money in</th>
                      <th className="num">Money out</th>
                      <th>State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageEntries.map(({ journal, line }) => {
                      const isCleared = journal.cleared === true;
                      const moneyIn = line.debit > line.credit;
                      const isPair = Boolean(journal.reversalOf || journal.reversedBy);
                      return (
                        <tr key={journal.id} className={cls(isCleared && "recon-row--cleared")}>
                          <td className="recon-col-check">
                            <input
                              type="checkbox"
                              className="recon-checkbox"
                              checked={isCleared}
                              onChange={() => toggle(journal.id)}
                              aria-label={`Mark ${journal.number} as ${isCleared ? "uncleared" : "cleared"}`}
                            />
                          </td>
                          <td className="cell-nowrap muted">{formatDate(journal.date)}</td>
                          <td>
                            <div className="memo-cell">
                              <strong title={journal.memo}>
                                <Link to={`/journals/${journal.id}`} className="journal-inline-link">
                                  {journal.number}
                                </Link>{" "}
                                · {journal.memo}
                              </strong>
                              <small>
                                {journal.reference}
                                {isPair && " · reversal pair — cleared together"}
                              </small>
                            </div>
                          </td>
                          <td className="num">
                            {moneyIn ? <strong className="text-green">{naira(Math.abs(line.debit - line.credit))}</strong> : <span className="muted">—</span>}
                          </td>
                          <td className="num">
                            {!moneyIn ? <strong>{naira(Math.abs(line.debit - line.credit))}</strong> : <span className="muted">—</span>}
                          </td>
                          <td>
                            <Badge tone={isCleared ? "green" : "amber"} dot>
                              {isCleared ? "Cleared" : "Uncleared"}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="table-card-footer">
                <Pagination
                  page={safePage}
                  pageSize={PAGE_SIZE}
                  total={listedEntries.length}
                  onPageChange={setPage}
                  label="bank entries"
                />
              </div>
            </>
          )}
          <div className="recon-table__foot">
            <span>
              <RefreshCw size={13} /> Click a checkbox when the line appears on the bank statement.
            </span>
            <Link to="/banking" className="text-link">
              Open bank transactions <ArrowRight size={13} />
            </Link>
          </div>
        </Card>

        <aside className="recon-side">
          <Card className="recon-statement-card">
            <p className="eyebrow">Step 2 · Close the account</p>
            <h2 className="side-card-title">Statement summary</h2>
            <div className="recon-progress">
              <div className="progress-track">
                <span style={{ width: `${clearedPercent}%` }} />
              </div>
              <span>{Math.round(clearedPercent)}% of ledger value cleared</span>
            </div>
            <div className="recon-statement-row">
              <span>Ledger balance</span>
              <strong>{naira(ledgerState.ledger)}</strong>
            </div>
            <div className="recon-statement-row">
              <span>Less: uncleared items</span>
              <strong>{naira(ledgerState.ledger - ledgerState.cleared, { signed: true })}</strong>
            </div>
            <div className="recon-statement-row recon-statement-row--total">
              <span>Cleared balance</span>
              <strong>{naira(ledgerState.cleared)}</strong>
            </div>
            <div className="recon-statement-divider" />
            <label className="field">
              <span className="field__label">Statement closing balance (₦)</span>
              <div className="recon-statement-input">
                <span>₦</span>
                <Input
                  inputMode="decimal"
                  value={statementValue}
                  placeholder="0.00"
                  onChange={(event) => {
                    setStatementValue(event.target.value.replace(/[^\d.,]/g, ""));
                    setStatementError("");
                  }}
                />
                {statementChanged && (
                  <button type="button" className="btn btn--soft btn--sm" onClick={saveStatement}>
                    Update
                  </button>
                )}
              </div>
              {statementError && <span className="field__error">{statementError}</span>}
            </label>
            <div className={cls("recon-result", matched ? "is-matched" : "is-open")}>
              <span className="recon-result__icon">
                {matched ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
              </span>
              <div>
                <strong>{matched ? "The account agrees" : "Not quite there yet"}</strong>
                <small>
                  {matched
                    ? "Ledger and statement are matched to the kobo."
                    : `${uncleared.length} item${uncleared.length === 1 ? "" : "s"} left to clear${Math.abs(difference) >= 0.005 ? ` · out by ${naira(Math.abs(difference))}` : ""}.`}
                </small>
              </div>
            </div>
            <Button size="lg" className="btn--full" onClick={finish} disabled={!matched || rec?.lastReconciledAt === state.settings.periodEnd}>
              {rec?.lastReconciledAt === state.settings.periodEnd ? (
                <>
                  <Check size={17} /> Reconciled for November
                </>
              ) : (
                <>
                  <Scale size={17} /> Complete reconciliation
                </>
              )}
            </Button>
            <div className="recon-statement-card__foot">
              <Landmark size={14} />
              <span>
                {selectedAccount?.code} · {selectedAccount?.name}
              </span>
            </div>
          </Card>

          <div className="recon-help">
            <p>
              <strong>What “cleared” means</strong>
              A journal has been checked against the bank statement. Uncleared items are timing differences or items
              still to review.
            </p>
            <p>
              <strong>Closing date</strong>
              30 November 2026 · the ledger stays open for adjustment journals.
            </p>
          </div>
        </aside>
      </div>
      <button
        type="button"
        className="back-link back-link--bottom"
        onClick={() => switchAccount(selectedCode === "1102" ? "1103" : "1102")}
      >
        <ChevronLeft size={15} /> Switch to {selectedCode === "1102" ? "Savings account" : "Current account"}
      </button>
    </>
  );
}

function normalizeStatementValue(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}
