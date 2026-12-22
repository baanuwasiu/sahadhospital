import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  FileText,
  Plus,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import type { Bill } from "../types";
import {
  AP_ACCOUNT_CODE,
  accountMap,
  billBalance,
  billPaidAmount,
  billPayments,
  billStatus,
  drMinusCr,
  getOutstandingBills,
} from "../lib/accounting";
import { addDays, cls, downloadCsv, formatDate, naira, nairaShort, parseMoney } from "../lib/format";
import {
  AccountSelect,
  BillStatusBadge,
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
  Textarea,
} from "../components/ui";

const PAGE_SIZE = 8;

function NewBillModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (bill: Bill) => void;
}) {
  const { state, createBill } = useApp();
  const suppliers = useMemo(
    () => state.contacts.filter((contact) => contact.kind === "supplier").sort((a, b) => a.name.localeCompare(b.name)),
    [state.contacts],
  );
  const [supplierId, setSupplierId] = useState("");
  const [description, setDescription] = useState("");
  const [accountCode, setAccountCode] = useState("");
  const [amount, setAmount] = useState("");
  const [issueDate, setIssueDate] = useState(state.settings.periodEnd);
  const [dueDate, setDueDate] = useState(addDays(state.settings.periodEnd, 30));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setIssueDate(state.settings.periodEnd);
    setDueDate(addDays(state.settings.periodEnd, 30));
  }, [open, state.settings.periodEnd]);

  const submit = () => {
    const result = createBill({
      supplierId,
      description,
      accountCode,
      issueDate,
      dueDate,
      amount: parseMoney(amount),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(`${result.data.number} entered — ${naira(result.data.amount)} added to Accounts Payable`);
    setSupplierId("");
    setDescription("");
    setAccountCode("");
    setAmount("");
    onCreated(result.data);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enter a supplier bill"
      subtitle="The bill is posted as Dr Expense / Cr Accounts Payable. Paying it later only settles the liability."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>
            <FileText size={15} /> Save bill
          </Button>
        </>
      }
    >
      <div className="form-stack">
        {error && <div className="form-alert">{error}</div>}
        <div className="form-grid form-grid--two">
          <Field label="Supplier" required>
            <Select value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
              <option value="">Choose supplier</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Expense or asset account" required>
            <AccountSelect
              accounts={state.accounts}
              value={accountCode}
              onChange={setAccountCode}
              placeholder="Choose account"
              filter={(account) =>
                account.type === "Expense" ||
                account.type === "Cost of Goods Sold" ||
                account.type === "Fixed Asset" ||
                account.type === "Other Current Asset"
              }
            />
          </Field>
        </div>
        <Field label="Bill description" required>
          <Textarea
            rows={2}
            value={description}
            placeholder="What did Sahad receive?"
            onChange={(event) => setDescription(event.target.value)}
            maxLength={160}
          />
        </Field>
        <div className="form-grid form-grid--three">
          <Field label="Bill date" required>
            <Input
              type="date"
              value={issueDate}
              min={state.settings.periodStart}
              max={state.settings.periodEnd}
              onChange={(event) => {
                setIssueDate(event.target.value);
                if (dueDate < event.target.value) setDueDate(addDays(event.target.value, 30));
              }}
            />
          </Field>
          <Field label="Due date" required>
            <Input
              type="date"
              value={dueDate}
              min={issueDate || state.settings.periodStart}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </Field>
          <Field label="Bill amount (₦)" required>
            <Input
              inputMode="decimal"
              value={amount}
              placeholder="0.00"
              onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ""))}
            />
          </Field>
        </div>
        <div className="modal-note">
          <FileText size={16} />
          <p>Entering a bill records the expense. The supplier remains payable until a payment journal is posted.</p>
        </div>
      </div>
    </Modal>
  );
}

