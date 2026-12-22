# Sahad Hospitals · Accounting MVP

A browser-only accounting workspace built around one idea: **every number begins with a posted journal**.

The app takes Sahad Hospitals’ uploaded chart of accounts, adds the posting accounts a working ledger needs, and wraps it in a calm finance workspace for patient collections, supplier bills, bank reconciliation and management reporting.

> **Illustrative demo data only.** Names, contacts, amounts and transactions are seeded for demonstration — they are not real supplier relationships, patient records or financial statements. No patient information is used. The sign-in is a front-end demo gate, not production authentication.

![Sahad dashboard](docs/screenshots/02-dashboard.png)

## Management application pack

A board-ready written application for the transition from QuickBooks Online to the bespoke solution is included for submission to the Management of Sahad Hospitals Ltd. It sets out the QBO comparison, the bespoke advantages, a cost comparison, the phased transition and controls, the decision requested, and a QBO menu coverage map.

- [Management application — submission PDF](docs/Sahad-Bespoke-Accounting-Application.pdf)
- [Management application — editable Word copy](docs/Sahad-Bespoke-Accounting-Application.docx)
- [Application HTML/CSS source and build scripts](docs/application-source)

The financial proposition in the pack is the one agreed for the meeting: the recurring software fee stays at **$50 per month (approximately $600 per year)**; the only additional cost is a **one-off logistics cost of development estimated at ₦500,000**; **no separate development fee** is charged. The pack is submitted by **Asaa Royals Associates**.

## Stakeholder questionnaire & share kit

The app now includes a public, mobile-first questionnaire for everyone who touches or depends on Sahad’s financial information — not just the finance team.

| Page | Link after deploying the updated app |
|---|---|
| Questionnaire (no login required) | `https://<your-sahad-domain>/feedback` |
| Share kit for the project coordinator | `https://<your-sahad-domain>/feedback/share` |

The share kit creates the form link from the live domain, a ready-to-edit WhatsApp invitation, a downloadable QR code, and a few simple distribution tips. Signed-in workspace users can also open it from **Account menu → Share feedback form**.

### What the questionnaire asks

It takes **about 5–7 minutes** and covers five short sections:

1. **About you** — name (optional), role, department/unit, relationship to the accounting process, frequency of use and devices.
2. **Your work** — current QBO tasks, a typical week, where information comes from today.
3. **Your experience** — what works, a real story of when the current system got in the way, workarounds and biggest frustrations.
4. **Your wish list** — the one change that matters most, seven 1–5 importance ratings, what would delight them and what to avoid.
5. **Rollout & final thoughts** — support that would help them start confidently, concerns, preferred update channel, follow-up consent/contact and anything else.

Every step validates required answers and explains what is missing. Answers are saved as a local draft on the respondent’s device, so a refresh does not lose progress. At the end, a review screen lets them edit any section and send the complete structured response in whichever way is easiest:

- **Send via WhatsApp** — opens WhatsApp with the formatted answers ready to send.
- **Copy answers** — copies the full structured response to paste into WhatsApp, email or a form.
- **Download .txt** — saves the response as a text file.
- **Send by email** — shown when an email recipient is configured.

Nothing is submitted automatically, and no response data is stored on the website. Replies arrive through WhatsApp, email or the respondent’s copied/downloaded text file. This keeps the static Vercel deployment private and avoids collecting hospital data in a demo database.

### Sending replies straight to one inbox

By default, the WhatsApp button uses WhatsApp’s contact chooser so the respondent can pick the project contact to send to. For a smoother rollout, set these Vercel environment variables and redeploy:

```text
VITE_FEEDBACK_WHATSAPP_NUMBER=2348012345678   # international format, digits only
VITE_FEEDBACK_EMAIL=feedback@your-domain.com  # optional email handoff
```

With the WhatsApp number set, respondents get a direct chat with the project coordinator when they press **Send via WhatsApp**. The share kit’s “Where replies go” panel shows whether each route is configured.

