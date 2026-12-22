import type {
  Account,
  AppState,
  Bill,
  Contact,
  Employee,
  Journal,
  JournalKind,
  JournalLine,
} from "../types";
import { ORIGINAL_COA } from "./coa";
import { accountMap, isDebitNature, journalTouchesBank, naturalBalance } from "../lib/accounting";

/* -------------------------------------------------------------------------- */
/*  Chart additions                                                            */
/* -------------------------------------------------------------------------- */

/**
 * The uploaded workbook contains the original 114 QBO accounts. It has no
 * patient revenue heads, no trade receivables or accounts payable control,
 * no salary accounts and no utilities / depreciation expense accounts.
 * These additions make the uploaded chart usable for daily posting.
 */
const MVP_ADDITIONS: Array<Pick<Account, "code" | "name" | "type" | "detailType">> = [
  { code: "1130", name: "Patient Receivables", type: "Other Current Asset", detailType: "Accounts Receivable" },
  { code: "1131", name: "HMO Receivables", type: "Other Current Asset", detailType: "Accounts Receivable" },
  { code: "2115", name: "Accounts Payable", type: "Other Current Liability", detailType: "Accounts Payable" },
  { code: "4110", name: "Outpatient Consultations", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4120", name: "Inpatient Care", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4130", name: "Theatre & Procedures", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4140", name: "Maternity & Newborn", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4150", name: "Diagnostics – Laboratory", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4160", name: "Diagnostics – Radiology", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4170", name: "Pharmacy", type: "Income", detailType: "Patient Service Revenue" },
  { code: "4180", name: "HMO & Corporate Schemes", type: "Income", detailType: "Patient Service Revenue" },
  { code: "6001", name: "Medical Staff Salaries", type: "Expense", detailType: "Payroll Expenses" },
  { code: "6002", name: "Nursing Staff Salaries", type: "Expense", detailType: "Payroll Expenses" },
  { code: "6003", name: "Administrative Staff Salaries", type: "Expense", detailType: "Payroll Expenses" },
  { code: "6004", name: "Locum & Agency Staff", type: "Expense", detailType: "Payroll Expenses" },
  { code: "6005", name: "Staff Welfare & Benefits", type: "Expense", detailType: "Payroll Expenses" },
  { code: "6401", name: "Electricity & Diesel", type: "Expense", detailType: "Utilities" },
  { code: "6402", name: "Water", type: "Expense", detailType: "Utilities" },
  { code: "6403", name: "Waste Management", type: "Expense", detailType: "Utilities" },
  { code: "6901", name: "Depreciation – Office Equipment", type: "Expense", detailType: "Depreciation" },
  { code: "6902", name: "Depreciation – IT Equipment", type: "Expense", detailType: "Depreciation" },
];

export const ADDED_ACCOUNT_CODES = MVP_ADDITIONS.map((account) => account.code);

function buildAccounts(): Account[] {
  return [
    ...ORIGINAL_COA.map((account) => ({ ...account, source: "coa-upload" as const, active: true })),
    ...MVP_ADDITIONS.map((account) => ({ ...account, source: "mvp-added" as const, active: true })),
  ].sort((a, b) => a.code.localeCompare(b.code));
}

/* -------------------------------------------------------------------------- */
/*  Demo constants                                                              */
/* -------------------------------------------------------------------------- */

export const DEMO_USER = {
  name: "Adaeze Okafor",
  email: "finance@sahadhospitals.ng",
  role: "Finance Lead",
  initials: "AO",
};

export const DEMO_PASSWORD = "Sahad2026!";

const PERIOD_START = "2026-01-01";
const PERIOD_END = "2026-11-30";
const SEED_YEAR = 2026;
const AUTHOR = "Adaeze Okafor";

const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
];

