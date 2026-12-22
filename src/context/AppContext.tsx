import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Account,
  AccountType,
  AppState,
  Bill,
  Contact,
  Employee,
  Journal,
  JournalInput,
  JournalKind,
  JournalLine,
  SessionUser,
} from "../types";
import {
  AP_ACCOUNT_CODE,
  RECONCILABLE_CODES,
  billBalance,
  canReverseJournal,
  dateInPeriod,
  getBankLedgerState,
  isBankCode,
  isReceiptJournal,
  isSpendJournal,
  journalIsBalanced,
  journalTouchesBank,
} from "../lib/accounting";
import { DEMO_PASSWORD, DEMO_USER, generateSeedState } from "../data/seed";
import { naira } from "../lib/format";

const STATE_KEY = "sahad.accounting.state.v1";
const SESSION_KEY = "sahad.accounting.session.v1";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

interface CreateBillInput {
  supplierId: string;
  description: string;
  accountCode: string;
  issueDate: string;
  dueDate: string;
  amount: number;
}

interface PayBillInput {
  billId: string;
  date: string;
  amount: number;
  bankCode: string;
  reference: string;
  memo?: string;
}

interface AddAccountInput {
  code: string;
  name: string;
  type: AccountType;
  detailType: string;
}

interface AddContactInput {
  kind: "customer" | "supplier";
  name: string;
  category: string;
  contactName: string;
  email: string;
  phone: string;
  status?: "active" | "lead";
}

interface AddEmployeeInput {
  name: string;
  role: string;
  department: string;
  grossMonthly: number;
  startDate: string;
}

interface AppContextValue {
  state: AppState;
  user: SessionUser | null;
  login: (email: string, password: string, remember: boolean) => string | null;
  logout: () => void;
  resetDemo: () => void;
  createJournal: (input: JournalInput, post: boolean) => Result<Journal>;
  updateJournal: (id: string, input: JournalInput, post: boolean) => Result<Journal>;
  postDraft: (id: string) => Result<Journal>;
  deleteDraft: (id: string) => Result<undefined>;
  reverseJournal: (id: string, date: string, memo: string) => Result<Journal>;
  addAccount: (input: AddAccountInput) => Result<Account>;
  addContact: (input: AddContactInput) => Result<Contact>;
  addEmployee: (input: AddEmployeeInput) => Result<Employee>;
  createBill: (input: CreateBillInput) => Result<Bill>;
  payBill: (input: PayBillInput) => Result<Journal>;
  toggleCleared: (journalId: string) => Result<Journal>;
  setStatementBalance: (accountCode: string, amount: number) => Result<undefined>;
  completeReconciliation: (accountCode: string) => Result<undefined>;
}

const AppContext = createContext<AppContextValue | null>(null);