The share kit also works on phones: link, invitation, QR download and coordinator settings are all in one page. Use the QR code on printed notices or at meetings.

![Stakeholder questionnaire welcome](docs/screenshots/feedback-01-welcome.png)

![Share kit](docs/screenshots/feedback-05-share-kit.png)

## Run it

Requirements: Node.js 20+ and pnpm.

```bash
cd sahad
pnpm install
pnpm dev
```

Open the URL printed by Vite. For a production build:

```bash
pnpm typecheck
pnpm build
pnpm preview
```

### Demo sign-in

| Field | Value |
|---|---|
| Email | `finance@sahadhospitals.ng` |
| Password | `Sahad2026!` |

The login screen has **Use demo access** and **Fill in demo details** shortcuts. “Keep me signed in” stores the demo session in local storage; otherwise it stays in session storage.

## What is inside

| Area | What works |
|---|---|
| **Login** | Split-screen branded sign-in, validation, show/hide password, demo autofill, remember-me session. |
| **Dashboard** | Cash, patient collections, total spend and surplus; monthly collections vs spend chart; collection mix donut; revenue-head snapshot; November close checklist; recent journals. |
| **Chart of accounts** | All 114 accounts from the supplied workbook plus 21 clearly marked MVP additions; search, type/source filters, pagination, account drawer, recent movements, add-account flow. |
| **Journal entries** | Register with status tabs, search, CSV export and pagination. New-entry composer supports General, Receipt and Expense templates, debits/credits, balance helper, Save draft and Post. Drafts can be edited/deleted; posted journals can be reversed with a full audit trail. |
| **Revenue by head** | Collections attributed to the eight patient revenue heads; prior-year comparison, share, monthly trend, mix, per-head drawer, CSV export. |
| **Receipts** | Every posted receipt (patient collections, HMO/corporate remittances, rentals, grants), filters, search, pagination, CSV export, click-through to the journal. |
| **Expenses** | Spend overview by category and account, monthly stacked cost chart, cost mix, top accounts, recent expense journals, CSV export. |
| **Bills** | Supplier bill register with accrual accounting, due/overdue/partial/paid status, new bill modal, payment modal, payment history, tie-out to Accounts Payable (2115), CSV export. |
| **Banking** | Four bank/cash account cards, money in/out by month, filterable bank transaction register, CSV export. |
| **Reconcile** | Current and savings account workspaces, uncleared/all entry tabs, search, pagination, checkbox clearing, editable statement balance, live difference and completion step. |
| **Reports** | Four letterhead-style reports using NCSP-style financial statement presentation: Statement of Profit or Loss, Statement of Financial Position, Trial Balance and General Ledger. Date controls, account detail toggle, CSV export, print / Save as PDF. |
| **Directories** | Customers (HMOs, corporate schemes, self-pay, leads), suppliers, and team roster; add-contact/add-member modals; collected/spend attributed from journals. |
| **Workspace tools** | Global search (`Ctrl/⌘ K`), Quick create menu, notifications, JSON backup, reset-to-demo, responsive/mobile navigation and print styles. |

### More screenshots

- [Login](docs/screenshots/01-login.png)
- [Chart of accounts](docs/screenshots/03-accounts.png)
- [Journal entries](docs/screenshots/04-journals.png)
- [New journal](docs/screenshots/05-journal-composer.png)
- [Revenue by head](docs/screenshots/06-revenue.png)
- [Expenses](docs/screenshots/08-expenses.png)
- [Bills](docs/screenshots/09-bills.png)
- [Banking](docs/screenshots/10-banking.png)
- [Reconciliation](docs/screenshots/11-reconcile.png)
- [Statement of profit or loss](docs/screenshots/12-reports-pl.png)
- [Statement of financial position](docs/screenshots/13-reports-bs.png)
- [Trial balance](docs/screenshots/14-reports-tb.png)
- [General ledger](docs/screenshots/15-reports-gl.png)
- [Mobile login](docs/screenshots/mobile-01-login.png) · [Mobile dashboard](docs/screenshots/mobile-02-dashboard.png)

