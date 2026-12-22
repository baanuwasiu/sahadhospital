export const ACCOUNT_TYPES = [
  "Other Current Asset",
  "Fixed Asset",
  "Contra Asset",
  "Other Current Liability",
  "Long-Term Liability",
  "Equity",
  "Income",
  "Other Income",
  "Cost of Goods Sold",
  "Expense",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export type AccountSource = "coa-upload" | "mvp-added";

export interface Account {
  code: string;
  name: string;
  type: AccountType;
  detailType: string;
  source: AccountSource;
  active: boolean;
}

export type JournalKind =
  | "opening"
  | "receipt"
  | "expense"
  | "payroll"
  | "payroll-remittance"
  | "depreciation"
  | "bill"
  | "bill-payment"
  | "general"
  | "reversal";

export type JournalStatus = "draft" | "posted" | "reversed";

export interface JournalLine {
  id: string;
  accountCode: string;
  description: string;
  debit: number;
  credit: number;
}

export interface Journal {
  id: string;
  number: string;
  date: string;
  reference: string;
  memo: string;
  kind: JournalKind;
  status: JournalStatus;
  lines: JournalLine[];
  createdAt: string;
  createdBy: string;
  postedAt?: string;
  postedBy?: string;
  reversedBy?: string;
  reversalOf?: string;
  billId?: string;
  contactId?: string;
  cleared?: boolean;
  clearedAt?: string;
}

export interface Contact {
  id: string;
  kind: "customer" | "supplier";
  name: string;
  category: string;
  contactName: string;
  email: string;
  phone: string;
  status: "active" | "lead";
  createdAt: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: string;
  grossMonthly: number;
  startDate: string;
  status: "Active" | "On leave";
}

export interface Bill {
  id: string;
  number: string;
  supplierId: string;
  description: string;
  accountCode: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  journalId: string;
  createdAt: string;
}

export interface Reconciliation {
  statementBalance: number;
  lastReconciledAt?: string;
}

export interface WorkspaceSettings {
  companyName: string;
  periodStart: string;
  periodEnd: string;
  fiscalYear: string;
  periodLabel: string;
  currency: "NGN";
  preparedBy: string;
  demoMode: boolean;
}

export interface AppState {
  version: number;
  accounts: Account[];
  journals: Journal[];
  contacts: Contact[];
  employees: Employee[];
  bills: Bill[];
  reconciliations: Record<string, Reconciliation>;
  priorYear: Record<string, number>;
  settings: WorkspaceSettings;
}

export interface SessionUser {
  name: string;
  email: string;
  role: string;
  initials: string;
}

export interface JournalInput {
  date: string;
  reference: string;
  memo: string;
  kind: JournalKind;
  lines: Array<{
    accountCode: string;
    description: string;
    debit: number;
    credit: number;
  }>;
  contactId?: string;
  billId?: string;
  reversalOf?: string;
}

export type BillStatus = "Paid" | "Part-paid" | "Overdue" | "Open";
