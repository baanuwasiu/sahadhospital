import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import {
  JOURNAL_KIND_LABEL,
  accountMap,
  canReverseJournal,
  isPosted,
  journalAmount,
  journalIsBalanced,
  journalTouchesBank,
} from "../lib/accounting";
import { cls, formatDate, formatDateTime, naira } from "../lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  StatusBadge,
  Textarea,
} from "../components/ui";

export function JournalDetailPage() {
  const { state, postDraft, deleteDraft, reverseJournal } = useApp();
  const { id } = useParams();
  const navigate = useNavigate();
  const journal = state.journals.find((item) => item.id === id);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reverseDate, setReverseDate] = useState(state.settings.periodEnd);
  const [reverseMemo, setReverseMemo] = useState("");
  const [reverseError, setReverseError] = useState("");

  if (!journal) {
    return (
      <Card>
        <EmptyState
          title="Journal not found"
          description="It may have been deleted, or the link is no longer valid."
          action={
            <Link to="/journals" className="btn btn--primary btn--sm">
              Back to journal entries
            </Link>
          }
        />
      </Card>
    );
  }

  const accounts = accountMap(state.accounts);
  const contact = state.contacts.find((item) => item.id === journal.contactId);
  const bill = state.bills.find((item) => item.id === journal.billId);
  const reversal = state.journals.find((item) => item.id === journal.reversedBy);
  const original = journal.reversalOf
    ? state.journals.find((item) => item.id === journal.reversalOf)
    : undefined;
  const balanced = journalIsBalanced(journal);
  const canReverse = canReverseJournal(journal);
  const linkedToBill = journal.kind === "bill" || journal.kind === "bill-payment";
  const editable = journal.status === "draft";

  const post = () => {
    const result = postDraft(journal.id);
    if (!result.ok) toast.error(result.error);
    else toast.success(`${journal.number} posted to the ledger`);
  };

  const confirmDelete = () => {
    const result = deleteDraft(journal.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Draft deleted");
    navigate("/journals");
  };

  const openReverse = () => {
    setReverseDate(state.settings.periodEnd);
    setReverseMemo(`Reversal of ${journal.number} — ${journal.memo}`);
    setReverseError("");
    setReverseOpen(true);
  };

  const confirmReverse = () => {
    if (!reverseMemo.trim()) {
      setReverseError("Add a short reason for the reversal.");
      return;
    }
    const result = reverseJournal(journal.id, reverseDate, reverseMemo);
    if (!result.ok) {
      setReverseError(result.error);
      return;
    }
    setReverseOpen(false);
    toast.success(`Reversal posted as ${result.data.number}`);
  };

  const firstAccount = journal.lines.find((line) => line.debit > 0)?.accountCode ?? journal.lines[0]?.accountCode ?? "";

  return (
    <>
      <Link to="/journals" className="back-link no-print">
        <ArrowLeft size={15} /> Back to journal entries
      </Link>
      <div className="detail-title-row">
        <div>
          <div className="detail-title-row__badges">
            <Badge tone={journal.kind === "receipt" ? "green" : journal.kind === "payroll" ? "blue" : "neutral"}>
              {JOURNAL_KIND_LABEL[journal.kind]}
            </Badge>
            <StatusBadge status={journal.status} />
          </div>
          <h1 className="page-title page-title--mono">{journal.number}</h1>
          <p className="page-subtitle page-subtitle--wide">{journal.memo}</p>
        </div>
        <div className="detail-title-row__actions no-print">
          <Button variant="outline" size="md" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </Button>
          {editable && (
            <>
              <Button variant="outline" size="md" onClick={() => setDeleteOpen(true)}>
                <Trash2 size={15} /> Delete
              </Button>
              <Link to={`/journals/${journal.id}/edit`} className="btn btn--outline btn--md">
                <Pencil size={15} /> Edit draft
              </Link>
              <Button size="md" onClick={post}>
                <Send size={15} /> Post journal
              </Button>
            </>
          )}
          {canReverse && (
            <Button variant="outline" size="md" onClick={openReverse}>
              <RotateCcw size={15} /> Reverse journal
            </Button>
          )}
          {linkedToBill && bill && (
            <Link to="/bills" className="btn btn--outline btn--md">
              <FileText size={15} /> Open bill
            </Link>
          )}
        </div>
      </div>

      <div className="journal-detail-grid">
        <div className="journal-detail-main">
          <article className="journal-paper">
            <div className="print-only journal-print-head">
              <p>SAHAD HOSPITALS LTD</p>
              <span>Journal voucher · {journal.number}</span>
            </div>
            <div className="journal-paper__head">
              <div>
                <p className="eyebrow">Journal voucher</p>
                <h2>{journal.memo}</h2>
              </div>
              <span className="journal-paper__amount">{naira(journalAmount(journal), { decimals: true })}</span>
            </div>
            <div className="journal-paper__meta">
              <div>
                <span>Date</span>
                <strong>{formatDate(journal.date, { month: "long" })}</strong>
              </div>
              <div>
                <span>Reference</span>
                <strong>{journal.reference}</strong>
              </div>
              <div>
                <span>Journal number</span>
                <strong>{journal.number}</strong>
              </div>
              <div>
                <span>Source</span>
                <strong>{JOURNAL_KIND_LABEL[journal.kind]}</strong>
              </div>
            </div>

            <div className="journal-lines-wrap">
              <table className="journal-lines">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Description</th>
                    <th className="num">Debit</th>
                    <th className="num">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {journal.lines.map((line) => {
                    const account = accounts.get(line.accountCode);
                    return (
                      <tr key={line.id}>
                        <td>
                          <div className="journal-account">
                            <span className="account-code">{line.accountCode}</span>
                            <span>
                              <strong>{account?.name ?? "Unknown account"}</strong>
                              <small>{account?.type}</small>
                            </span>
                          </div>
                        </td>
                        <td className="journal-line-desc">{line.description || <span className="muted">No line note</span>}</td>
                        <td className="num">
                          {line.debit > 0 ? <strong>{naira(line.debit, { decimals: true })}</strong> : <span className="muted">—</span>}
                        </td>
                        <td className="num">
                          {line.credit > 0 ? <strong>{naira(line.credit, { decimals: true })}</strong> : <span className="muted">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>
                      <span className={cls("journal-balance-note", balanced ? "is-balanced" : "is-off")}>
                        {balanced ? <CheckCircle2 size={15} /> : null}
                        {balanced ? "Debits equal credits" : "Entry does not balance"}
                      </span>
                    </td>
                    <td className="num">{naira(journal.lines.reduce((sum, line) => sum + line.debit, 0), { decimals: true })}</td>
                    <td className="num">{naira(journal.lines.reduce((sum, line) => sum + line.credit, 0), { decimals: true })}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="journal-paper__foot">
              <span>Sahad Hospitals Ltd · Financial ledger</span>
              <span>Prepared in Naira (NGN)</span>
            </div>
          </article>

          {journal.status === "reversed" && reversal && (
            <div className="inline-notice inline-notice--neutral">
              <RotateCcw size={17} />
              <div>
                <strong>This journal has been reversed by {reversal.number}</strong>
                <p>
                  Both entries remain in the ledger and net to zero.{" "}
                  <Link to={`/journals/${reversal.id}`} className="text-link">
                    Open the reversal <ArrowRight size={13} />
                  </Link>
                </p>
              </div>
            </div>
          )}
          {journal.kind === "reversal" && original && (
            <div className="inline-notice inline-notice--neutral">
              <RotateCcw size={17} />
              <div>
                <strong>Reversal of {original.number}</strong>
                <p>
                  The original was {original.memo}.{" "}
                  <Link to={`/journals/${original.id}`} className="text-link">
                    View original <ArrowRight size={13} />
                  </Link>
                </p>
              </div>
            </div>
          )}
          {journal.status === "draft" && (
            <div className="inline-notice inline-notice--amber">
              <Clock3 size={17} />
              <div>
                <strong>This entry is still a draft</strong>
                <p>It doesn’t affect account balances, reports or cash until you post it.</p>
              </div>
            </div>
          )}
        </div>

        <aside className="journal-detail-side">
          <Card>
            <p className="eyebrow">Details</p>
            <h2 className="side-card-title">Journal record</h2>
            <dl className="detail-list">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={journal.status} />
                </dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{formatDate(journal.date, { month: "long" })}</dd>
              </div>
              <div>
                <dt>Reference</dt>
                <dd className="mono">{journal.reference}</dd>
              </div>
              {contact && (
                <div>
                  <dt>{contact.kind === "customer" ? "Customer" : "Supplier"}</dt>
                  <dd>{contact.name}</dd>
                </div>
              )}
              {bill && (
                <div>
                  <dt>Linked bill</dt>
                  <dd>{bill.number}</dd>
                </div>
              )}
              <div>
                <dt>Created by</dt>
                <dd>
                  {journal.createdBy}
                  <small>{formatDateTime(journal.createdAt)}</small>
                </dd>
              </div>
              <div>
                <dt>{journal.postedBy ? "Posted by" : "Posting"}</dt>
                <dd>
                  {journal.postedBy ?? "Not yet posted"}
                  {journal.postedAt && <small>{formatDateTime(journal.postedAt)}</small>}
                </dd>
              </div>
              {journalTouchesBank(journal) && isPosted(journal) && (
                <div>
                  <dt>Bank clearing</dt>
                  <dd>
                    <Badge tone={journal.cleared ? "green" : "amber"} dot>
                      {journal.cleared ? "Cleared" : "Not yet cleared"}
                    </Badge>
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          <Card>
            <p className="eyebrow">Audit trail</p>
            <h2 className="side-card-title">Entry timeline</h2>
            <div className="timeline">
              <div className="timeline__item is-done">
                <span className="timeline__dot" />
                <div>
                  <strong>Created</strong>
                  <p>{journal.createdBy}</p>
                  <small>{formatDateTime(journal.createdAt)}</small>
                </div>
              </div>
              <div className={cls("timeline__item", journal.postedAt ? "is-done" : "is-pending")}>
                <span className="timeline__dot" />
                <div>
                  <strong>{journal.postedAt ? "Posted to ledger" : "Posting pending"}</strong>
                  <p>{journal.postedBy ?? "Draft only — no ledger impact"}</p>
                  {journal.postedAt && <small>{formatDateTime(journal.postedAt)}</small>}
                </div>
              </div>
              {(journal.status === "reversed" || journal.kind === "reversal") && (
                <div className="timeline__item is-done timeline__item--warm">
                  <span className="timeline__dot" />
                  <div>
                    <strong>{journal.kind === "reversal" ? "Reversal posted" : "Reversed"}</strong>
                    <p>{journal.kind === "reversal" ? `Reverses ${original?.number ?? "original entry"}` : `Offset by ${reversal?.number ?? "reversal"}`}</p>
                    {journal.kind === "reversal" && <small>{formatDateTime(journal.postedAt)}</small>}
                  </div>
                </div>
              )}
            </div>
            <Link
              to={`/reports?type=gl&account=${firstAccount}`}
              className="text-link card-footer-link"
            >
              View account in general ledger <ArrowRight size={14} />
            </Link>
          </Card>
        </aside>
      </div>

      <Modal
        open={reverseOpen}
        onClose={() => setReverseOpen(false)}
        title={`Reverse ${journal.number}?`}
        subtitle="A new posted journal swaps the debits and credits. The original stays in the audit trail."
        footer={
          <>
            <Button variant="outline" onClick={() => setReverseOpen(false)}>
              Keep journal unchanged
            </Button>
            <Button variant="danger" onClick={confirmReverse}>
              <RotateCcw size={15} /> Post reversal
            </Button>
          </>
        }
      >
        <div className="form-stack">
          <Field label="Reversal date" required>
            <Input
              type="date"
              value={reverseDate}
              min={state.settings.periodStart}
              max={state.settings.periodEnd}
              onChange={(event) => setReverseDate(event.target.value)}
            />
          </Field>
          <Field label="Reason / description" required error={reverseError}>
            <Textarea
              rows={3}
              value={reverseMemo}
              onChange={(event) => {
                setReverseMemo(event.target.value);
                setReverseError("");
              }}
            />
          </Field>
          <p className="modal-hint">The reversal will use the next REV number and will not be cleared for bank reconciliation.</p>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this draft?"
        subtitle="This cannot be undone."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Keep draft
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              <Trash2 size={15} /> Delete draft
            </Button>
          </>
        }
      >
        <p className="modal-copy">
          {journal.number} is not in the ledger, so deleting it won’t change any balances or reports.
        </p>
      </Modal>
    </>
  );
}
