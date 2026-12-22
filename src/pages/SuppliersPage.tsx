import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  FileText,
  Mail,
  Phone,
  Plus,
} from "lucide-react";
import { useApp, spendForContact } from "../context/AppContext";
import {
  accountMap,
  billBalance,
  getOutstandingBills,
  journalAmount,
} from "../lib/accounting";
import { formatDate, initialsOf, naira, nairaShort } from "../lib/format";
import { ContactModal } from "../components/ContactModal";
import {
  Badge,
  Card,
  Drawer,
  PageHeader,
  Pagination,
  SearchInput,
} from "../components/ui";

const PAGE_SIZE = 10;

export function SuppliersPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => setPage(1), [query]);

  const data = useMemo(() => {
    const suppliers = state.contacts
      .filter((contact) => contact.kind === "supplier")
      .map((contact) => {
        const spend = spendForContact(state, contact.id);
        const bills = state.bills.filter((bill) => bill.supplierId === contact.id);
        const openBills = bills.filter((bill) => billBalance(state, bill) > 0.005);
        const payable = openBills.reduce((sum, bill) => sum + billBalance(state, bill), 0);
        return { contact, spend, bills, openBills, payable };
      })
      .sort((a, b) => b.spend - a.spend);
    return { suppliers };
  }, [state]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.suppliers.filter(
      (item) =>
        !q ||
        `${item.contact.name} ${item.contact.category} ${item.contact.contactName} ${item.contact.email}`
          .toLowerCase()
          .includes(q),
    );
  }, [data.suppliers, query]);

  const totalSpend = data.suppliers.reduce((sum, item) => sum + item.spend, 0);
  const totalPayable = data.suppliers.reduce((sum, item) => sum + item.payable, 0);
  const topSupplier = data.suppliers[0];
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selected = selectedId ? data.suppliers.find((item) => item.contact.id === selectedId) ?? null : null;

  const recentActivity = useMemo(() => {
    if (!selected) return [];
    return state.journals
      .filter(
        (journal) =>
          journal.status === "posted" &&
          journal.contactId === selected.contact.id &&
          journal.date >= state.settings.periodStart &&
          journal.date <= state.settings.periodEnd,
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [selected, state.journals, state.settings.periodStart, state.settings.periodEnd]);

  return (
    <>
      <PageHeader
        eyebrow="Expenses & bills · Suppliers"
        title={
          <>
            Suppliers<span className="title-dot">.</span>
          </>
        }
        subtitle="Who Sahad buys from, how much has gone their way, and what is still owed to them."
        actions={
          <>
            <Link to="/bills?new=1" className="btn btn--outline btn--md">
              <FileText size={16} /> New bill
            </Link>
            <button type="button" className="btn btn--primary btn--md" onClick={() => setAddOpen(true)}>
              <Plus size={16} /> Add supplier
            </button>
          </>
        }
      />

      <div className="metric-tiles">
        <div className="metric-tile metric-tile--primary">
          <div className="metric-tile__head">
            <span className="metric-tile__icon">
              <Building2 size={18} />
            </span>
            <span>Supplier spend · YTD</span>
          </div>
          <strong title={naira(totalSpend)}>{nairaShort(totalSpend)}</strong>
          <small>Expense journals tagged to a supplier</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Building2 size={17} />
            </span>
            <span>Active supplier accounts</span>
          </div>
          <strong>{data.suppliers.length}</strong>
          <small>Across clinical, facilities &amp; professional services</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <FileText size={17} />
            </span>
            <span>Bills payable</span>
          </div>
          <strong>{nairaShort(totalPayable)}</strong>
          <small>{getOutstandingBills(state).length} open bills at 30 November</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Building2 size={17} />
            </span>
            <span>Largest supplier</span>
          </div>
          <strong className="metric-tile__name">{topSupplier?.contact.name ?? "—"}</strong>
          <small>{topSupplier ? `${nairaShort(topSupplier.spend)} spent YTD` : "No spend yet"}</small>
        </div>
      </div>

      <Card padded={false} className="directory-card">
        <div className="register-toolbar">
          <div>
            <p className="eyebrow">Supplier directory</p>
            <h2 className="register-title">{filtered.length} suppliers</h2>
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search suppliers…" />
        </div>
        {rows.length === 0 ? (
          <div className="blank-table">
            <h3>No suppliers found</h3>
            <p>Try a different name or clear the search.</p>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => setQuery("")}>
              Clear search
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table directory-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Primary contact</th>
                    <th className="num">Spend YTD</th>
                    <th className="num">Open bills</th>
                    <th className="num">Payable</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ contact, spend, openBills, payable }) => (
                    <tr
                      key={contact.id}
                      className="row-link"
                      onClick={() => setSelectedId(contact.id)}
                      tabIndex={0}
                      onKeyDown={(event) => event.key === "Enter" && setSelectedId(contact.id)}
                    >
                      <td>
                        <div className="supplier-cell">
                          <span className="supplier-avatar">{initialsOf(contact.name)}</span>
                          <span>
                            <strong>{contact.name}</strong>
                            <small>{contact.category}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="memo-cell">
                          <strong>{contact.contactName || "—"}</strong>
                          <small>{contact.email}</small>
                        </div>
                      </td>
                      <td className="num">
                        <strong>{naira(spend)}</strong>
                        <small className="cell-subtext">{totalSpend > 0 ? `${((spend / totalSpend) * 100).toFixed(1)}% of spend` : "—"}</small>
                      </td>
                      <td className="num">
                        {openBills.length > 0 ? <Badge tone="amber">{openBills.length} open</Badge> : <span className="muted">—</span>}
                      </td>
                      <td className="num">
                        <strong>{payable > 0 ? naira(payable) : <span className="muted">₦0</span>}</strong>
                      </td>
                      <td>
                        <ArrowRight size={15} className="row-arrow" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-card-footer">
              <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} label="suppliers" />
            </div>
          </>
        )}
      </Card>

      <ContactModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        kind="supplier"
        onCreated={(contact) => {
          setAddOpen(false);
          setSelectedId(contact.id);
        }}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.contact.name ?? "Supplier"}
        subtitle={selected?.contact.category ?? undefined}
        footer={
          selected ? (
            <div className="drawer__footer-actions">
              <Link to="/bills?new=1" className="btn btn--primary btn--md">
                <FileText size={15} /> Enter a bill
              </Link>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <>
            <div className="contact-drawer__hero">
              <span className="supplier-avatar supplier-avatar--lg">{initialsOf(selected.contact.name)}</span>
              <div>
                <strong>{selected.contact.name}</strong>
                <Badge tone="green" dot>
                  Active supplier
                </Badge>
              </div>
            </div>
            <div className="contact-drawer__stats">
              <div>
                <span>Spend YTD</span>
                <strong>{naira(selected.spend)}</strong>
              </div>
              <div>
                <span>Payable</span>
                <strong>{naira(selected.payable)}</strong>
              </div>
              <div>
                <span>Open bills</span>
                <strong>{selected.openBills.length}</strong>
              </div>
            </div>
            <div className="contact-drawer__details">
              <div>
                <span>
                  <Building2 size={14} /> Primary contact
                </span>
                <strong>{selected.contact.contactName || "Not provided"}</strong>
              </div>
              <div>
                <span>
                  <Mail size={14} /> Email
                </span>
                <strong>{selected.contact.email || "Not provided"}</strong>
              </div>
              <div>
                <span>
                  <Phone size={14} /> Phone
                </span>
                <strong>{selected.contact.phone || "Not provided"}</strong>
              </div>
            </div>
            <div className="drawer-section-heading">
              <h3>Open bills</h3>
              <span>{selected.openBills.length} outstanding</span>
            </div>
            {selected.openBills.length === 0 ? (
              <p className="drawer-empty">No outstanding bills with this supplier.</p>
            ) : (
              <div className="contact-bills-list">
                {selected.openBills.map((bill) => (
                  <Link key={bill.id} to="/bills" className="contact-bill">
                    <span>
                      <strong>{bill.description}</strong>
                      <small>{bill.number} · due {formatDate(bill.dueDate)}</small>
                    </span>
                    <strong>{naira(billBalance(state, bill))}</strong>
                    <ArrowRight size={14} />
                  </Link>
                ))}
              </div>
            )}
            <div className="drawer-section-heading">
              <h3>Recent activity</h3>
              <span>{recentActivity.length} shown</span>
            </div>
            {recentActivity.length === 0 ? (
              <p className="drawer-empty">No journals tagged to this supplier yet.</p>
            ) : (
              <div className="account-movements">
                {recentActivity.map((journal) => {
                  const line = journal.lines.find((entry) => {
                    const account = accounts.get(entry.accountCode);
                    return account && (account.type === "Expense" || account.type === "Cost of Goods Sold") && entry.debit > 0;
                  });
                  return (
                    <button key={journal.id} type="button" className="account-movement" onClick={() => navigate(`/journals/${journal.id}`)}>
                      <span className="account-movement__date">{formatDate(journal.date, { year: false })}</span>
                      <span className="account-movement__copy">
                        <strong>{journal.memo}</strong>
                        <small>{journal.number} · {accounts.get(line?.accountCode ?? "")?.name ?? journal.reference}</small>
                      </span>
                      <span className="account-movement__amount">{naira(line?.debit ?? journalAmount(journal))}</span>
                      <ArrowRight size={14} />
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}
