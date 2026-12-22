import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Plus,
  Receipt,
  Save,
  Send,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import type { Journal, JournalInput, JournalKind } from "../types";
import { formatMoneyInput, parseMoney, naira } from "../lib/format";
import { AccountSelect, Button, Card, Field, Input, Textarea } from "../components/ui";

interface EditableLine {
  id: string;
  accountCode: string;
  description: string;
  debit: string;
  credit: string;
}

function lineId(): string {
  return `draft-${Math.random().toString(36).slice(2, 10)}`;
}

function initialLines(existing: Journal | undefined, template: string | null): EditableLine[] {
  if (existing) {
    return existing.lines.map((line) => ({
      id: line.id,
      accountCode: line.accountCode,
      description: line.description,
      debit: line.debit ? formatMoneyInput(line.debit) : "",
      credit: line.credit ? formatMoneyInput(line.credit) : "",
    }));
  }
  if (template === "receipt") {
    return [
      { id: lineId(), accountCode: "1102", description: "Collections received", debit: "", credit: "" },
      { id: lineId(), accountCode: "4110", description: "Patient service revenue", debit: "", credit: "" },
    ];
  }
  if (template === "expense") {
    return [
      { id: lineId(), accountCode: "5000", description: "Expense incurred", debit: "", credit: "" },
      { id: lineId(), accountCode: "1102", description: "Paid from bank", debit: "", credit: "" },
    ];
  }
  return [
    { id: lineId(), accountCode: "", description: "", debit: "", credit: "" },
    { id: lineId(), accountCode: "", description: "", debit: "", credit: "" },
  ];
}

function templateKind(template: string | null): JournalKind {
  if (template === "receipt") return "receipt";
  if (template === "expense") return "expense";
  return "general";
}

export function JournalComposerPage() {
  const { state } = useApp();
  const { id } = useParams();
  const [params] = useSearchParams();
  const existing = id ? state.journals.find((journal) => journal.id === id) : undefined;
  if (id && (!existing || existing.status !== "draft")) {
    return <Navigate to={existing ? `/journals/${existing.id}` : "/journals"} replace />;
  }
  const template = params.get("template");
  return (
    <ComposerForm
      key={existing?.id ?? `new-${template ?? "general"}`}
      existing={existing}
      template={template}
    />
  );
}