function PaymentModal({
  bill,
  open,
  onClose,
}: {
  bill: Bill | null;
  open: boolean;
  onClose: () => void;
}) {
  const { state, payBill } = useApp();
  const [date, setDate] = useState(state.settings.periodEnd);
  const [bankCode, setBankCode] = useState("1102");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const bankAccounts = state.accounts.filter((account) => ["1102", "1103", "1104", "1105"].includes(account.code));
  const supplier = bill ? state.contacts.find((contact) => contact.id === bill.supplierId) : undefined;
  const outstanding = bill ? billBalance(state, bill) : 0;

  useEffect(() => {
    if (!open) return;
    setError("");
    setDate(state.settings.periodEnd);
    setBankCode("1102");
    setAmount("");
    setReference("");
  }, [open, bill?.id, state.settings.periodEnd]);

  if (!bill) return null;

  const submit = () => {
    if (!supplier) return;
    const result = payBill({ billId: bill.id, date, amount: parseMoney(amount), bankCode, reference });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(`${result.data.number} posted — payment of ${naira(parseMoney(amount))} recorded`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Pay ${bill.number}`}
      subtitle={`${supplier?.name ?? "Supplier"} · ${bill.description}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>
            <Wallet size={15} /> Post payment
          </Button>
        </>
      }
    >
      <div className="form-stack">
        {error && <div className="form-alert">{error}</div>}
        <div className="payment-summary">
          <div>
            <span>Bill total</span>
            <strong>{naira(bill.amount)}</strong>
          </div>
          <div>
            <span>Already paid</span>
            <strong>{naira(billPaidAmount(state, bill.id))}</strong>
          </div>
          <div>
            <span>Outstanding now</span>
            <strong>{naira(outstanding)}</strong>
          </div>
        </div>
        <div className="form-grid form-grid--two">
          <Field label="Payment date" required>
            <Input
              type="date"
              value={date}
              min={state.settings.periodStart}
              max={state.settings.periodEnd}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <Field label="Pay from" required>
            <Select value={bankCode} onChange={(event) => setBankCode(event.target.value)}>
              {bankAccounts.map((account) => (
                <option key={account.code} value={account.code}>
                  {account.code} · {account.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="form-grid form-grid--two">
          <Field label="Payment amount (₦)" required hint={`Cannot exceed ${naira(outstanding)}.`}>
            <Input
              inputMode="decimal"
              value={amount}
              placeholder="0.00"
              onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ""))}
            />
          </Field>
          <Field label="Reference" hint="Optional — bank transfer reference.">
            <Input value={reference} placeholder="e.g. TRF-782104" onChange={(event) => setReference(event.target.value)} />
          </Field>
        </div>
        <div className="modal-note">
          <Wallet size={16} />
          <p>
            Posting creates Dr Accounts Payable / Cr {bankAccounts.find((account) => account.code === bankCode)?.name}.
            The bill payment appears in bank transactions and reconciliation.
          </p>
        </div>
      </div>
    </Modal>
  );
}

export function BillsPage() {
  const { state } = useApp();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "outstanding" | "overdue" | "paid">("all");
  const [page, setPage] = useState(1);
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [paymentBillId, setPaymentBillId] = useState<string | null>(null);
  const newOpen = params.get("new") === "1";
  const selectedBill = state.bills.find((bill) => bill.id === selectedBillId) ?? null;
  const paymentBill = state.bills.find((bill) => bill.id === paymentBillId) ?? null;

  useEffect(() => setPage(1), [query, filter]);

  const supplierName = (id: string) => state.contacts.find((contact) => contact.id === id)?.name ?? "Unknown supplier";

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.bills]
      .filter((bill) => {
        const status = billStatus(state, bill);
        const paid = billPaidAmount(state, bill.id);
        if (filter === "outstanding" && paid >= bill.amount - 0.005) return false;
        if (filter === "overdue" && !(paid < bill.amount - 0.005 && bill.dueDate < state.settings.periodEnd)) return false;
        if (filter === "paid" && paid < bill.amount - 0.005) return false;
        if (!q) return true;
        return `${bill.number} ${bill.description} ${supplierName(bill.supplierId)} ${status}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aOverdue = billBalance(state, a) > 0 && a.dueDate < state.settings.periodEnd ? 0 : 1;
        const bOverdue = billBalance(state, b) > 0 && b.dueDate < state.settings.periodEnd ? 0 : 1;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        return a.dueDate.localeCompare(b.dueDate) || b.number.localeCompare(a.number);
      });
  }, [state, filter, query]);

  const outstandingBills = useMemo(() => getOutstandingBills(state), [state]);
  const totalPayable = outstandingBills.reduce((sum, bill) => sum + billBalance(state, bill), 0);
  const overdueBills = outstandingBills.filter((bill) => bill.dueDate < state.settings.periodEnd);
  const overdueTotal = overdueBills.reduce((sum, bill) => sum + billBalance(state, bill), 0);
  const dueSoonBills = outstandingBills.filter(
    (bill) => bill.dueDate >= state.settings.periodEnd && bill.dueDate <= addDays(state.settings.periodEnd, 30),
  );
  const dueSoonTotal = dueSoonBills.reduce((sum, bill) => sum + billBalance(state, bill), 0);
  const paidYtd = state.journals
    .filter(
      (journal) =>
        journal.kind === "bill-payment" &&
        journal.status === "posted" &&
        journal.date >= state.settings.periodStart &&
        journal.date <= state.settings.periodEnd,
    )
    .reduce((sum, journal) => sum + journal.lines.filter((line) => line.accountCode === AP_ACCOUNT_CODE).reduce((inner, line) => inner + line.debit, 0), 0);
  const apControl = -drMinusCr(state.journals, { accountCode: AP_ACCOUNT_CODE, to: state.settings.periodEnd });
  const ties = Math.abs(apControl - totalPayable) < 0.01;

  const counts = useMemo(
    () => ({
      all: state.bills.length,
      outstanding: outstandingBills.length,
      overdue: overdueBills.length,
      paid: state.bills.length - outstandingBills.length,
    }),
    [state.bills.length, outstandingBills.length, overdueBills.length],
  );

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const setNewOpen = (open: boolean) => {
    const next = new URLSearchParams(params);
    if (open) next.set("new", "1");
    else next.delete("new");
    setParams(next, { replace: true });
  };

  const exportCsv = () => {
    if (rows.length === 0) {
      toast.error("There is nothing to export in this view.");
      return;
    }
    downloadCsv(
      "sahad-bills-november-2026",
      ["Bill", "Supplier", "Description", "Issue date", "Due date", "Total (NGN)", "Paid (NGN)", "Balance (NGN)", "Status"],
      rows.map((bill) => [
        bill.number,
        supplierName(bill.supplierId),
        bill.description,
        bill.issueDate,
        bill.dueDate,
        bill.amount,
        billPaidAmount(state, bill.id),
        billBalance(state, bill),
        billStatus(state, bill),
      ]),
    );
    toast.success(`Exported ${rows.length} bills`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Expenses & bills · Accounts payable"
        title={
          <>
            Bills<span className="title-dot">.</span>
          </>
        }
        subtitle="Supplier bills accrue to Accounts Payable (2115). Paying a bill settles the liability — the expense is already in the ledger."
        actions={
          <>
            <button type="button" className="btn btn--outline btn--md" onClick={exportCsv}>
              <FileText size={16} /> Export
            </button>
            <button type="button" className="btn btn--primary btn--md" onClick={() => setNewOpen(true)}>
              <Plus size={16} /> New bill
            </button>
          </>
        }
      />

      <div className="metric-tiles">
        <div className="metric-tile metric-tile--primary">
          <div className="metric-tile__head">
            <span className="metric-tile__icon">
              <FileText size={18} />
            </span>
            <span>Accounts payable</span>
          </div>
          <strong title={naira(totalPayable)}>{nairaShort(totalPayable)}</strong>
          <small>{outstandingBills.length} outstanding supplier bills</small>
        </div>
        <div className="metric-tile metric-tile--danger">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <AlertCircle size={17} />
            </span>
            <span>Overdue</span>
          </div>
          <strong>{nairaShort(overdueTotal)}</strong>
          <small>{overdueBills.length} bill{overdueBills.length === 1 ? "" : "s"} past due at 30 November</small>
        </div>
        <div className="metric-tile metric-tile--gold">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <CalendarClock size={17} />
            </span>
            <span>Due within 30 days</span>
          </div>
          <strong>{nairaShort(dueSoonTotal)}</strong>
          <small>{dueSoonBills.length} bill{dueSoonBills.length === 1 ? "" : "s"} due in December</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Wallet size={17} />
            </span>
            <span>Payments against bills · YTD</span>
          </div>
          <strong>{nairaShort(paidYtd)}</strong>
          <small>Settlement journals posted through Accounts Payable in {state.settings.fiscalYear}</small>
        </div>
      </div>

      <Card padded={false} className="bills-card">
        <div className="register-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="Filter bills">
            {(["all", "outstanding", "overdue", "paid"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={filter === item}
                className={cls("filter-tab", filter === item && "is-active")}
                onClick={() => setFilter(item)}
              >
                {item === "all" ? "All bills" : item === "outstanding" ? "Outstanding" : item === "overdue" ? "Overdue" : "Paid"}
                <span>{counts[item]}</span>
              </button>
            ))}
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search bills, suppliers…" />
        </div>
        {pageRows.length === 0 ? (
          <div className="blank-table">
            <h3>No bills match this view</h3>
            <p>Try a different status or clear the search.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table bills-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Bill</th>
                    <th>Due date</th>
                    <th className="num">Total</th>
                    <th className="num">Balance</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((bill) => {
                    const balance = billBalance(state, bill);
                    const status = billStatus(state, bill);
                    const paid = billPaidAmount(state, bill.id);
                    return (
                      <tr
                        key={bill.id}
                        className="row-link"
                        onClick={() => setSelectedBillId(bill.id)}
                        tabIndex={0}
                        onKeyDown={(event) => event.key === "Enter" && setSelectedBillId(bill.id)}
                      >
                        <td>
                          <div className="supplier-cell">
                            <span className="supplier-avatar">{supplierName(bill.supplierId).slice(0, 2).toUpperCase()}</span>
                            <span>
                              <strong>{supplierName(bill.supplierId)}</strong>
                              <small>{accounts.get(bill.accountCode)?.name}</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="journal-no-cell">
                            <span className="journal-number">{bill.number}</span>
                            <small title={bill.description}>{bill.description}</small>
                          </div>
                        </td>
                        <td className="cell-nowrap">
                          <span className={cls(status === "Overdue" && "text-danger")}>{formatDate(bill.dueDate)}</span>
                          {paid > 0 && paid < bill.amount && <small className="cell-subtext">{nairaShort(paid)} paid</small>}
                        </td>
                        <td className="num">{naira(bill.amount)}</td>
                        <td className="num">
                          <strong>{balance < 0.005 ? <span className="muted">₦0</span> : naira(balance)}</strong>
                        </td>
                        <td>
                          <BillStatusBadge status={status} />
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
              <Pagination page={safePage} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} label="bills" />
            </div>
          </>
        )}
      </Card>
      <p className="page-footnote">
        <strong className={ties ? "text-green" : "text-danger"}>{ties ? "Tied out" : "Out of tie"}:</strong>{" "}
        {naira(totalPayable)} of bill balances {ties ? "agrees with" : "does not agree with"} the Accounts Payable control
        account (2115) at {naira(apControl)}.
      </p>

      <NewBillModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(bill) => {
          setNewOpen(false);
          setSelectedBillId(bill.id);
        }}
      />
      <PaymentModal bill={paymentBill} open={Boolean(paymentBill)} onClose={() => setPaymentBillId(null)} />
      <Drawer
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBillId(null)}
        title={selectedBill?.number ?? "Bill"}
        subtitle={selectedBill ? supplierName(selectedBill.supplierId) : undefined}
        footer={
          selectedBill ? (
            <div className="drawer__footer-actions drawer__footer-actions--two">
              <Link to={`/journals/${selectedBill.journalId}`} className="btn btn--outline btn--md">
                <FileText size={15} /> Accrual journal
              </Link>
              {billBalance(state, selectedBill) > 0.005 ? (
                <button type="button" className="btn btn--primary btn--md" onClick={() => setPaymentBillId(selectedBill.id)}>
                  <Wallet size={15} /> Record payment
                </button>
              ) : (
                <span className="btn btn--soft btn--md" aria-disabled="true">
                  Paid in full
                </span>
              )}
            </div>
          ) : undefined
        }
      >
        {selectedBill && (
          <>
            <div className="bill-drawer__top">
              <BillStatusBadge status={billStatus(state, selectedBill)} />
              <h3>{selectedBill.description}</h3>
              <span>{formatDate(selectedBill.issueDate, { month: "long" })} · due {formatDate(selectedBill.dueDate)}</span>
            </div>
            <div className="bill-drawer__amounts">
              <div>
                <span>Bill total</span>
                <strong>{naira(selectedBill.amount)}</strong>
              </div>
              <div>
                <span>Paid</span>
                <strong>{naira(billPaidAmount(state, selectedBill.id))}</strong>
              </div>
              <div className="bill-drawer__balance">
                <span>Balance due</span>
                <strong>{naira(billBalance(state, selectedBill))}</strong>
              </div>
            </div>
            <div className="account-drawer__meta">
              <p>
                <span>Expense account</span>
                <strong>
                  {selectedBill.accountCode} · {accounts.get(selectedBill.accountCode)?.name}
                </strong>
              </p>
              <p>
                <span>Supplier</span>
                <strong>{supplierName(selectedBill.supplierId)}</strong>
              </p>
              <p>
                <span>Accrual journal</span>
                <strong>{state.journals.find((journal) => journal.id === selectedBill.journalId)?.number ?? "—"}</strong>
              </p>
            </div>
            <div className="drawer-section-heading">
              <h3>Payment history</h3>
              <span>{billPayments(state, selectedBill.id).length} payment{billPayments(state, selectedBill.id).length === 1 ? "" : "s"}</span>
            </div>
            {billPayments(state, selectedBill.id).length === 0 ? (
              <p className="drawer-empty">No payments yet. The full bill remains in Accounts Payable.</p>
            ) : (
              <div className="account-movements">
                {billPayments(state, selectedBill.id).map((journal) => {
                  const amount = journal.lines.filter((line) => line.accountCode === AP_ACCOUNT_CODE).reduce((sum, line) => sum + line.debit, 0);
                  return (
                    <Link key={journal.id} to={`/journals/${journal.id}`} className="account-movement">
                      <span className="account-movement__date">{formatDate(journal.date, { year: false })}</span>
                      <span className="account-movement__copy">
                        <strong>{journal.memo}</strong>
                        <small>{journal.number} · {journal.reference}</small>
                      </span>
                      <span className="account-movement__amount is-credit">{naira(amount)}</span>
                      <ArrowRight size={14} />
                    </Link>
                  );
                })}
              </div>
            )}
            <div className="bill-drawer__note">
              <FileText size={15} />
              Entered {formatDate(selectedBill.issueDate)} · {billBalance(state, selectedBill) > 0 ? "Accrued to Accounts Payable" : "Settled in full"}
            </div>
          </>
        )}
      </Drawer>
    </>
  );
}