function uid(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${random}`;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (
        parsed.version === 1 &&
        Array.isArray(parsed.accounts) &&
        Array.isArray(parsed.journals) &&
        Array.isArray(parsed.bills) &&
        parsed.settings?.periodEnd
      ) {
        return parsed;
      }
    }
  } catch {
    // A corrupt or unavailable store should never block the demo.
  }
  return generateSeedState();
}

function loadSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { email?: string; user?: SessionUser };
    if (parsed.email === DEMO_USER.email && parsed.user) return parsed.user;
  } catch {
    // Ignore malformed session data.
  }
  return null;
}

function persistState(state: AppState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable in private browsing; the in-memory workspace still works.
  }
}

function nextNumber(state: AppState, prefix: string): string {
  const year = state.settings.fiscalYear;
  const base = `${prefix}-${year}-`;
  let highest = 0;
  for (const journal of state.journals) {
    if (journal.number.startsWith(base)) {
      const n = Number(journal.number.slice(base.length));
      if (Number.isFinite(n)) highest = Math.max(highest, n);
    }
  }
  return `${base}${String(highest + 1).padStart(4, "0")}`;
}

function normalizedLines(lines: JournalInput["lines"]): JournalLine[] {
  return lines
    .filter((line) => line.accountCode || line.debit || line.credit || line.description.trim())
    .map((line) => ({
      id: uid("line"),
      accountCode: line.accountCode,
      description: line.description.trim(),
      debit: Math.round((Number(line.debit) || 0) * 100) / 100,
      credit: Math.round((Number(line.credit) || 0) * 100) / 100,
    }));
}

function validateJournal(
  state: AppState,
  input: JournalInput,
): { ok: true; lines: JournalLine[]; debit: number; credit: number } | { ok: false; error: string } {
  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { ok: false, error: "Choose a valid journal date." };
  }
  if (!dateInPeriod(state, input.date)) {
    return {
      ok: false,
      error: `Date must fall within the open period (1 Jan – 30 Nov ${state.settings.fiscalYear}).`,
    };
  }
  if (!input.memo.trim()) {
    return { ok: false, error: "Add a short description for this journal." };
  }
  const accounts = new Map(state.accounts.map((account) => [account.code, account]));
  const lines = normalizedLines(input.lines);
  if (lines.length < 2) {
    return { ok: false, error: "A journal needs at least two lines." };
  }
  let debit = 0;
  let credit = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line) continue;
    if (!line.accountCode) {
      return { ok: false, error: `Choose an account on line ${index + 1}.` };
    }
    if (!accounts.has(line.accountCode)) {
      return { ok: false, error: `The account on line ${index + 1} does not exist.` };
    }
    if (line.debit < 0 || line.credit < 0 || !Number.isFinite(line.debit) || !Number.isFinite(line.credit)) {
      return { ok: false, error: `Enter a valid amount on line ${index + 1}.` };
    }
    if (line.debit > 0 && line.credit > 0) {
      return { ok: false, error: `Line ${index + 1} has both a debit and a credit.` };
    }
    if (line.debit === 0 && line.credit === 0) {
      return { ok: false, error: `Line ${index + 1} needs either a debit or a credit.` };
    }
    debit += line.debit;
    credit += line.credit;
  }
  if (debit <= 0) {
    return { ok: false, error: "Journal total must be greater than zero." };
  }
  if (Math.abs(debit - credit) > 0.005) {
    return {
      ok: false,
      error: `Debits and credits differ by ${naira(Math.abs(debit - credit), { decimals: true })}.`,
    };
  }
  return { ok: true, lines, debit, credit };
}

const ALLOWED_NEW_KINDS: JournalKind[] = ["general", "receipt", "expense"];

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const [user, setUser] = useState<SessionUser | null>(loadSession);
  const stateRef = useRef(state);
  const userRef = useRef(user);
  stateRef.current = state;
  userRef.current = user;

  useEffect(() => {
    persistState(stateRef.current);
  }, []);

  function commit(next: AppState): void {
    stateRef.current = next;
    setState(next);
    persistState(next);
  }

  function actorName(): string {
    return userRef.current?.name ?? DEMO_USER.name;
  }

  const value: AppContextValue = {
    state,
    user,
    login(email, password, remember) {
      if (email.trim().toLowerCase() !== DEMO_USER.email || password !== DEMO_PASSWORD) {
        return "That email and password do not match the demo account.";
      }
      const session: SessionUser = { ...DEMO_USER };
      setUser(session);
      userRef.current = session;
      const payload = JSON.stringify({ email: DEMO_USER.email, user: session });
      try {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, payload);
      } catch {
        // A session still lives for this tab if storage is unavailable.
      }
      return null;
    },
    logout() {
      setUser(null);
      userRef.current = null;
      try {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
      } catch {
        // Ignore storage failures during sign-out.
      }
    },
    resetDemo() {
      commit(generateSeedState());
    },
    createJournal(input, post) {
      const current = stateRef.current;
      const checked = validateJournal(current, input);
      if (!checked.ok) return checked;
      if (!ALLOWED_NEW_KINDS.includes(input.kind)) {
        return { ok: false, error: "That journal type cannot be created here." };
      }
      const now = new Date().toISOString();
      const journal: Journal = {
        id: uid("j"),
        number: nextNumber(current, "JV"),
        date: input.date,
        reference: input.reference.trim() || "—",
        memo: input.memo.trim(),
        kind: input.kind,
        status: post ? "posted" : "draft",
        lines: checked.lines,
        createdAt: now,
        createdBy: actorName(),
        ...(post ? { postedAt: now, postedBy: actorName() } : {}),
        ...(input.contactId ? { contactId: input.contactId } : {}),
        ...(journalTouchesBank({ lines: checked.lines } as Journal) && post
          ? { cleared: false }
          : {}),
      };
      commit({ ...current, journals: [...current.journals, journal] });
      return { ok: true, data: journal };
    },
    updateJournal(id, input, post) {
      const current = stateRef.current;
      const existing = current.journals.find((journal) => journal.id === id);
      if (!existing) return { ok: false, error: "Journal not found." };
      if (existing.status !== "draft") {
        return { ok: false, error: "Only draft journals can be edited. Reverse a posted journal instead." };
      }
      if (!ALLOWED_NEW_KINDS.includes(input.kind)) {
        return { ok: false, error: "That journal type cannot be saved here." };
      }
      const checked = validateJournal(current, input);
      if (!checked.ok) return checked;
      const now = new Date().toISOString();
      const updated: Journal = {
        ...existing,
        date: input.date,
        reference: input.reference.trim() || "—",
        memo: input.memo.trim(),
        kind: input.kind,
        lines: checked.lines,
        status: post ? "posted" : "draft",
        contactId: input.contactId,
        ...(post
          ? {
              postedAt: now,
              postedBy: actorName(),
              ...(journalTouchesBank({ lines: checked.lines } as Journal) ? { cleared: false } : {}),
            }
          : { postedAt: undefined, postedBy: undefined, cleared: undefined, clearedAt: undefined }),
      };
      commit({
        ...current,
        journals: current.journals.map((journal) => (journal.id === id ? updated : journal)),
      });
      return { ok: true, data: updated };
    },
    postDraft(id) {
      const current = stateRef.current;
      const existing = current.journals.find((journal) => journal.id === id);
      if (!existing) return { ok: false, error: "Journal not found." };
      if (existing.status !== "draft") return { ok: false, error: "This journal has already been posted." };
      if (!journalIsBalanced(existing)) return { ok: false, error: "This journal does not balance." };
      const now = new Date().toISOString();
      const posted: Journal = {
        ...existing,
        status: "posted",
        postedAt: now,
        postedBy: actorName(),
        ...(journalTouchesBank(existing) ? { cleared: false } : {}),
      };
      commit({
        ...current,
        journals: current.journals.map((journal) => (journal.id === id ? posted : journal)),
      });
      return { ok: true, data: posted };
    },
    deleteDraft(id) {
      const current = stateRef.current;
      const existing = current.journals.find((journal) => journal.id === id);
      if (!existing) return { ok: false, error: "Journal not found." };
      if (existing.status !== "draft") return { ok: false, error: "Posted journals cannot be deleted." };
      commit({ ...current, journals: current.journals.filter((journal) => journal.id !== id) });
      return { ok: true, data: undefined };
    },
    reverseJournal(id, date, memo) {
      const current = stateRef.current;
      const original = current.journals.find((journal) => journal.id === id);
      if (!original) return { ok: false, error: "Journal not found." };
      if (!canReverseJournal(original)) {
        return { ok: false, error: "This journal cannot be reversed from the register." };
      }
      if (!date || !dateInPeriod(current, date)) {
        return { ok: false, error: "Choose a reversal date inside the open period." };
      }
      if (!memo.trim()) return { ok: false, error: "Add a reason for the reversal." };
      const now = new Date().toISOString();
      const lines: JournalLine[] = original.lines.map((line) => ({
        id: uid("line"),
        accountCode: line.accountCode,
        description: line.description || `Reversal — ${original.number}`,
        debit: line.credit,
        credit: line.debit,
      }));
      const reversal: Journal = {
        id: uid("j"),
        number: nextNumber(current, "REV"),
        date,
        reference: original.reference,
        memo: memo.trim(),
        kind: "reversal",
        status: "posted",
        lines,
        createdAt: now,
        createdBy: actorName(),
        postedAt: now,
        postedBy: actorName(),
        reversalOf: original.id,
        ...(journalTouchesBank(original) ? { cleared: false } : {}),
      };
      commit({
        ...current,
        journals: [
          ...current.journals.map((journal) =>
            journal.id === id
              ? {
                  ...journal,
                  status: "reversed" as const,
                  reversedBy: reversal.id,
                  ...(journalTouchesBank(journal) ? { cleared: false, clearedAt: undefined } : {}),
                }
              : journal,
          ),
          reversal,
        ],
      });
      return { ok: true, data: reversal };
    },
    addAccount(input) {
      const current = stateRef.current;
      const code = input.code.trim();
      if (!/^\d{4}$/.test(code)) return { ok: false, error: "Account number must be four digits." };
      if (current.accounts.some((account) => account.code === code)) {
        return { ok: false, error: `Account ${code} already exists.` };
      }
      if (!input.name.trim()) return { ok: false, error: "Add an account name." };
      if (!input.detailType.trim()) return { ok: false, error: "Add a detail type." };
      const account: Account = {
        code,
        name: input.name.trim(),
        type: input.type,
        detailType: input.detailType.trim(),
        source: "mvp-added",
        active: true,
      };
      commit({
        ...current,
        accounts: [...current.accounts, account].sort((a, b) => a.code.localeCompare(b.code)),
      });
      return { ok: true, data: account };
    },
    addContact(input) {
      const current = stateRef.current;
      if (!input.name.trim()) return { ok: false, error: "Add a name." };
      const contact: Contact = {
        id: uid(input.kind === "customer" ? "cust" : "sup"),
        kind: input.kind,
        name: input.name.trim(),
        category: input.category.trim() || (input.kind === "customer" ? "Customer" : "Supplier"),
        contactName: input.contactName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        status: input.status ?? "active",
        createdAt: new Date().toISOString(),
      };
      commit({ ...current, contacts: [...current.contacts, contact] });
      return { ok: true, data: contact };
    },
    addEmployee(input) {
      const current = stateRef.current;
      if (!input.name.trim() || !input.role.trim() || !input.department.trim()) {
        return { ok: false, error: "Name, role and department are required." };
      }
      if (!Number.isFinite(input.grossMonthly) || input.grossMonthly <= 0) {
        return { ok: false, error: "Enter a gross monthly salary greater than zero." };
      }
      if (!input.startDate) return { ok: false, error: "Choose a start date." };
      const employee: Employee = {
        id: uid("emp"),
        name: input.name.trim(),
        role: input.role.trim(),
        department: input.department.trim(),
        grossMonthly: Math.round(input.grossMonthly * 100) / 100,
        startDate: input.startDate,
        status: "Active",
      };
      commit({ ...current, employees: [...current.employees, employee] });
      return { ok: true, data: employee };
    },
    createBill(input) {
      const current = stateRef.current;
      const supplier = current.contacts.find((contact) => contact.kind === "supplier" && contact.id === input.supplierId);
      if (!supplier) return { ok: false, error: "Choose a supplier." };
      if (!current.accounts.some((account) => account.code === input.accountCode)) {
        return { ok: false, error: "Choose an expense or asset account." };
      }
      if (!input.description.trim()) return { ok: false, error: "Add a short bill description." };
      if (!input.issueDate || !dateInPeriod(current, input.issueDate)) {
        return { ok: false, error: "Bill date must fall within the open period." };
      }
      if (!input.dueDate || input.dueDate < input.issueDate) {
        return { ok: false, error: "Due date cannot be before the bill date." };
      }
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: "Enter an amount greater than zero." };
      }
      const amount = Math.round(input.amount * 100) / 100;
      const now = new Date().toISOString();
      const id = uid("bill");
      const journalId = uid("j");
      const number = nextNumber(current, "BILL");
      const journal: Journal = {
        id: journalId,
        number,
        date: input.issueDate,
        reference: number,
        memo: `${supplier.name} — ${input.description.trim()}`,
        kind: "bill",
        status: "posted",
        lines: [
          {
            id: uid("line"),
            accountCode: input.accountCode,
            description: input.description.trim(),
            debit: amount,
            credit: 0,
          },
          {
            id: uid("line"),
            accountCode: AP_ACCOUNT_CODE,
            description: `Amount payable to ${supplier.name}`,
            debit: 0,
            credit: amount,
          },
        ],
        createdAt: now,
        createdBy: actorName(),
        postedAt: now,
        postedBy: actorName(),
        contactId: supplier.id,
        billId: id,
      };
      const bill: Bill = {
        id,
        number,
        supplierId: supplier.id,
        description: input.description.trim(),
        accountCode: input.accountCode,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        amount,
        journalId,
        createdAt: now,
      };
      commit({ ...current, bills: [...current.bills, bill], journals: [...current.journals, journal] });
      return { ok: true, data: bill };
    },
    payBill(input) {
      const current = stateRef.current;
      const bill = current.bills.find((item) => item.id === input.billId);
      if (!bill) return { ok: false, error: "Bill not found." };
      const outstanding = billBalance(current, bill);
      if (outstanding <= 0.005) return { ok: false, error: "This bill is already paid." };
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: "Enter a payment amount greater than zero." };
      }
      if (input.amount > outstanding + 0.005) {
        return { ok: false, error: `Payment cannot exceed the outstanding balance of ${naira(outstanding)}.` };
      }
      if (!isBankCode(input.bankCode)) return { ok: false, error: "Choose a bank account." };
      if (!input.date || !dateInPeriod(current, input.date)) {
        return { ok: false, error: "Payment date must fall within the open period." };
      }
      const supplier = current.contacts.find((contact) => contact.id === bill.supplierId);
      const now = new Date().toISOString();
      const amount = Math.round(input.amount * 100) / 100;
      const number = nextNumber(current, "BPM");
      const journal: Journal = {
        id: uid("j"),
        number,
        date: input.date,
        reference: input.reference.trim() || number,
        memo: input.memo?.trim() || `Payment against ${bill.number} — ${supplier?.name ?? "supplier"}`,
        kind: "bill-payment",
        status: "posted",
        lines: [
          {
            id: uid("line"),
            accountCode: AP_ACCOUNT_CODE,
            description: `Settle ${bill.number} — ${bill.description}`,
            debit: amount,
            credit: 0,
          },
          {
            id: uid("line"),
            accountCode: input.bankCode,
            description: `Payment to ${supplier?.name ?? "supplier"}`,
            debit: 0,
            credit: amount,
          },
        ],
        createdAt: now,
        createdBy: actorName(),
        postedAt: now,
        postedBy: actorName(),
        contactId: bill.supplierId,
        billId: bill.id,
        cleared: false,
      };
      commit({ ...current, journals: [...current.journals, journal] });
      return { ok: true, data: journal };
    },
    toggleCleared(journalId) {
      const current = stateRef.current;
      const existing = current.journals.find((journal) => journal.id === journalId);
      if (!existing || existing.status !== "posted") {
        return { ok: false, error: "Only posted bank transactions can be cleared." };
      }
      if (!journalTouchesBank(existing)) {
        return { ok: false, error: "This journal does not touch a bank account." };
      }
      const nextCleared = existing.cleared !== true;
      const pairIds = new Set<string>([journalId]);
      if (existing.reversalOf) pairIds.add(existing.reversalOf);
      if (existing.reversedBy) pairIds.add(existing.reversedBy);
      const now = new Date().toISOString();
      commit({
        ...current,
        journals: current.journals.map((journal) =>
          pairIds.has(journal.id)
            ? {
                ...journal,
                cleared: nextCleared,
                clearedAt: nextCleared ? now : undefined,
              }
            : journal,
        ),
      });
      return {
        ok: true,
        data: {
          ...existing,
          cleared: nextCleared,
          clearedAt: nextCleared ? now : undefined,
        },
      };
    },
    setStatementBalance(accountCode, amount) {
      const current = stateRef.current;
      if (!(RECONCILABLE_CODES as readonly string[]).includes(accountCode)) {
        return { ok: false, error: "That bank account is not part of the reconciliation workspace." };
      }
      if (!Number.isFinite(amount) || amount < 0) {
        return { ok: false, error: "Enter a valid statement balance." };
      }
      const existing = current.reconciliations[accountCode];
      commit({
        ...current,
        reconciliations: {
          ...current.reconciliations,
          [accountCode]: { ...existing, statementBalance: Math.round(amount * 100) / 100 },
        },
      });
      return { ok: true, data: undefined };
    },
    completeReconciliation(accountCode) {
      const current = stateRef.current;
      const ledger = getBankLedgerState(current, accountCode);
      if (Math.abs(ledger.statementDifference) > 0.005 || Math.abs(ledger.difference) > 0.005) {
        return { ok: false, error: "Clear every item before completing this reconciliation." };
      }
      commit({
        ...current,
        reconciliations: {
          ...current.reconciliations,
          [accountCode]: {
            ...current.reconciliations[accountCode],
            statementBalance: ledger.ledger,
            lastReconciledAt: current.settings.periodEnd,
          },
        },
      });
      return { ok: true, data: undefined };
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}

export function receiptAmountForContact(state: AppState, contactId: string): number {
  const accounts = new Map(state.accounts.map((account) => [account.code, account]));
  return state.journals.reduce((total, journal) => {
    if (journal.contactId !== contactId || !isReceiptJournal(journal, state.accounts)) return total;
    if (journal.date < state.settings.periodStart || journal.date > state.settings.periodEnd) return total;
    const incomeCredits = journal.lines.reduce((sum, line) => {
      const account = accounts.get(line.accountCode);
      if (!account || !["Income", "Other Income"].includes(account.type)) return sum;
      return sum + line.credit - line.debit;
    }, 0);
    return total + incomeCredits;
  }, 0);
}

export function spendForContact(state: AppState, contactId: string): number {
  const accounts = new Map(state.accounts.map((account) => [account.code, account]));
  return state.journals.reduce((total, journal) => {
    if (journal.contactId !== contactId || !isSpendJournal(journal, state.accounts)) return total;
    if (journal.date < state.settings.periodStart || journal.date > state.settings.periodEnd) return total;
    return (
      total +
      journal.lines.reduce((sum, line) => {
        const account = accounts.get(line.accountCode);
        if (!account || !["Expense", "Cost of Goods Sold"].includes(account.type)) return sum;
        return sum + line.debit - line.credit;
      }, 0)
    );
  }, 0);
}

export type { AppContextValue, AddAccountInput, AddContactInput, AddEmployeeInput, CreateBillInput, PayBillInput };