function ComposerForm({
  existing,
  template,
}: {
  existing?: Journal;
  template: string | null;
}) {
  const { state, user, createJournal, updateJournal } = useApp();
  const navigate = useNavigate();
  const [date, setDate] = useState(existing?.date ?? state.settings.periodEnd);
  const [reference, setReference] = useState(existing?.reference === "—" ? "" : existing?.reference ?? "");
  const [memo, setMemo] = useState(existing?.memo ?? "");
  const [kind] = useState<JournalKind>(existing?.kind ?? templateKind(template));
  const [lines, setLines] = useState<EditableLine[]>(() => initialLines(existing, template));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const templateCopy =
    kind === "receipt"
      ? {
          label: "Receipt",
          title: "Record a collection",
          description: "Debit the bank account that received the money and credit the right revenue head.",
          icon: Receipt,
          tone: "green",
        }
      : kind === "expense"
        ? {
            label: "Expense",
            title: "Record a payment",
            description: "Debit the expense account and credit the bank account that paid it.",
            icon: Wallet,
            tone: "gold",
          }
        : {
            label: "General journal",
            title: "Start from a blank entry",
            description: "Use for adjustments, accruals, transfers and anything the templates don’t cover.",
            icon: BookOpen,
            tone: "navy",
          };
  const TemplateIcon = templateCopy.icon;

  const amounts = useMemo(() => {
    const debit = lines.reduce((sum, line) => sum + (Number.isFinite(parseMoney(line.debit)) ? parseMoney(line.debit) : 0), 0);
    const credit = lines.reduce((sum, line) => sum + (Number.isFinite(parseMoney(line.credit)) ? parseMoney(line.credit) : 0), 0);
    return { debit, credit, diff: debit - credit };
  }, [lines]);
  const isBalanced = Math.abs(amounts.diff) < 0.005 && amounts.debit > 0;

  const updateLine = (lineIdValue: string, patch: Partial<EditableLine>) => {
    setLines((current) => current.map((line) => (line.id === lineIdValue ? { ...line, ...patch } : line)));
    if (errors.lines) setErrors((current) => ({ ...current, lines: "" }));
  };
  const addLine = () => {
    setLines((current) => [
      ...current,
      { id: lineId(), accountCode: "", description: "", debit: "", credit: "" },
    ]);
  };
  const removeLine = (lineIdValue: string) => {
    setLines((current) => (current.length <= 2 ? current : current.filter((line) => line.id !== lineIdValue)));
  };

  const sanitizeMoney = (value: string) => value.replace(/[^\d.,]/g, "");

  const balanceEntry = () => {
    if (Math.abs(amounts.diff) < 0.005) {
      toast.info("This entry already balances.");
      return;
    }
    const diff = Math.round(amounts.diff * 100) / 100;
    const side: "debit" | "credit" = diff > 0 ? "credit" : "debit";
    const opposite: "debit" | "credit" = diff > 0 ? "debit" : "credit";
    const value = formatMoneyInput(Math.abs(diff));
    const target = lines.find(
      (line) =>
        line.accountCode &&
        parseMoney(line[side]) === 0 &&
        parseMoney(line[opposite]) === 0,
    );
    if (target) {
      updateLine(target.id, { [side]: value });
      return;
    }
    setLines((current) => [
      ...current,
      {
        id: lineId(),
        accountCode: "",
        description: "Balancing line",
        debit: side === "debit" ? value : "",
        credit: side === "credit" ? value : "",
      },
    ]);
    toast.info("Added a balancing line — choose its account.");
  };

  const validate = (): { input?: JournalInput; error?: string; fieldErrors?: Record<string, string> } => {
    const fieldErrors: Record<string, string> = {};
    if (!date) fieldErrors.date = "Choose a journal date.";
    else if (date < state.settings.periodStart || date > state.settings.periodEnd) {
      fieldErrors.date = `Date must be inside the open period (1 Jan – 30 Nov ${state.settings.fiscalYear}).`;
    }
    if (!memo.trim()) fieldErrors.memo = "Add a short description for this journal.";
    const usefulLines = lines.filter(
      (line) => line.accountCode || line.description.trim() || line.debit || line.credit,
    );
    if (usefulLines.length < 2) {
      return { fieldErrors, error: "A journal needs at least two lines." };
    }
    for (let index = 0; index < usefulLines.length; index += 1) {
      const line = usefulLines[index];
      if (!line) continue;
      if (!line.accountCode) {
        return { fieldErrors, error: `Choose an account on line ${index + 1}.` };
      }
      const debit = parseMoney(line.debit);
      const credit = parseMoney(line.credit);
      if (!Number.isFinite(debit) || !Number.isFinite(credit)) {
        return { fieldErrors, error: `Enter a valid amount on line ${index + 1}.` };
      }
      if (debit < 0 || credit < 0) {
        return { fieldErrors, error: `Amounts cannot be negative on line ${index + 1}.` };
      }
      if (debit > 0 && credit > 0) {
        return { fieldErrors, error: `Line ${index + 1} has both a debit and a credit.` };
      }
      if (debit === 0 && credit === 0) {
        return { fieldErrors, error: `Line ${index + 1} needs a debit or a credit.` };
      }
    }
    if (Math.abs(amounts.diff) > 0.005) {
      return {
        fieldErrors,
        error: `Debits and credits differ by ${naira(Math.abs(amounts.diff), { decimals: true })}. Use “Balance entry” or adjust a line.`,
      };
    }
    if (amounts.debit <= 0) {
      return { fieldErrors, error: "Journal total must be greater than zero." };
    }
    if (Object.keys(fieldErrors).length > 0) {
      return { fieldErrors, error: "Check the highlighted fields before saving." };
    }
    return {
      input: {
        date,
        reference,
        memo,
        kind,
        lines: lines.map((line) => ({
          accountCode: line.accountCode,
          description: line.description,
          debit: parseMoney(line.debit) || 0,
          credit: parseMoney(line.credit) || 0,
        })),
      },
    };
  };

  const submit = (post: boolean) => {
    setFormError(null);
    const result = validate();
    setErrors(result.fieldErrors ?? {});
    if (!result.input) {
      const message = result.error ?? "Check the journal and try again.";
      setFormError(message);
      toast.error(message);
      return;
    }
    const input = result.input;
    setSubmitting(true);
    window.setTimeout(() => {
      const response = existing
        ? updateJournal(existing.id, input, post)
        : createJournal(input, post);
      setSubmitting(false);
      if (!response.ok) {
        setFormError(response.error);
        toast.error(response.error);
        return;
      }
      toast.success(post ? "Journal posted to the ledger" : existing ? "Draft updated" : "Draft saved");
      navigate(`/journals/${response.data.id}`);
    }, 220);
  };

  const title = existing ? `Edit ${existing.number}` : templateCopy.title;
  const subtitle = existing
    ? "This journal is still a draft. Nothing reaches the ledger until you post it."
    : kind === "general"
      ? "A balanced journal is the only thing the ledger needs. Reference is optional; description is not."
      : templateCopy.description;

  return (
    <>
      <Link to="/journals" className="back-link">
        <ArrowLeft size={15} /> Back to journal entries
      </Link>
      <div className="composer-title-row">
        <div>
          <p className="eyebrow">Accounting · Journal entry</p>
          <h1 className="page-title">{existing ? title : "New journal entry."}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <span className={`template-pill template-pill--${templateCopy.tone}`}>
          <TemplateIcon size={15} /> {existing ? "Draft journal" : templateCopy.label}
        </span>
      </div>

      <div className="composer-grid">
        <div className="composer-main">
          <Card>
            <div className="card-heading card-heading--tight">
              <div>
                <p className="eyebrow">01 · Entry details</p>
                <h2>The essentials</h2>
              </div>
              <span className="card-heading__meta">
                {existing ? existing.number : "Number assigned on save"}
              </span>
            </div>
            <div className="form-grid form-grid--three">
              <Field label="Journal date" required error={errors.date}>
                <Input
                  type="date"
                  value={date}
                  min={state.settings.periodStart}
                  max={state.settings.periodEnd}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setErrors((current) => ({ ...current, date: "" }));
                  }}
                />
              </Field>
              <Field label="Reference" hint="Optional — payment ref, bill no. and so on.">
                <Input
                  value={reference}
                  placeholder="e.g. BPM-20261128"
                  onChange={(event) => setReference(event.target.value)}
                  maxLength={40}
                />
              </Field>
              <Field label="Open period">
                <div className="input input--static">
                  1 Jan – 30 Nov {state.settings.fiscalYear}
                </div>
              </Field>
            </div>
            <Field label="Description" required error={errors.memo} className="field--spaced">
              <Textarea
                rows={2}
                value={memo}
                placeholder="What is this journal for?"
                onChange={(event) => {
                  setMemo(event.target.value);
                  setErrors((current) => ({ ...current, memo: "" }));
                }}
                maxLength={220}
              />
            </Field>
          </Card>

          <Card padded={false} className="line-card">
            <div className="line-card__head">
              <div>
                <p className="eyebrow">02 · Journal lines</p>
                <h2>Debits and credits</h2>
              </div>
              <button type="button" className="btn btn--soft btn--sm" onClick={addLine}>
                <Plus size={15} /> Add line
              </button>
            </div>
            <div className="line-editor">
              <div className="line-editor__labels" aria-hidden="true">
                <span>#</span>
                <span>Account</span>
                <span>Line description</span>
                <span>Debit (₦)</span>
                <span>Credit (₦)</span>
                <span />
              </div>
              {lines.map((line, index) => (
                <div className="line-editor__row" key={line.id}>
                  <span className="line-editor__num">{String(index + 1).padStart(2, "0")}</span>
                  <div className="line-editor__account">
                    <span className="line-editor__mobile-label">Account</span>
                    <AccountSelect
                      accounts={state.accounts}
                      value={line.accountCode}
                      onChange={(accountCode) => updateLine(line.id, { accountCode })}
                      placeholder="Choose account"
                      ariaLabel={`Line ${index + 1} account`}
                    />
                  </div>
                  <div className="line-editor__desc">
                    <span className="line-editor__mobile-label">Line description</span>
                    <Input
                      value={line.description}
                      placeholder="Optional note for this line"
                      aria-label={`Line ${index + 1} description`}
                      onChange={(event) => updateLine(line.id, { description: event.target.value })}
                    />
                  </div>
                  <div className="line-editor__amount">
                    <span className="line-editor__mobile-label">Debit (₦)</span>
                    <div className="money-input">
                      <span>₦</span>
                      <input
                        className="input input--money"
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Line ${index + 1} debit`}
                        value={line.debit}
                        onChange={(event) =>
                          updateLine(line.id, {
                            debit: sanitizeMoney(event.target.value),
                            ...(parseMoney(event.target.value) > 0 ? { credit: "" } : {}),
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="line-editor__amount">
                    <span className="line-editor__mobile-label">Credit (₦)</span>
                    <div className="money-input">
                      <span>₦</span>
                      <input
                        className="input input--money"
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Line ${index + 1} credit`}
                        value={line.credit}
                        onChange={(event) =>
                          updateLine(line.id, {
                            credit: sanitizeMoney(event.target.value),
                            ...(parseMoney(event.target.value) > 0 ? { debit: "" } : {}),
                          })
                        }
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="line-delete"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length <= 2}
                    aria-label={`Remove line ${index + 1}`}
                    title={lines.length <= 2 ? "A journal needs at least two lines" : "Remove line"}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <div className="line-editor__foot">
                <button type="button" className="text-link text-link--button" onClick={addLine}>
                  <Plus size={14} /> Add another line
                </button>
                <div className="line-editor__totals">
                  <span>
                    Debits <strong>{naira(amounts.debit, { decimals: true })}</strong>
                  </span>
                  <span>
                    Credits <strong>{naira(amounts.credit, { decimals: true })}</strong>
                  </span>
                </div>
              </div>
            </div>
          </Card>
          <p className="composer-note">
            <CheckCircle2 size={14} /> Each line takes either a debit or a credit. The entry is posted only when both
            columns agree.
          </p>
        </div>

        <aside className="composer-side">
          <Card className="balance-card">
            <p className="eyebrow">Entry check</p>
            <div className={`balance-state ${isBalanced ? "is-balanced" : "is-open"}`}>
              <span className="balance-state__icon">
                {isBalanced ? <CheckCircle2 size={21} /> : <AlertCircle size={21} />}
              </span>
              <div>
                <strong>{isBalanced ? "Balanced and ready" : amounts.debit === 0 && amounts.credit === 0 ? "Waiting for amounts" : "Not balanced yet"}</strong>
                <small>
                  {isBalanced
                    ? "Debits equal credits."
                    : Math.abs(amounts.diff) < 0.005
                      ? "Add an amount to bring this entry to life."
                      : `Out by ${naira(Math.abs(amounts.diff), { decimals: true })}`}
                </small>
              </div>
            </div>
            <dl className="balance-breakdown">
              <div>
                <dt>Total debits</dt>
                <dd>{naira(amounts.debit, { decimals: true })}</dd>
              </div>
              <div>
                <dt>Total credits</dt>
                <dd>{naira(amounts.credit, { decimals: true })}</dd>
              </div>
              <div className="balance-breakdown__diff">
                <dt>Difference</dt>
                <dd>{Math.abs(amounts.diff) < 0.005 ? "₦0.00" : naira(Math.abs(amounts.diff), { decimals: true })}</dd>
              </div>
            </dl>
            {!isBalanced && Math.abs(amounts.diff) >= 0.005 && (
              <button type="button" className="btn btn--soft btn--sm balance-card__auto" onClick={balanceEntry}>
                <Plus size={14} /> Balance entry for me
              </button>
            )}
            {formError && (
              <div className="form-alert form-alert--compact" role="alert">
                {formError}
              </div>
            )}
            <div className="balance-actions">
              <Button
                variant="primary"
                size="lg"
                className="btn--full"
                onClick={() => submit(true)}
                disabled={submitting || !isBalanced}
              >
                <Send size={16} /> {submitting ? "Saving…" : "Post journal"}
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="btn--full"
                onClick={() => submit(false)}
                disabled={submitting || (amounts.debit === 0 && amounts.credit === 0)}
              >
                <Save size={16} /> {existing ? "Update draft" : "Save as draft"}
              </Button>
            </div>
            <p className="balance-card__foot">
              Posting as <strong>{user?.name ?? "Adaeze Okafor"}</strong>
              <span>·</span>
              {state.settings.periodLabel}
            </p>
          </Card>

          <Card className="composer-help">
            <div className="composer-help__icon">
              <TemplateIcon size={18} />
            </div>
            <div>
              <h3>{templateCopy.title}</h3>
              <p>{templateCopy.description}</p>
            </div>
          </Card>

          <div className="composer-tips">
            <p>
              <strong>Draft</strong> keeps the entry out of reports and account balances.
            </p>
            <p>
              <strong>Post</strong> updates the ledger instantly. Posted entries can be reversed, never deleted.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