### Sample exported PDFs

These were generated from the built app’s own print stylesheet, not from a separate report builder:

- [Statement of profit or loss](docs/sahad-statement-of-profit-or-loss.pdf)
- [Statement of financial position](docs/sahad-statement-of-financial-position.pdf)
- [Trial balance](docs/sahad-trial-balance.pdf)
- [General ledger — Outpatient Consultations](docs/sahad-general-ledger-sample.pdf)

## Accounting design

### Revenue is recorded from receipts

Sahad’s hospital system already handles charging and patient billing. This MVP deliberately does **not** rebuild that. The finance team records money received through a receipt journal:

```text
Dr  Cash at Bank – Current / Savings account   ₦x
Cr  Patient revenue head (4110–4180)             ₦x
```

The **Revenue by head** page is derived live from the credit side of the ledger for accounts 4110–4180. Rentals, grants and other income use the original 7100/7200/7300 accounts and appear under other income. A general journal that credits a revenue account is reflected in the same figures.

### Bills use a two-stage accrual

Entering a supplier bill posts:

```text
Dr  Expense or asset account   ₦gross
Cr  Accounts Payable (2115)     ₦gross
```

Recording a payment posts:

```text
Dr  Accounts Payable (2115)   ₦amount
Cr  Bank account                ₦amount
```

Bill balances are computed from these journals. The Bills page shows a live tie-out to the 2115 control account. Part payments and overpayments are prevented.

### Drafts never reach the numbers

All balances, reports, receivables/payables tie-outs, charts and revenue summaries include only non-draft journals. A draft can be edited or deleted. Once posted, an entry can only be reversed; the original and the reversal both remain visible and net to zero. Bill-linked journals are managed from Bills and cannot be silently reversed from the register.

### The statements

- **Statement of profit or loss:** patient revenue heads, cost of sales, gross profit, operating expense groups, operating profit, other income, finance costs and surplus before tax. Prior-year comparatives are provided for the seeded year-to-date view and can be expanded to account-level lines.
- **Statement of financial position:** current/non-current assets, current/non-current liabilities, retained earnings and current-period surplus. The accounting equation is shown live.
- **Trial balance:** debit/credit net balances for every account, with zero-balance accounts optional and a debit=credit check.
- **General ledger:** opening balance, posted movements, running balance and closing balance for any account and date range.

Reports are unaudited management accounts. “Print / Save PDF” produces a clean A4 copy using the browser print dialog. CSV exports are available for every report and register.

### Opening balances and period

The demo is a **November 2026 close** dataset: FY 2026, 1 January to 30 November 2026. Opening balances are in a balanced, posted opening journal (OB-2026-0001). New journal dates are restricted to the open period; new bills cannot be dated after 30 November; due dates may fall in December. Prior-year comparatives (FY 2025) are seeded figures intended for demonstration.

### Chart of accounts provenance

`src/data/coa.ts` is generated from `Sahad CoA Upload.xlsx` (sheet `COA`) and contains **114 accounts unchanged**. `scripts/import-coa.py` repeats the conversion if the workbook changes.

The uploaded chart had no patient revenue heads, trade receivables, accounts payable control, salary accounts, utilities or depreciation expense. The MVP adds **21 accounts**, marked `MVP addition` in the chart of accounts, so the ledger can actually post:

| Code | Account | Why it was added |
|---|---|---|
| 1130, 1131 | Patient Receivables; HMO Receivables | Receivable controls |
| 2115 | Accounts Payable | Supplier bill accrual and settlement |
| 4110–4180 | Eight patient service revenue heads | Collections reporting |
| 6001–6005 | Medical, nursing, administrative, locum & welfare | Payroll posting |
| 6401–6403 | Electricity & Diesel; Water; Waste Management | Utilities |
| 6901–6902 | Depreciation – Office / IT Equipment | Monthly depreciation |

The original 114 accounts are not renamed or recoded. The chart includes inactive-in-demo accounts at zero, still available for future use.

