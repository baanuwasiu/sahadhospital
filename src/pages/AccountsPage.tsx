import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, BarChart3, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import { ACCOUNT_TYPES, type Account, type AccountType } from "../types";
import {
  accountMap,
  drMinusCr,
  isExpenseType,
  isIncomeType,
  journalLines,
  naturalBalance,
} from "../lib/accounting";
import { ADDED_ACCOUNT_CODES } from "../data/seed";
import { SOURCE_ACCOUNT_COUNT } from "../data/coa";
import { cls, formatDate, naira } from "../lib/format";
import {
  Badge,
  Button,
  Card,
  Drawer,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
} from "../components/ui";

const PAGE_SIZE = 14;

function presentedBalance(account: Account, state: ReturnType<typeof useApp>["state"]): number {
  if (isIncomeType(account.type) || isExpenseType(account.type)) {
    return naturalBalance(account, state.journals, state.settings.periodStart, state.settings.periodEnd);
  }
  const net = drMinusCr(state.journals, { accountCode: account.code, to: state.settings.periodEnd });
  if (["Other Current Liability", "Long-Term Liability", "Equity"].includes(account.type)) return -net;
  return net;
}

function NewAccountModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (account: Account) => void;
}) {
  const { state, addAccount } = useApp();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("Expense");
  const [detailType, setDetailType] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setError("");
      if (!detailType) setDetailType("Operating Expense");
    }
  }, [open, detailType]);

  const submit = () => {
    const result = addAccount({ code, name, type, detailType });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(`Account ${result.data.code} added to the chart`);
    setCode("");
    setName("");
    setType("Expense");
    setDetailType("");
    onCreated(result.data);
  };

  const parentHint = (() => {
    const numeric = Number(code);
    const candidates = state.accounts
      .filter((account) => account.code.length === 4 && Math.floor(Number(account.code) / 100) === Math.floor(numeric / 100))
      .map((account) => Number(account.code))
      .filter(Number.isFinite);
    if (!Number.isFinite(numeric) || code.length !== 4 || candidates.length === 0) return "";
    const next = Math.max(...candidates) + 1;
    return String(next).padStart(4, "0");
  })();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add an account"
      subtitle="Extend the chart of accounts. New accounts start with a zero balance."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>
            <Plus size={15} /> Add account
          </Button>
        </>
      }
    >
      <div className="form-stack">
        {error && <div className="form-alert">{error}</div>}
        <div className="form-grid form-grid--two">
          <Field
            label="Account number"
            required
            hint={parentHint ? `Next code in this block: ${parentHint}` : "Four digits, e.g. 6006"}
          >
            <Input
              value={code}
              inputMode="numeric"
              maxLength={4}
              placeholder="0000"
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <Field label="Account type" required hint="Controls where it appears in reports.">
            <Select value={type} onChange={(event) => setType(event.target.value as AccountType)}>
              {ACCOUNT_TYPES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Account name" required>
          <Input
            value={name}
            placeholder="e.g. Staff Medical Scheme"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Detail type" required hint="QBO-style classification shown beneath the account name.">
          <Input
            value={detailType}
            placeholder="e.g. Payroll Expenses"
            onChange={(event) => setDetailType(event.target.value)}
          />
        </Field>
        <div className="modal-note">
          <BarChart3 size={16} />
          <p>New accounts are immediately available in journals, bills, reports and global search.</p>
        </div>
      </div>
    </Modal>
  );
}

