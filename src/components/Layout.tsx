import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { NavLink, Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  CircleDollarSign,
  Download,
  FileText,
  Landmark,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  Plus,
  Receipt,
  RotateCcw,
  Scale,
  Search,
  Share2,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import {
  billBalance,
  getBankLedgerState,
  getOutstandingBills,
  journalAmount,
} from "../lib/accounting";
import { cls, downloadJson, formatDate, nairaShort } from "../lib/format";
import { Logo, Modal, Button } from "./ui";

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  end?: boolean;
}

interface NavSection {
  label?: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Accounting",
    items: [
      { to: "/accounts", label: "Chart of accounts", icon: ListTree },
      { to: "/journals", label: "Journal entries", icon: BookOpen },
      { to: "/banking", label: "Bank transactions", icon: Landmark },
      { to: "/reconcile", label: "Reconcile", icon: Scale },
      { to: "/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  {
    label: "Sales & get paid",
    items: [
      { to: "/revenue", label: "Revenue by head", icon: CircleDollarSign },
      { to: "/receipts", label: "Receipts", icon: Receipt },
      { to: "/customers", label: "Customers", icon: Users },
    ],
  },
  {
    label: "Expenses & bills",
    items: [
      { to: "/expenses", label: "Expenses", icon: Wallet },
      { to: "/bills", label: "Bills", icon: FileText },
      { to: "/suppliers", label: "Suppliers", icon: Building2 },
    ],
  },
  {
    label: "People",
    items: [{ to: "/team", label: "Team", icon: User }],
  },
];

const ALL_PAGES: Array<{ label: string; to: string; keywords: string }> = [
  { label: "Dashboard", to: "/", keywords: "overview home kpi performance summary" },
  { label: "Chart of accounts", to: "/accounts", keywords: "coa accounts gl ledger" },
  { label: "Journal entries", to: "/journals", keywords: "journals jv general ledger double entry" },
  { label: "New journal entry", to: "/journals/new", keywords: "create post record journal" },
  { label: "Bank transactions", to: "/banking", keywords: "cash bank accounts savings" },
  { label: "Reconcile", to: "/reconcile", keywords: "reconciliation bank statement cleared" },
  { label: "Reports", to: "/reports", keywords: "profit loss balance sheet trial balance general ledger financial statements" },
  { label: "Revenue by head", to: "/revenue", keywords: "collections patient income hmo sales" },
  { label: "Receipts", to: "/receipts", keywords: "receipt collections cash bank register" },
  { label: "Customers", to: "/customers", keywords: "clients hmO corporate patient" },
  { label: "Expenses", to: "/expenses", keywords: "spend costs opex suppliers payroll" },
  { label: "Bills", to: "/bills", keywords: "payables accounts payable supplier invoice" },
  { label: "Suppliers", to: "/suppliers", keywords: "vendors suppliers directory" },
  { label: "Team", to: "/team", keywords: "employees staff payroll people" },
];

function useDismissable(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state } = useApp();
  const location = useLocation();
  useEffect(() => {
    onClose();
  }, [location.pathname, onClose]);

  const draftCount = state.journals.filter((journal) => journal.status === "draft").length;
  const overdueCount = getOutstandingBills(state).filter(
    (bill) => bill.dueDate < state.settings.periodEnd && billBalance(state, bill) > 0,
  ).length;
  const unclearedCount =
    getBankLedgerState(state, "1102").unclearedCount + getBankLedgerState(state, "1103").unclearedCount;
  const totalChecks = draftCount + overdueCount + unclearedCount;