## Seeded demo scenario

- 25 mock suppliers, 7 customer relationships, 12 team members.
- 11 months of patient collections across eight heads, HMO/corporate split remittances into four partners, rental income, grants and scrap proceeds.
- Monthly payroll with PAYE and pension deductions plus remittances; monthly clinical supplies, repairs, utilities, software, insurance, marketing, interest and depreciation.
- Six supplier bills (two overdue, one part-paid, three open) and two payments, tying to Accounts Payable of ₦54,350,000 at 30 November 2026.
- Three late-November bank lines left uncleared so the reconciliation and close checklist can be exercised immediately. Complete them in **Reconcile** to unlock “Complete reconciliation”.
- Seed totals (all derived from journals): patient collections ₦2.337b; total spend ₦1.932b; surplus before tax ₦565.6m; total assets ₦8.03b; balanced statement of financial position.

All data is deterministic and regenerated by **Reset demo data**. The reset returns journals, bills, new accounts, contacts, team members and reconciliations to this starting point.

## Project structure

```text
sahad/
├─ public/                 Sahad logo and favicon
├─ scripts/                COA importer, visual/e2e checks, diagnostics
├─ docs/screenshots/       Fresh browser captures from the built app
├─ src/
│  ├─ components/          App shell, UI primitives, contact modal
│  ├─ context/             LocalStorage-backed workspace + session state
│  ├─ data/                Generated 114-account COA and deterministic seed
│  ├─ lib/                 Accounting engine, formatting, export helpers
│  ├─ pages/               One file per workflow
│  ├─ App.tsx              Routes and auth guard
│  ├─ main.tsx             Entry point
│  ├─ styles.css           Design system, responsive layout and print rules
│  └─ types.ts             Shared domain types
├─ vercel.json             SPA rewrites for Vercel
├─ pnpm-workspace.yaml     pnpm 11 build-script approval for esbuild
└─ package.json
```

### Accounting engine

The core functions live in [`src/lib/accounting.ts`](src/lib/accounting.ts). Every calculation reads the posted journal lines rather than caching balances. That keeps a newly posted receipt, bill, payment or reversal consistent everywhere.

### Browser persistence

State is stored under `sahad.accounting.state.v1` in local storage. The demo session uses `sahad.accounting.session.v1` in local or session storage. **Account menu → Download workspace data** exports a JSON backup. There is no server, database, analytics or network call in the app runtime.

## Deploying to Vercel

The folder is Vercel-ready.

1. Push the `sahad` folder to a Git repository, or run `vercel` from this folder with the Vercel CLI.
2. Import the project in Vercel.
3. Keep the detected **Vite** settings: install `pnpm install`, build `pnpm run build`, output `dist`.
4. Deploy. `vercel.json` rewrites unknown paths to `index.html`, so refresh/deep links such as `/reports?type=bs` work.

`pnpm-workspace.yaml` must stay in the folder. The project pins pnpm 11, which exits with `ERR_PNPM_IGNORED_BUILDS` if a dependency with a lifecycle script has not been reviewed. That file explicitly allows the single required script — esbuild’s native-binary `postinstall`. A clean `pnpm install --frozen-lockfile` passes with it in place. If you change dependencies and pnpm reports another build script to review, add an explicit `true` or `false` entry for it under `allowBuilds` rather than disabling the check globally.

No server functions or database are required for this MVP. It is a static SPA. Two optional Vercel environment variables (`VITE_FEEDBACK_WHATSAPP_NUMBER` and `VITE_FEEDBACK_EMAIL`) route questionnaire replies to one inbox; see the questionnaire section above and [`.env.example`](.env.example). If this moves beyond demonstration, replace the demo login with a real auth provider and a shared persistence/API layer before handling real hospital data.

### Connect the folder to GitHub for automatic deployments

Git is not installed on the current PC by default. Install it first:

```powershell
winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
```

Open a new PowerShell window after installation and run `git --version` to confirm. Then configure your identity once:

```powershell
git config --global user.name "Your Name"
git config --global user.email "your-github-email@example.com"
```

Create an empty repository on GitHub (for example `sahad-accounting`; private is recommended). Do **not** add a README, `.gitignore` or licence through GitHub, because the folder already has its own files.

```powershell
cd C:\Harness\sahad
git init -b main
git add .
git status
```

Check that `node_modules`, `dist`, `.vercel`, `.env` and `.env.local` are **not** listed. Then commit and push:

```powershell
git commit -m "Initial Sahad accounting app"
git remote add origin https://github.com/<your-github-username>/sahad-accounting.git
git push -u origin main
```

When Git asks you to sign in, use your GitHub account in the browser, or a personal access token through Windows Credential Manager. Never put a token in a file inside the project.

To connect Vercel to GitHub you can either:

- **Keep the current live project:** open it in Vercel → **Settings → Git → Connect Git Repository** → select the `sahad-accounting` repository and set the production branch to `main`. If this is the first connection, authorise the Vercel GitHub app for that repository.
- **Create a new project from GitHub:** Vercel → **Add New → Project** → import the repository. Then assign the existing production domain to the new project if you want the same URL.

Use the repository root (the folder containing `package.json`) as the Vercel root directory. The included [vercel.json](vercel.json) sets the Vite build command (`pnpm run build`) and output directory (`dist`). Add the two optional feedback environment variables under **Settings → Environment Variables** if you want replies to go straight to one inbox, then redeploy.

For every future update:

```powershell
cd C:\Harness\sahad
git status
git add .
git commit -m "Describe the change"
git push
```

Vercel automatically builds each push to `main` for production. Other branches and pull requests get preview URLs. Run `git pull` before starting work on another computer.

## Quality checks

```bash
pnpm typecheck
pnpm build

# with `pnpm preview -- --port 4173` running in another terminal:
node scripts/e2e-check.mjs
node scripts/feedback-check.mjs
node scripts/visual-check.mjs
node scripts/responsive-check.mjs
pnpm pdf:samples
```

`scripts/e2e-check.mjs` exercises login, journal lifecycle (draft → post → reverse), receipt/revenue update, account creation, bill + payment + tie-out, reconciliation, search, persistence and reset. `scripts/visual-check.mjs` captures every page at 1440px and reports browser/console errors.

The browser checks use `playwright-core` against locally installed Chrome. Override with `CHROME_PATH` if Chrome is elsewhere, and `SAHAD_URL` if the preview is on another URL.

## Known MVP boundaries

- Single-user, browser-local demo; no multi-user roles, approval workflow, server audit log or real authentication.
- No bank feeds or statement import; reconciliation is a manual clearing workspace against a statement balance the accountant enters.
- No patient billing, charge capture, HMO claims, inventory sub-ledger, fixed-asset register, payroll tax engine or tax return filing. Those remain outside the brief or in Sahad’s operational systems.
- No period lock or year-end close process yet. The ledger is open for adjustments inside 1 Jan–30 Nov 2026; “Complete reconciliation” records a close date but does not lock journals.
- Company income tax expense is not calculated; the statement is labelled surplus before tax. A `2124 Company Income Tax Payable` account exists on the uploaded chart for future manual journals.
- JSON backup is export-only. Importing a backup is not part of this MVP.
- Reports use seeded prior-year comparatives only for the full year-to-date view. A date-filtered P&L shows the current period only.

## Design notes

The UI blends the familiar QBO-shaped sidebar and registers with a more considered finance visual language: Fraunces headings, Manrope interface text, JetBrains Mono for figures and references, forest green for the ledger’s primary actions, navy for stability and a warm gold for spending. Cards, tables and modals are hand-built CSS to keep the bundle lean and the typography consistent. Charts use Recharts; icons use Lucide; toasts use Sonner.

All source files are in this folder. The app does not depend on the NCSP codebase at runtime; NCSP informed the reporting structure and accounting discipline (posted-only figures, readable statements, prior-year comparison, print/export).