export function AccountsPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [page, setPage] = useState(1);
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const selectedCode = params.get("account");
  const newOpen = params.get("new") === "1";

  useEffect(() => {
    setPage(1);
  }, [query, typeFilter, sourceFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.accounts.filter((account) => {
      if (typeFilter !== "all" && account.type !== typeFilter) return false;
      if (sourceFilter !== "all" && account.source !== sourceFilter) return false;
      if (!q) return true;
      return `${account.code} ${account.name} ${account.type} ${account.detailType}`.toLowerCase().includes(q);
    });
  }, [state.accounts, query, typeFilter, sourceFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selected = selectedCode ? accounts.get(selectedCode) : undefined;
  const selectedLines = useMemo(() => {
    if (!selected) return [];
    return journalLines(state.journals, { accountCode: selected.code })
      .sort((a, b) => {
        if (a.journal.date !== b.journal.date) return b.journal.date.localeCompare(a.journal.date);
        return b.journal.number.localeCompare(a.journal.number);
      })
      .slice(0, 7);
  }, [selected, state.journals]);
  const selectedStats = useMemo(() => {
    if (!selected) return { debit: 0, credit: 0 };
    const lines = journalLines(state.journals, {
      accountCode: selected.code,
      from: state.settings.periodStart,
      to: state.settings.periodEnd,
    });
    return {
      debit: lines.reduce((sum, item) => sum + item.line.debit, 0),
      credit: lines.reduce((sum, item) => sum + item.line.credit, 0),
    };
  }, [selected, state.journals, state.settings.periodStart, state.settings.periodEnd]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const revenueHeads = state.accounts.filter((account) => account.type === "Income").length;
  const bankAccounts = state.accounts.filter((account) => ["1102", "1103", "1104", "1105"].includes(account.code)).length;

  return (
    <>
      <PageHeader
        eyebrow="Accounting · Chart of accounts"
        title={
          <>
            Chart of accounts<span className="title-dot">.</span>
          </>
        }
        subtitle="Sahad’s working chart — the 114 accounts from the QBO upload, plus the posting accounts this MVP needs."
        actions={
          <Button onClick={() => setParam("new", "1")}>
            <Plus size={16} /> New account
          </Button>
        }
      />

      <div className="accounts-summary">
        <div className="accounts-summary__item">
          <span>Total accounts</span>
          <strong>{state.accounts.length}</strong>
          <small>All active and postable</small>
        </div>
        <div className="accounts-summary__item">
          <span>From your upload</span>
          <strong>{SOURCE_ACCOUNT_COUNT}</strong>
          <small>CoA Upload.xlsx · sheet COA</small>
        </div>
        <div className="accounts-summary__item">
          <span>Added for the MVP</span>
          <strong>{ADDED_ACCOUNT_CODES.length}</strong>
          <small>Revenue, payroll, utilities, AP &amp; AR</small>
        </div>
        <div className="accounts-summary__item">
          <span>Revenue heads</span>
          <strong>{revenueHeads}</strong>
          <small>{bankAccounts} bank &amp; cash accounts</small>
        </div>
      </div>

      <Card padded={false} className="accounts-card">
        <div className="register-toolbar register-toolbar--accounts">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter by name or number…"
            className="register-toolbar__search"
          />
          <div className="register-toolbar__filters">
            <Select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter by account type">
              <option value="all">All account types</option>
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
            <Select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} aria-label="Filter by source">
              <option value="all">All sources</option>
              <option value="coa-upload">From your upload</option>
              <option value="mvp-added">Added for MVP</option>
            </Select>
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="blank-table">
            <h3>No accounts found</h3>
            <p>Try a different name, code, type or source.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setQuery("");
                setTypeFilter("all");
                setSourceFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table accounts-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Account name</th>
                    <th>Account type</th>
                    <th>Detail type</th>
                    <th className="num">Balance</th>
                    <th>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((account) => {
                    const balance = presentedBalance(account, state);
                    return (
                      <tr
                        key={account.code}
                        className="row-link"
                        onClick={() => setParam("account", account.code)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") setParam("account", account.code);
                        }}
                      >
                        <td className="cell-nowrap">
                          <span className="account-code">{account.code}</span>
                        </td>
                        <td>
                          <div className="account-name-cell">
                            <strong>{account.name}</strong>
                            {account.type === "Income" && <Badge tone="green">Revenue head</Badge>}
                          </div>
                        </td>
                        <td className="cell-nowrap">
                          <span className="account-type-tag">{account.type}</span>
                        </td>
                        <td className="cell-nowrap muted">{account.detailType}</td>
                        <td className="num">
                          <strong className={cls(balance < 0 && "text-negative")}>
                            {Math.abs(balance) < 0.005 ? <span className="muted">₦0</span> : naira(balance)}
                          </strong>
                        </td>
                        <td>
                          {account.source === "coa-upload" ? (
                            <Badge tone="neutral">Imported</Badge>
                          ) : (
                            <Badge tone="violet">MVP addition</Badge>
                          )}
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
                total={filtered.length}
                onPageChange={setPage}
                label="accounts"
              />
            </div>
          </>
        )}
      </Card>
      <p className="page-footnote">
        Balance sheet accounts show the balance as at 30 November 2026. Income and expense accounts show activity from
        1 January to 30 November 2026.
      </p>

      <NewAccountModal
        open={newOpen}
        onClose={() => setParam("new", null)}
        onCreated={(account) => {
          const next = new URLSearchParams(params);
          next.delete("new");
          next.set("account", account.code);
          setParams(next, { replace: true });
        }}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setParam("account", null)}
        title={selected?.name ?? "Account"}
        subtitle={selected ? `${selected.code} · ${selected.type}` : undefined}
        footer={
          selected ? (
            <div className="drawer__footer-actions">
              <Link to={`/reports?type=gl&account=${selected.code}`} className="btn btn--primary btn--md btn--full">
                <BarChart3 size={15} /> View general ledger
              </Link>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <>
            <div className="account-drawer__balance">
              <span>Current balance</span>
              <strong>{naira(presentedBalance(selected, state))}</strong>
              <small>
                {selected.type === "Income" ||
                selected.type === "Other Income" ||
                selected.type === "Expense" ||
                selected.type === "Cost of Goods Sold"
                  ? "Activity from 1 Jan – 30 Nov 2026"
                  : "Balance as at 30 November 2026"}
              </small>
            </div>
            <div className="account-drawer__stats">
              <div>
                <span>Debits YTD</span>
                <strong>{naira(selectedStats.debit)}</strong>
              </div>
              <div>
                <span>Credits YTD</span>
                <strong>{naira(selectedStats.credit)}</strong>
              </div>
            </div>
            <div className="account-drawer__meta">
              <p>
                <span>Detail type</span>
                <strong>{selected.detailType}</strong>
              </p>
              <p>
                <span>Source</span>
                <strong>{selected.source === "coa-upload" ? "Sahad CoA Upload.xlsx" : "Added for this MVP"}</strong>
              </p>
            </div>
            <p className="account-drawer__source-note">
              {selected.source === "coa-upload"
                ? "Imported unchanged from the chart of accounts supplied for the QBO migration."
                : "Added because the uploaded chart had no posting account for this activity. The original 114 accounts are unchanged."}
            </p>
            <div className="drawer-section-heading">
              <h3>Recent movements</h3>
              <span>{selectedLines.length} shown</span>
            </div>
            {selectedLines.length === 0 ? (
              <p className="drawer-empty">No posted movements yet. Use this account in a journal to see activity here.</p>
            ) : (
              <div className="account-movements">
                {selectedLines.map(({ journal, line }) => (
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
                    <span className={cls("account-movement__amount", line.credit > 0 && "is-credit")}>
                      {line.debit > 0 ? `Dr ${naira(line.debit)}` : `Cr ${naira(line.credit)}`}
                    </span>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className="btn btn--outline btn--sm btn--full account-drawer__post"
              onClick={() => navigate(selected.type === "Income" ? "/journals/new?template=receipt" : "/journals/new")}
            >
              <Plus size={15} /> {selected.type === "Income" ? "Record a receipt" : "Use in a new journal"}
            </button>
          </>
        )}
      </Drawer>
    </>
  );
}