  return (
    <>
      <div
        className={cls("sidebar-backdrop", open && "is-open")}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={cls("sidebar", open && "is-open")} aria-label="Primary navigation">
        <div className="sidebar__head">
          <Link to="/" className="sidebar__brand-link" aria-label="Sahad Hospitals dashboard">
            <Logo />
          </Link>
          <button type="button" className="icon-btn sidebar__close" onClick={onClose} aria-label="Close menu">
            <X size={19} />
          </button>
        </div>
        <div className="sidebar__workspace">
          <span className="workspace-mark">SH</span>
          <div>
            <p>Sahad Hospitals Ltd</p>
            <span>Finance workspace</span>
          </div>
          <span className="workspace-caret">
            <ChevronDown size={14} />
          </span>
        </div>
        <nav className="sidebar__nav">
          {NAV_SECTIONS.map((section) => (
            <div className="nav-section" key={section.label ?? "overview"}>
              {section.label && <p className="nav-section__label">{section.label}</p>}
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => cls("nav-item", isActive && "is-active")}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar__foot">
          <div className="close-card">
            <div className="close-card__top">
              <span className="close-card__eyebrow">November close</span>
              <span className={cls("close-card__status", totalChecks === 0 && "is-clear")}>
                {totalChecks === 0 ? "Clear" : `${totalChecks} open`}
              </span>
            </div>
            <p className="close-card__title">
              {totalChecks === 0 ? "Books are ready for review" : "A few items still need a look"}
            </p>
            <div className="close-card__checks">
              <span>
                <Check size={12} /> Ledger balanced
              </span>
              <span className={totalChecks > 0 ? "is-warm" : undefined}>
                <span className="close-card__dot" /> {totalChecks} open items
              </span>
            </div>
            <Link to="/reconcile" className="close-card__link">
              Open reconciliation <ArrowRight size={13} />
            </Link>
          </div>
          <p className="sidebar__fineprint">Demo workspace · local browser data</p>
        </div>
      </aside>
    </>
  );
}

function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timeout = window.setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const q = query.trim().toLowerCase();
  const accounts = useMemo(
    () =>
      state.accounts
        .filter((account) => !q || `${account.code} ${account.name} ${account.type}`.toLowerCase().includes(q))
        .slice(0, q ? 6 : 0),
    [state.accounts, q],
  );
  const journals = useMemo(
    () =>
      [...state.journals]
        .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
        .filter(
          (journal) =>
            !q ||
            `${journal.number} ${journal.reference} ${journal.memo} ${journal.status}`.toLowerCase().includes(q),
        )
        .slice(0, q ? 6 : 4),
    [state.journals, q],
  );
  const contacts = useMemo(
    () =>
      state.contacts
        .filter((contact) => q && `${contact.name} ${contact.category} ${contact.kind}`.toLowerCase().includes(q))
        .slice(0, q ? 4 : 0),
    [state.contacts, q],
  );
  const pages = useMemo(
    () =>
      ALL_PAGES.filter((page) => !q || `${page.label} ${page.keywords}`.toLowerCase().includes(q)).slice(
        0,
        q ? 4 : 5,
      ),
    [q],
  );
  const bills = useMemo(
    () =>
      state.bills
        .filter((bill) => q && `${bill.number} ${bill.description}`.toLowerCase().includes(q))
        .slice(0, 4),
    [state.bills, q],
  );
  const hasResults = accounts.length + journals.length + contacts.length + pages.length + bills.length > 0;

  if (!open) return null;
  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="modal-backdrop command-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="command" role="dialog" aria-modal="true" aria-label="Search Sahad">
        <div className="command__search">
          <Search size={19} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search journals, accounts, people, bills…"
            aria-label="Search across the workspace"
          />
          <kbd>ESC</kbd>
        </div>
        <div className="command__results">
          {!hasResults && (
            <div className="command__empty">
              <p>No matches for “{query}”</p>
              <span>Try a journal number, account code, supplier or description.</span>
            </div>
          )}
          {pages.length > 0 && (
            <div className="command__group">
              <p>Go to</p>
              {pages.map((page) => {
                return (
                  <button key={page.to} type="button" onClick={() => go(page.to)} className="command__item">
                    <span className="command__icon command__icon--green">
                      <ArrowRight size={15} />
                    </span>
                    <span className="command__copy">
                      <strong>{page.label}</strong>
                      <small>{page.to === "/" ? "Workspace overview" : "Workspace page"}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {journals.length > 0 && (
            <div className="command__group">
              <p>{q ? "Journals" : "Recent journals"}</p>
              {journals.map((journal) => (
                <button
                  key={journal.id}
                  type="button"
                  onClick={() => go(`/journals/${journal.id}`)}
                  className="command__item"
                >
                  <span className="command__icon command__icon--navy">
                    <BookOpen size={15} />
                  </span>
                  <span className="command__copy">
                    <strong>{journal.memo}</strong>
                    <small>
                      {journal.number} · {formatDate(journal.date)} · {nairaShort(journalAmount(journal))}
                    </small>
                  </span>
                  <span className={`command__status command__status--${journal.status}`}>{journal.status}</span>
                </button>
              ))}
            </div>
          )}
          {accounts.length > 0 && (
            <div className="command__group">
              <p>Accounts</p>
              {accounts.map((account) => (
                <button
                  key={account.code}
                  type="button"
                  onClick={() => go(`/accounts?account=${account.code}`)}
                  className="command__item"
                >
                  <span className="command__icon command__icon--neutral">
                    <ListTree size={15} />
                  </span>
                  <span className="command__copy">
                    <strong>
                      {account.code} · {account.name}
                    </strong>
                    <small>{account.type}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
          {contacts.length > 0 && (
            <div className="command__group">
              <p>Customers & suppliers</p>
              {contacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => go(contact.kind === "customer" ? "/customers" : "/suppliers")}
                  className="command__item"
                >
                  <span className="command__icon command__icon--green">
                    {contact.kind === "customer" ? <Users size={15} /> : <Building2 size={15} />}
                  </span>
                  <span className="command__copy">
                    <strong>{contact.name}</strong>
                    <small>
                      {contact.kind === "customer" ? "Customer" : "Supplier"} · {contact.category}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          )}
          {bills.length > 0 && (
            <div className="command__group">
              <p>Bills</p>
              {bills.map((bill) => (
                <button key={bill.id} type="button" onClick={() => go("/bills")} className="command__item">
                  <span className="command__icon command__icon--amber">
                    <FileText size={15} />
                  </span>
                  <span className="command__copy">
                    <strong>{bill.description}</strong>
                    <small>
                      {bill.number} · {formatDate(bill.dueDate)} · {nairaShort(billBalance(state, bill))} outstanding
                    </small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="command__foot">
          <span>
            <kbd>↵</kbd> open
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
          <span className="command__foot-note">Searching this browser workspace</span>
        </div>
      </div>
    </div>
  );
}

function Topbar({
  onOpenMenu,
  onOpenSearch,
}: {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}) {
  const { state, user, logout, resetDemo } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const createRef = useDismissable(createOpen, () => setCreateOpen(false));
  const notifRef = useDismissable(notifOpen, () => setNotifOpen(false));
  const userRef = useDismissable(userOpen, () => setUserOpen(false));

  const drafts = state.journals.filter((journal) => journal.status === "draft");
  const overdue = getOutstandingBills(state).filter((bill) => bill.dueDate < state.settings.periodEnd);
  const uncleared = getBankLedgerState(state, "1102").unclearedCount + getBankLedgerState(state, "1103").unclearedCount;
  const attentionCount = drafts.length + overdue.length + uncleared;

  const quickLinks = [
    { to: "/journals/new", label: "New journal entry", hint: "General double-entry", icon: BookOpen },
    { to: "/journals/new?template=receipt", label: "Record a receipt", hint: "Patient or scheme collection", icon: Receipt },
    { to: "/journals/new?template=expense", label: "Record an expense", hint: "Paid from a bank account", icon: Wallet },
    { to: "/bills?new=1", label: "Enter a supplier bill", hint: "Accrue it to accounts payable", icon: FileText },
    { to: "/accounts?new=1", label: "Add an account", hint: "Extend the chart of accounts", icon: ListTree },
  ];

  return (
    <header className="topbar no-print">
      <div className="topbar__left">
        <button type="button" className="icon-btn topbar__menu" onClick={onOpenMenu} aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <span className="topbar__period-chip">
          <span className="topbar__pulse" /> FY {state.settings.fiscalYear} · November close
        </span>
      </div>
      <button type="button" className="topbar__search" onClick={onOpenSearch}>
        <Search size={17} />
        <span>Search journals, accounts, bills…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <div className="topbar__right">
        <div className="menu-root" ref={createRef}>
          <button
            type="button"
            className="btn btn--primary btn--sm topbar__create"
            onClick={() => setCreateOpen((value) => !value)}
            aria-expanded={createOpen}
            aria-haspopup="menu"
          >
            <Plus size={16} /> <span>Create</span> <ChevronDown size={13} />
          </button>
          {createOpen && (
            <div className="popover popover--create" role="menu">
              <p className="popover__label">Quick create</p>
              {quickLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link key={link.to} to={link.to} className="popover__item" role="menuitem" onClick={() => setCreateOpen(false)}>
                    <span className="popover__icon">
                      <Icon size={16} />
                    </span>
                    <span>
                      <strong>{link.label}</strong>
                      <small>{link.hint}</small>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        <div className="menu-root" ref={notifRef}>
          <button
            type="button"
            className="icon-btn topbar__bell"
            onClick={() => setNotifOpen((value) => !value)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell size={18} />
            {attentionCount > 0 && <span className="notification-dot">{attentionCount}</span>}
          </button>
          {notifOpen && (
            <div className="popover popover--notifications" role="menu">
              <div className="popover__heading">
                <strong>Needs attention</strong>
                <span>{state.settings.periodLabel}</span>
              </div>
              {attentionCount === 0 ? (
                <p className="popover__empty">Nothing is waiting. Your close checklist is clear.</p>
              ) : (
                <>
                  {drafts.length > 0 && (
                    <Link to="/journals?status=draft" className="notif-item" onClick={() => setNotifOpen(false)}>
                      <span className="notif-item__icon notif-item__icon--amber">
                        <BookOpen size={15} />
                      </span>
                      <span>
                        <strong>{drafts.length} draft journal{drafts.length === 1 ? "" : "s"} awaiting posting</strong>
                        <small>Drafts do not affect the ledger</small>
                      </span>
                    </Link>
                  )}
                  {overdue.length > 0 && (
                    <Link to="/bills" className="notif-item" onClick={() => setNotifOpen(false)}>
                      <span className="notif-item__icon notif-item__icon--red">
                        <FileText size={15} />
                      </span>
                      <span>
                        <strong>{overdue.length} overdue supplier bill{overdue.length === 1 ? "" : "s"}</strong>
                        <small>{nairaShort(overdue.reduce((sum, bill) => sum + billBalance(state, bill), 0))} outstanding</small>
                      </span>
                    </Link>
                  )}
                  {uncleared > 0 && (
                    <Link to="/reconcile" className="notif-item" onClick={() => setNotifOpen(false)}>
                      <span className="notif-item__icon notif-item__icon--blue">
                        <Scale size={15} />
                      </span>
                      <span>
                        <strong>{uncleared} bank item{uncleared === 1 ? "" : "s"} to reconcile</strong>
                        <small>Current and savings accounts</small>
                      </span>
                    </Link>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        <div className="menu-root" ref={userRef}>
          <button
            type="button"
            className="avatar-button"
            onClick={() => setUserOpen((value) => !value)}
            aria-expanded={userOpen}
            aria-haspopup="menu"
            aria-label="Account menu"
          >
            <span className="avatar">{user?.initials ?? "AO"}</span>
            <ChevronDown size={14} />
          </button>
          {userOpen && (
            <div className="popover popover--user" role="menu">
              <div className="user-card">
                <span className="avatar avatar--lg">{user?.initials ?? "AO"}</span>
                <div>
                  <strong>{user?.name ?? "Adaeze Okafor"}</strong>
                  <span>{user?.role ?? "Finance Lead"}</span>
                  <small>{user?.email}</small>
                </div>
              </div>
              <div className="popover__divider" />
              <button
                type="button"
                className="popover__item popover__item--button"
                onClick={() => {
                  downloadJson(`sahad-workspace-${state.settings.periodEnd}`, state);
                  setUserOpen(false);
                  toast.success("Workspace backup downloaded");
                }}
              >
                <span className="popover__icon">
                  <Download size={16} />
                </span>
                <span>
                  <strong>Download workspace data</strong>
                  <small>JSON backup of this browser ledger</small>
                </span>
              </button>
              <button
                type="button"
                className="popover__item popover__item--button"
                onClick={() => {
                  setUserOpen(false);
                  setResetOpen(true);
                }}
              >
                <span className="popover__icon">
                  <RotateCcw size={16} />
                </span>
                <span>
                  <strong>Reset demo data</strong>
                  <small>Restore the seeded November close</small>
                </span>
              </button>
              <Link
                to="/feedback/share"
                target="_blank"
                rel="noreferrer"
                className="popover__item"
                role="menuitem"
                onClick={() => setUserOpen(false)}
              >
                <span className="popover__icon">
                  <Share2 size={16} />
                </span>
                <span>
                  <strong>Share feedback form</strong>
                  <small>Copy link, WhatsApp invite or QR code</small>
                </span>
              </Link>
              <div className="popover__divider" />
              <button
                type="button"
                className="popover__item popover__item--button popover__item--danger"
                onClick={() => {
                  setUserOpen(false);
                  logout();
                }}
              >
                <span className="popover__icon">
                  <LogOut size={16} />
                </span>
                <span>
                  <strong>Sign out</strong>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo data?"
        subtitle="This restores the original Sahad mock ledger in this browser."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Keep my changes
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo();
                setResetOpen(false);
                toast.success("Demo workspace restored");
              }}
            >
              <RotateCcw size={15} /> Reset workspace
            </Button>
          </>
        }
      >
        <p className="modal-copy">
          Journals, bills, reconciliations, new accounts, contacts and team records you added will be replaced by the
          seeded data. Your sign-in stays active.
        </p>
      </Modal>
    </header>
  );
}

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={closeMenu} />
      <div className="app-column">
        <Topbar onOpenMenu={() => setMenuOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <main className="app-content" ref={mainRef}>
          <div className="page">
            <Suspense
              fallback={
                <div className="page-loading" aria-label="Loading workspace page">
                  <span className="page-loading__dot" />
                  <span>Opening the ledger…</span>
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <CommandPalette open={searchOpen} onClose={closeSearch} />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="not-found">
      <p className="eyebrow">404</p>
      <h1>This page isn’t in the books.</h1>
      <p>The address may have changed, or the journal you followed was moved.</p>
      <Link to="/" className="btn btn--primary">
        Back to dashboard
      </Link>
    </div>
  );
}