function mulberry32(seed: number): () => number {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function roundTo(value: number, precision: number): number {
  return Math.round(value / precision) * precision;
}

function signedDate(date: string, hour = 9, minute = 0): string {
  return `${date}T${pad(hour)}:${pad(minute)}:00.000Z`;
}

/* -------------------------------------------------------------------------- */
/*  Contacts and team                                                           */
/* -------------------------------------------------------------------------- */

const CUSTOMERS: Array<Omit<Contact, "id" | "kind" | "createdAt"> & { id: string }> = [
  {
    id: "cust-selfpay",
    name: "Self-pay patients",
    category: "Individual patients",
    contactName: "Patient accounts",
    email: "billing@sahadhospitals.ng",
    phone: "+234 700 000 0100",
    status: "active",
  },
  {
    id: "cust-hygeia",
    name: "Hygeia HMO",
    category: "Health maintenance organisation",
    contactName: "Chinelo Eze",
    email: "provider@hygeia.demo",
    phone: "+234 700 000 0101",
    status: "active",
  },
  {
    id: "cust-reliance",
    name: "Reliance HMO",
    category: "Health maintenance organisation",
    contactName: "Kunle Adebayo",
    email: "provider@reliance.demo",
    phone: "+234 700 000 0102",
    status: "active",
  },
  {
    id: "cust-leadway",
    name: "Leadway Health",
    category: "Health maintenance organisation",
    contactName: "Amina Yusuf",
    email: "provider@leadway.demo",
    phone: "+234 700 000 0103",
    status: "active",
  },
  {
    id: "cust-apex",
    name: "Apex Energy Staff Scheme",
    category: "Corporate health scheme",
    contactName: "Tolu Bankole",
    email: "staffhealth@apexenergy.demo",
    phone: "+234 700 000 0104",
    status: "active",
  },
  {
    id: "cust-northstar",
    name: "Northstar Bank Staff Scheme",
    category: "Corporate health scheme",
    contactName: "Uche Eni",
    email: "benefits@northstar.demo",
    phone: "+234 700 000 0105",
    status: "lead",
  },
  {
    id: "cust-ridge",
    name: "Ridge Clinic Network",
    category: "Referring clinic",
    contactName: "Dr. Nneka Ali",
    email: "referrals@ridgeclinic.demo",
    phone: "+234 700 000 0106",
    status: "lead",
  },
];

const SUPPLIER_ROWS: Array<[string, string, string, string, string, string]> = [
  ["sup-bluewave", "Bluewave Medical Supplies", "Medical consumables", "Ifeoma Nwankwo", "orders@bluewave.demo", "+234 700 000 0201"],
  ["sup-medsource", "MedSource Pharma Ltd", "Pharmaceuticals", "Ngozi Nwosu", "orders@medsource.demo", "+234 700 000 0202"],
  ["sup-randox", "Randox Laboratory Solutions", "Laboratory reagents", "David Okoro", "lab@randox.demo", "+234 700 000 0203"],
  ["sup-lifeline", "Lifeline Blood Services", "Blood products", "Dr. Kemi Ajayi", "supply@lifeline.demo", "+234 700 000 0204"],
  ["sup-zenith", "Zenith Medical Systems", "Theatre & clinical supplies", "Tunde Ogunleye", "sales@zenithmed.demo", "+234 700 000 0205"],
  ["sup-labtech", "LabTech Diagnostics Services", "Laboratory services", "Bisi Adeyemi", "client@labtech.demo", "+234 700 000 0206"],
  ["sup-imaginet", "Imaginet Radiology Services", "Radiology services", "Emeka Obi", "partner@imaginet.demo", "+234 700 000 0207"],
  ["sup-calibrate", "Calibrate Medical Ltd", "Equipment calibration", "Sadiq Bello", "service@calibrate.demo", "+234 700 000 0208"],
  ["sup-savana", "Savana Laundry Services", "Laundry & linen", "Grace Etim", "hello@savana.demo", "+234 700 000 0209"],
  ["sup-freshkit", "FreshKit Patient Catering", "Patient catering", "Yemi Ojo", "orders@freshkit.demo", "+234 700 000 0210"],
  ["sup-cleanpro", "CleanPro Facility Services", "Housekeeping", "Chiamaka Umeh", "ops@cleanpro.demo", "+234 700 000 0211"],
  ["sup-printworks", "PrintWorks Nigeria", "Stationery & printing", "Femi Adebisi", "hello@printworks.demo", "+234 700 000 0212"],
  ["sup-officemart", "OfficeMart Nigeria", "Office supplies", "Helen Eze", "orders@officemart.demo", "+234 700 000 0213"],
  ["sup-buildwell", "BuildWell Facility Services", "Building maintenance", "Musa Ibrahim", "facilities@buildwell.demo", "+234 700 000 0214"],
  ["sup-medequip", "MedEquip Engineering Ltd", "Equipment maintenance", "Uche Okeke", "service@medequip.demo", "+234 700 000 0215"],
  ["sup-autocare", "AutoCare Fleet Services", "Vehicle maintenance", "Samuel Ade", "fleet@autocare.demo", "+234 700 000 0216"],
  ["sup-cobalt", "Cobalt Software Ltd", "Software & IT services", "Rita Okafor", "accounts@cobalt.demo", "+234 700 000 0217"],
  ["sup-petrolink", "PetroLink Energy Ltd", "Fuel & diesel", "Ahmed Lawal", "corporate@petrolink.demo", "+234 700 000 0218"],
  ["sup-lagoon", "Lagoon Water Utility", "Water", "Customer Care", "care@lagoonwater.demo", "+234 700 000 0219"],
  ["sup-greenloop", "GreenLoop Waste Services", "Waste management", "Nkechi Obi", "service@greenloop.demo", "+234 700 000 0220"],
  ["sup-anchor", "Anchor Assurance Ltd", "Insurance", "Bola Akinyemi", "corporate@anchorassure.demo", "+234 700 000 0221"],
  ["sup-fiberone", "FiberOne Business", "Internet services", "Chuka Nnamdi", "support@fiberone.demo", "+234 700 000 0222"],
  ["sup-cloudbridge", "CloudBridge Africa", "Cloud services", "Zainab Bello", "billing@cloudbridge.demo", "+234 700 000 0223"],
  ["sup-brandkraft", "BrandKraft Africa", "Advertising & branding", "Tola Adeniyi", "accounts@brandkraft.demo", "+234 700 000 0224"],
  ["sup-meridian", "Meridian Bank Plc", "Banking & finance", "Relationship Desk", "corporate@meridian.demo", "+234 700 000 0225"],
];

const SUPPLIERS: Array<Omit<Contact, "id" | "kind" | "createdAt" | "status"> & { id: string }> = SUPPLIER_ROWS.map(([id, name, category, contactName, email, phone]) => ({
  id,
  name,
  category,
  contactName,
  email,
  phone,
}));

function buildContacts(): Contact[] {
  const createdAt = "2026-01-01T08:00:00.000Z";
  return [
    ...CUSTOMERS.map((customer) => ({ ...customer, kind: "customer" as const, createdAt })),
    ...SUPPLIERS.map((supplier) => ({
      ...supplier,
      kind: "supplier" as const,
      status: "active" as const,
      createdAt,
    })),
  ];
}

const EMPLOYEES: Employee[] = [
  { id: "emp-001", name: "Dr. Yusuf Bello", role: "Chief Medical Director", department: "Medical Services", grossMonthly: 5_500_000, startDate: "2018-03-01", status: "Active" },
  { id: "emp-002", name: "Dr. Amaka Nwosu", role: "Head, Internal Medicine", department: "Medical Services", grossMonthly: 4_200_000, startDate: "2019-08-12", status: "Active" },
  { id: "emp-003", name: "Dr. Tunde Fashola", role: "Consultant Surgeon", department: "Surgery", grossMonthly: 4_000_000, startDate: "2020-01-20", status: "Active" },
  { id: "emp-004", name: "Adaeze Okafor", role: "Finance Lead", department: "Finance", grossMonthly: 2_800_000, startDate: "2021-06-07", status: "Active" },
  { id: "emp-005", name: "Chinedu Okeke", role: "Head of Nursing", department: "Nursing", grossMonthly: 2_400_000, startDate: "2018-11-05", status: "Active" },
  { id: "emp-006", name: "Funmi Adebayo", role: "Head, Laboratory", department: "Diagnostics", grossMonthly: 2_100_000, startDate: "2020-04-14", status: "Active" },
  { id: "emp-007", name: "Ibrahim Musa", role: "Radiology Manager", department: "Diagnostics", grossMonthly: 1_900_000, startDate: "2021-02-01", status: "Active" },
  { id: "emp-008", name: "Kemi Adeoye", role: "Pharmacy Manager", department: "Pharmacy", grossMonthly: 1_800_000, startDate: "2022-07-18", status: "Active" },
  { id: "emp-009", name: "Segun Ajayi", role: "HR Manager", department: "People & Culture", grossMonthly: 1_700_000, startDate: "2021-09-06", status: "Active" },
  { id: "emp-010", name: "Ngozi Ibe", role: "Accounts Receivable Lead", department: "Finance", grossMonthly: 1_350_000, startDate: "2022-03-14", status: "Active" },
  { id: "emp-011", name: "Daniel Eze", role: "IT Manager", department: "Technology", grossMonthly: 1_850_000, startDate: "2020-10-19", status: "On leave" },
  { id: "emp-012", name: "Dr. Zainab Lawal", role: "Consultant Paediatrician", department: "Paediatrics", grossMonthly: 3_600_000, startDate: "2021-05-10", status: "Active" },
];

/* -------------------------------------------------------------------------- */
/*  Ledger seed                                                                 */
/* -------------------------------------------------------------------------- */

interface LineSpec {
  accountCode: string;
  description: string;
  debit?: number;
  credit?: number;
}

interface JournalSpec {
  prefix: string;
  date: string;
  reference: string;
  memo: string;
  kind: JournalKind;
  lines: LineSpec[];
  contactId?: string;
  billId?: string;
  cleared?: boolean;
  createdAt?: string;
  createdBy?: string;
  postedBy?: string;
}

export function generateSeedState(): AppState {
  const rng = mulberry32(20261130);
  const accounts = buildAccounts();
  const accountsByCode = accountMap(accounts);
  const contacts = buildContacts();
  const journals: Journal[] = [];
  const bills: Bill[] = [];
  const numberCounters: Record<string, number> = {};
  let idCounter = 0;

  function nextId(prefix: string): string {
    idCounter += 1;
    return `${prefix}-${pad(idCounter, 5)}`;
  }

  function addJournal(spec: JournalSpec): Journal {
    const counter = (numberCounters[spec.prefix] ?? 0) + 1;
    numberCounters[spec.prefix] = counter;
    const number = `${spec.prefix}-${SEED_YEAR}-${pad(counter, 4)}`;
    const lines: JournalLine[] = spec.lines.map((line) => ({
      id: nextId("line"),
      accountCode: line.accountCode,
      description: line.description,
      debit: line.debit ?? 0,
      credit: line.credit ?? 0,
    }));
    const debitTotal = lines.reduce((sum, line) => sum + line.debit, 0);
    const creditTotal = lines.reduce((sum, line) => sum + line.credit, 0);
    if (Math.abs(debitTotal - creditTotal) > 0.005) {
      throw new Error(`Unbalanced seed journal ${number}: ${debitTotal} vs ${creditTotal}`);
    }
    const touchesBank = lines.some((line) => ["1102", "1103", "1104", "1105"].includes(line.accountCode));
    const journal: Journal = {
      id: nextId("j"),
      number,
      date: spec.date,
      reference: spec.reference,
      memo: spec.memo,
      kind: spec.kind,
      status: "posted",
      lines,
      createdAt: spec.createdAt ?? signedDate(spec.date, 9, 30),
      createdBy: spec.createdBy ?? AUTHOR,
      postedAt: signedDate(spec.date, 10, 5),
      postedBy: spec.postedBy ?? AUTHOR,
      ...(spec.contactId ? { contactId: spec.contactId } : {}),
      ...(spec.billId ? { billId: spec.billId } : {}),
      ...(touchesBank ? { cleared: spec.cleared ?? true, clearedAt: spec.cleared === false ? undefined : signedDate(spec.date, 17, 0) } : {}),
    };
    journals.push(journal);
    return journal;
  }

  /* Opening trial balance -------------------------------------------------- */
  const opening: Array<[string, number]> = [
    ["1102", 420_000_000],
    ["1103", 210_000_000],
    ["1105", 90_000_000],
    ["1130", 58_000_000],
    ["1131", 34_000_000],
    ["1121", -6_000_000],
    ["1122", -2_500_000],
    ["1153", 11_000_000],
    ["1154", 14_000_000],
    ["1209", 156_718_729],
    ["1210", 418_600_000],
    ["1225", -62_400_000],
    ["9001", 3_890_000_000],
    ["9002", 1_750_000_000],
    ["9004", 420_000_000],
    ["2110", -34_000_000],
    ["2121", -18_400_000],
    ["2122", -14_800_000],
    ["2123", -22_600_000],
    ["2131", -35_200_000],
    ["2142", -150_000_000],
    ["2201", -780_000_000],
    ["2212", -92_000_000],
    ["2221", -120_000_000],
    ["2222", -32_600_000],
  ];
  const openingDrMinusCr = opening.reduce((sum, [, amount]) => sum + amount, 0);
  const retainedSigned = -openingDrMinusCr;
  opening.push(["3200", retainedSigned]);
  addJournal({
    prefix: "OB",
    date: "2026-01-01",
    reference: "OB-2026",
    memo: "Opening balances brought forward",
    kind: "opening",
    lines: opening.map(([accountCode, signed]) => ({
      accountCode,
      description: `${accountsByCode.get(accountCode)?.name ?? accountCode} — opening balance`,
      debit: signed > 0 ? signed : 0,
      credit: signed < 0 ? -signed : 0,
    })),
    createdAt: "2025-12-31T16:00:00.000Z",
    createdBy: "System migration",
    postedBy: "System migration",
  });

  /* Collections by revenue head ------------------------------------------- */
  const revenueHeads: Array<{ code: string; base: number; name: string; short: string }> = [
    { code: "4110", base: 48_000_000, name: "Outpatient Consultations", short: "Outpatient consultations" },
    { code: "4120", base: 34_000_000, name: "Inpatient Care", short: "Inpatient care" },
    { code: "4130", base: 26_000_000, name: "Theatre & Procedures", short: "Theatre & procedures" },
    { code: "4140", base: 15_000_000, name: "Maternity & Newborn", short: "Maternity & newborn" },
    { code: "4150", base: 19_000_000, name: "Diagnostics – Laboratory", short: "Laboratory" },
    { code: "4160", base: 13_000_000, name: "Diagnostics – Radiology", short: "Radiology" },
    { code: "4170", base: 21_000_000, name: "Pharmacy", short: "Pharmacy" },
    { code: "4180", base: 29_000_000, name: "HMO & Corporate Schemes", short: "HMO & corporate" },
  ];
  const hmoPartners = [
    { contactId: "cust-hygeia", label: "Hygeia HMO", ratio: 0.45 },
    { contactId: "cust-reliance", label: "Reliance HMO", ratio: 0.25 },
    { contactId: "cust-leadway", label: "Leadway Health", ratio: 0.18 },
    { contactId: "cust-apex", label: "Apex Energy Staff Scheme", ratio: 0.12 },
  ];
  const season = [0.96, 0.98, 1.01, 1.0, 1.03, 0.98, 1.0, 1.04, 1.02, 1.05, 1.07];

  for (let m = 0; m < 11; m += 1) {
    const month = m + 1;
    const monthName = MONTH_LONG[m];
    const monthKey = `${SEED_YEAR}-${pad(month)}`;
    const growth = 1 + m * 0.004;

    revenueHeads.forEach((head, index) => {
      const amount = roundTo(head.base * growth * season[m] * (0.965 + rng() * 0.07), 10_000);
      if (head.code === "4180") {
        const partnerAmounts = hmoPartners.map((partner, partnerIndex) =>
          partnerIndex === hmoPartners.length - 1
            ? 0
            : roundTo(amount * partner.ratio, 10_000),
        );
        partnerAmounts[partnerAmounts.length - 1] =
          amount - partnerAmounts.slice(0, -1).reduce((sum, value) => sum + value, 0);
        hmoPartners.forEach((partner, partnerIndex) => {
          const day = Math.min(27, 8 + ((m * 2 + partnerIndex * 4) % 16));
          const label = head.short;
          addJournal({
            prefix: "RCP",
            date: iso(SEED_YEAR, month, day),
            reference: `HMO-${monthKey}-${pad(partnerIndex + 1)}`,
            memo: `${partner.label} remittance — ${label}, ${monthName}`,
            kind: "receipt",
            contactId: partner.contactId,
            lines: [
              { accountCode: "1102", description: `${partner.label} remittance received`, debit: partnerAmounts[partnerIndex] },
              { accountCode: head.code, description: `${head.name} — ${monthName}`, credit: partnerAmounts[partnerIndex] },
            ],
          });
        });
        return;
      }
      const bankCode = index % 3 === 1 ? "1103" : "1102";
      const day = Math.min(26, 5 + ((m * 3 + index * 5) % 19));
      addJournal({
        prefix: "RCP",
        date: iso(SEED_YEAR, month, day),
        reference: `RCT-${monthKey}-${pad(index + 1)}`,
        memo: `${head.name} collections — ${monthName}`,
        kind: "receipt",
        contactId: "cust-selfpay",
        lines: [
          { accountCode: bankCode, description: `${head.short} collections — POS, cash & transfers`, debit: amount },
          { accountCode: head.code, description: `${head.name} — ${monthName} collections`, credit: amount },
        ],
      });
    });

    /* Rental and other hospital income ------------------------------------ */
    const rentalStreams: Array<{ code: string; base: number; label: string }> = [
      { code: "7101", base: 2_400_000, label: "Shop rentals" },
      { code: "7102", base: 1_200_000, label: "Staff quarters rentals" },
      { code: "7103", base: 550_000, label: "Conference & hall rentals" },
    ];
    rentalStreams.forEach((stream, index) => {
      const amount = roundTo(stream.base * (0.97 + rng() * 0.06), 10_000);
      addJournal({
        prefix: "RCP",
        date: iso(SEED_YEAR, month, 14 + index * 3),
        reference: `INC-${monthKey}-${pad(index + 1)}`,
        memo: `${stream.label} — ${monthName}`,
        kind: "receipt",
        lines: [
          { accountCode: "1102", description: `${stream.label} received`, debit: amount },
          { accountCode: stream.code, description: `${stream.label} — ${monthName}`, credit: amount },
        ],
      });
    });
  }

  const grantReceipts: Array<{ date: string; code: string; amount: number; bankCode: string; reference: string; memo: string }> = [
    { date: "2026-03-18", code: "7201", amount: 45_000_000, bankCode: "1105", reference: "GRT-2026-01", memo: "State health infrastructure grant — tranche 1" },
    { date: "2026-09-16", code: "7201", amount: 35_000_000, bankCode: "1105", reference: "GRT-2026-02", memo: "State health infrastructure grant — tranche 2" },
    { date: "2026-06-10", code: "7202", amount: 18_500_000, bankCode: "1103", reference: "DNR-2026-01", memo: "Maternal health equipment donor funding" },
    { date: "2026-07-22", code: "7203", amount: 12_000_000, bankCode: "1103", reference: "RSR-2026-01", memo: "Clinical research grant — first instalment" },
    { date: "2026-08-08", code: "7301", amount: 4_200_000, bankCode: "1102", reference: "SCR-2026-01", memo: "Proceeds from sale of obsolete equipment" },
  ];
  grantReceipts.forEach((receipt) => {
    addJournal({
      prefix: "RCP",
      date: receipt.date,
      reference: receipt.reference,
      memo: receipt.memo,
      kind: "receipt",
      lines: [
        { accountCode: receipt.bankCode, description: receipt.memo, debit: receipt.amount },
        { accountCode: receipt.code, description: receipt.memo, credit: receipt.amount },
      ],
    });
  });

  /* Monthly operating outflows ------------------------------------------- */
  const schedule: Array<{ code: string; base: number; supplierId: string; day: number; label: string }> = [
    { code: "5000", base: 12_500_000, supplierId: "sup-bluewave", day: 7, label: "Clinical consumables" },
    { code: "5001", base: 14_000_000, supplierId: "sup-medsource", day: 9, label: "Pharmaceuticals drawdown" },
    { code: "5002", base: 7_000_000, supplierId: "sup-bluewave", day: 12, label: "Medical & surgical supplies" },
    { code: "5003", base: 6_000_000, supplierId: "sup-randox", day: 10, label: "Laboratory reagents" },
    { code: "5004", base: 4_400_000, supplierId: "sup-lifeline", day: 15, label: "Blood & blood products" },
    { code: "5005", base: 6_000_000, supplierId: "sup-zenith", day: 16, label: "Theatre supplies" },
    { code: "5201", base: 3_000_000, supplierId: "sup-labtech", day: 18, label: "Outsourced laboratory services" },
    { code: "5202", base: 2_200_000, supplierId: "sup-imaginet", day: 18, label: "Radiology consumables" },
    { code: "5203", base: 1_100_000, supplierId: "sup-calibrate", day: 21, label: "Equipment calibration" },
    { code: "5301", base: 2_000_000, supplierId: "sup-savana", day: 6, label: "Laundry & linen services" },
    { code: "5302", base: 2_400_000, supplierId: "sup-freshkit", day: 11, label: "Patient catering" },
    { code: "5303", base: 1_600_000, supplierId: "sup-cleanpro", day: 13, label: "Clinical housekeeping" },
    { code: "6101", base: 800_000, supplierId: "sup-printworks", day: 14, label: "Stationery & printing" },
    { code: "6103", base: 1_200_000, supplierId: "sup-officemart", day: 17, label: "Office supplies" },
    { code: "6301", base: 3_000_000, supplierId: "sup-buildwell", day: 8, label: "Building maintenance" },
    { code: "6302", base: 2_600_000, supplierId: "sup-medequip", day: 19, label: "Medical equipment maintenance" },
    { code: "6303", base: 900_000, supplierId: "sup-autocare", day: 22, label: "Fleet maintenance" },
    { code: "6304", base: 1_300_000, supplierId: "sup-cobalt", day: 23, label: "IT maintenance & support" },
    { code: "6401", base: 13_500_000, supplierId: "sup-petrolink", day: 5, label: "Electricity, diesel & generator running" },
    { code: "6402", base: 1_100_000, supplierId: "sup-lagoon", day: 20, label: "Water utility" },
    { code: "6403", base: 900_000, supplierId: "sup-greenloop", day: 24, label: "Clinical waste management" },
    { code: "6501", base: 2_400_000, supplierId: "sup-anchor", day: 22, label: "Medical malpractice insurance" },
    { code: "6601", base: 1_200_000, supplierId: "sup-fiberone", day: 4, label: "Business internet services" },
    { code: "6603", base: 1_800_000, supplierId: "sup-cobalt", day: 6, label: "Hospital software licences" },
    { code: "6604", base: 900_000, supplierId: "sup-cloudbridge", day: 7, label: "Cloud hosting & backup" },
    { code: "6801", base: 1_200_000, supplierId: "sup-brandkraft", day: 25, label: "Brand awareness campaign" },
    { code: "6802", base: 800_000, supplierId: "sup-brandkraft", day: 25, label: "Community health promotion" },
    { code: "8001", base: 6_000_000, supplierId: "sup-meridian", day: 28, label: "Term loan interest" },
  ];

  let payrollMonthIndex = 0;
  let remittanceIndex = 0;

  for (let m = 0; m < 11; m += 1) {
    const month = m + 1;
    const monthName = MONTH_LONG[m];
    const monthKey = `${SEED_YEAR}-${pad(month)}`;
    const monthEnd = iso(SEED_YEAR, month, lastDayOfMonth(SEED_YEAR, month));

    schedule.forEach((item, index) => {
      const account = accountsByCode.get(item.code);
      if (!account) return;
      const day = Math.min(28, Math.max(2, item.day + ((m + index) % 3) - 1));
      const amount = roundTo(item.base * (1 + m * 0.002) * (0.97 + rng() * 0.06), 10_000);
      addJournal({
        prefix: "PV",
        date: iso(SEED_YEAR, month, day),
        reference: `PV-${monthKey}-${pad(index + 1, 3)}`,
        memo: `${monthName} ${item.label.toLowerCase()}`,
        kind: "expense",
        contactId: item.supplierId,
        lines: [
          { accountCode: item.code, description: `${item.label} — ${monthName}`, debit: amount },
          { accountCode: "1102", description: `Payment to ${contacts.find((c) => c.id === item.supplierId)?.name ?? "supplier"}`, credit: amount },
        ],
      });
    });

    /* Payroll and statutory deductions ------------------------------------ */
    const payrollBase = [
      { code: "6001", base: 26_000_000 },
      { code: "6002", base: 20_000_000 },
      { code: "6003", base: 11_000_000 },
      { code: "6004", base: 3_000_000 },
    ];
    const payrollFactor = 1 + m * 0.003;
    const payrollAmounts = payrollBase.map((item) => ({
      code: item.code,
      amount: roundTo(item.base * payrollFactor, 10_000),
    }));
    const payrollGross = payrollAmounts.reduce((sum, item) => sum + item.amount, 0);
    const paye = roundTo(payrollGross * 0.105, 10_000);
    const pension = roundTo(payrollGross * 0.09, 10_000);
    const netPay = payrollGross - paye - pension;
    addJournal({
      prefix: "PAY",
      date: iso(SEED_YEAR, month, 25),
      reference: `PAY-${monthKey}`,
      memo: `${monthName} payroll — clinical, nursing & administrative teams`,
      kind: "payroll",
      lines: [
        ...payrollAmounts.map((item) => ({
          accountCode: item.code,
          description: `${accountsByCode.get(item.code)?.name ?? item.code} — ${monthName}`,
          debit: item.amount,
        })),
        { accountCode: "2121", description: "PAYE deducted from staff payroll", credit: paye },
        { accountCode: "2222", description: "Pension contribution withheld", credit: pension },
        { accountCode: "1102", description: `Net salaries paid — ${monthName}`, credit: netPay },
      ],
    });
    payrollMonthIndex += 1;

    if (m < 10) {
      addJournal({
        prefix: "REM",
        date: iso(SEED_YEAR, month + 1, 10),
        reference: `REM-${monthKey}`,
        memo: `PAYE & pension remittance — ${monthName} payroll`,
        kind: "payroll-remittance",
        lines: [
          { accountCode: "2121", description: `PAYE remitted for ${monthName}`, debit: paye },
          { accountCode: "2222", description: `Pension remitted for ${monthName}`, debit: pension },
          { accountCode: "1102", description: `Statutory remittance — ${monthName} payroll`, credit: paye + pension },
        ],
      });
      remittanceIndex += 1;
    }

    /* Depreciation --------------------------------------------------------- */
    addJournal({
      prefix: "DEP",
      date: monthEnd,
      reference: `DEP-${monthKey}`,
      memo: `Depreciation — office & IT equipment, ${monthName}`,
      kind: "depreciation",
      lines: [
        { accountCode: "6901", description: "Office equipment depreciation", debit: 1_800_000 },
        { accountCode: "6902", description: "IT hardware & networking depreciation", debit: 3_900_000 },
        { accountCode: "1220", description: "Accumulated depreciation — office equipment", credit: 1_800_000 },
        { accountCode: "1225", description: "Accumulated depreciation — IT equipment", credit: 3_900_000 },
      ],
    });
  }

  void payrollMonthIndex;
  void remittanceIndex;

  /* Supplier bills --------------------------------------------------------- */
  function addSupplierBill(input: {
    supplierId: string;
    description: string;
    accountCode: string;
    issueDate: string;
    dueDate: string;
    amount: number;
  }): Bill {
    const supplier = contacts.find((contact) => contact.id === input.supplierId);
    const billId = nextId("bill");
    const journal = addJournal({
      prefix: "BILL",
      date: input.issueDate,
      reference: "",
      memo: `${supplier?.name ?? "Supplier"} — ${input.description}`,
      kind: "bill",
      contactId: input.supplierId,
      billId,
      lines: [
        { accountCode: input.accountCode, description: input.description, debit: input.amount },
        { accountCode: "2115", description: `Amount payable to ${supplier?.name ?? "supplier"}`, credit: input.amount },
      ],
    });
    journal.reference = journal.number;
    const bill: Bill = {
      id: billId,
      number: journal.number,
      supplierId: input.supplierId,
      description: input.description,
      accountCode: input.accountCode,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      amount: input.amount,
      journalId: journal.id,
      createdAt: journal.createdAt,
    };
    bills.push(bill);
    return bill;
  }

  const bill1 = addSupplierBill({
    supplierId: "sup-medequip",
    description: "Oxygen plant preventive maintenance",
    accountCode: "6302",
    issueDate: "2026-10-18",
    dueDate: "2026-11-17",
    amount: 18_500_000,
  });
  addSupplierBill({
    supplierId: "sup-anchor",
    description: "Q4 medical malpractice cover",
    accountCode: "6501",
    issueDate: "2026-10-28",
    dueDate: "2026-11-27",
    amount: 7_800_000,
  });
  const bill3 = addSupplierBill({
    supplierId: "sup-randox",
    description: "Quarterly laboratory reagent supply",
    accountCode: "5003",
    issueDate: "2026-11-08",
    dueDate: "2026-12-08",
    amount: 24_600_000,
  });
  addSupplierBill({
    supplierId: "sup-cloudbridge",
    description: "Cloud hosting & data backup — November",
    accountCode: "6604",
    issueDate: "2026-11-12",
    dueDate: "2026-12-12",
    amount: 2_850_000,
  });
  addSupplierBill({
    supplierId: "sup-petrolink",
    description: "Bulk diesel purchase — November",
    accountCode: "6401",
    issueDate: "2026-11-15",
    dueDate: "2026-12-15",
    amount: 9_200_000,
  });
  addSupplierBill({
    supplierId: "sup-cobalt",
    description: "Annual software licence renewal",
    accountCode: "6603",
    issueDate: "2026-11-20",
    dueDate: "2026-12-20",
    amount: 6_400_000,
  });

  function addBillPayment(bill: Bill, date: string, amount: number, reference: string): void {
    const supplier = contacts.find((contact) => contact.id === bill.supplierId);
    addJournal({
      prefix: "BPM",
      date,
      reference,
      memo: `Payment against ${bill.number} — ${supplier?.name ?? "supplier"}`,
      kind: "bill-payment",
      contactId: bill.supplierId,
      billId: bill.id,
      lines: [
        { accountCode: "2115", description: `Settle ${bill.number} — ${bill.description}`, debit: amount },
        { accountCode: "1102", description: `Payment to ${supplier?.name ?? "supplier"}`, credit: amount },
      ],
    });
  }
  addBillPayment(bill1, "2026-11-05", 5_000_000, "BPM-20261105");
  addBillPayment(bill3, "2026-11-20", 10_000_000, "BPM-20261120");

  /* Leave a few late-November items outstanding for the reconciliation demo */
  const lateReceipts = journals
    .filter((journal) => journal.kind === "receipt" && journal.date >= "2026-11-16" && journalTouchesBank(journal))
    .sort((a, b) => b.date.localeCompare(a.date));
  const currentUncleared = lateReceipts.find((journal) => journal.lines.some((line) => line.accountCode === "1102"));
  const savingsUncleared = lateReceipts.find(
    (journal) => journal !== currentUncleared && journal.lines.some((line) => line.accountCode === "1103"),
  );
  const expenseUncleared = [...journals]
    .reverse()
    .find((journal) => journal.kind === "expense" && journal.date >= "2026-11-20" && journal.lines.some((line) => line.accountCode === "1102"));
  [currentUncleared, savingsUncleared, expenseUncleared].forEach((journal) => {
    if (!journal) return;
    journal.cleared = false;
    delete journal.clearedAt;
  });

  const recs: AppState["reconciliations"] = {};
  for (const code of ["1102", "1103"]) {
    let ledger = 0;
    for (const journal of journals) {
      const line = journal.lines.find((entry) => entry.accountCode === code);
      if (line) ledger += line.debit - line.credit;
    }
    recs[code] = { statementBalance: ledger, lastReconciledAt: "2026-10-31" };
  }

  /* Prior-year comparatives for the P&L ----------------------------------- */
  const priorYear: Record<string, number> = {};
  const revenueFactors: Record<string, number> = {
    "4110": 0.9,
    "4120": 0.93,
    "4130": 0.88,
    "4140": 0.91,
    "4150": 0.89,
    "4160": 0.92,
    "4170": 0.9,
    "4180": 0.95,
    "7101": 0.93,
    "7102": 0.95,
    "7103": 0.89,
    "7201": 0.94,
    "7202": 0.96,
    "7203": 0.9,
    "7301": 0.88,
  };
  for (const account of accounts) {
    if (!["Income", "Other Income", "Cost of Goods Sold", "Expense"].includes(account.type)) continue;
    const current = naturalBalance(account, journals, PERIOD_START, PERIOD_END);
    if (Math.abs(current) < 0.005) {
      priorYear[account.code] = 0;
      continue;
    }
    let factor: number;
    if (account.type === "Income" || account.type === "Other Income") {
      factor = revenueFactors[account.code] ?? 0.93;
    } else if (account.type === "Cost of Goods Sold") {
      factor = 0.91;
    } else if (account.code.startsWith("8")) {
      factor = 0.95;
    } else {
      factor = 0.92;
    }
    priorYear[account.code] = roundTo(current * factor, current >= 10_000_000 ? 10_000 : 1_000);
  }

  journals.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.id.localeCompare(b.id);
  });

  return {
    version: 1,
    accounts,
    journals,
    contacts,
    employees: EMPLOYEES,
    bills,
    reconciliations: recs,
    priorYear,
    settings: {
      companyName: "Sahad Hospitals Ltd",
      periodStart: PERIOD_START,
      periodEnd: PERIOD_END,
      fiscalYear: "2026",
      periodLabel: "November 2026",
      currency: "NGN",
      preparedBy: AUTHOR,
      demoMode: true,
    },
  };
}

/** Keeps TypeScript honest about a helper that is useful when debugging totals. */
export function accountNormalSide(account: Account): "debit" | "credit" {
  return isDebitNature(account.type) ? "debit" : "credit";
}
