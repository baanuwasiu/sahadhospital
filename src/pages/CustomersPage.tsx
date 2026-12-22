import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CircleDollarSign,
  Mail,
  Phone,
  Plus,
  Receipt,
  Users,
} from "lucide-react";
import { receiptAmountForContact, useApp } from "../context/AppContext";
import { isReceiptJournal, journalAmount } from "../lib/accounting";
import { cls, formatDate, initialsOf, naira, nairaShort, percent } from "../lib/format";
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

export function CustomersPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "lead">("all");
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => setPage(1), [query, filter]);

  const data = useMemo(() => {
    const customers = state.contacts
      .filter((contact) => contact.kind === "customer")
      .map((contact) => {
        const receipts = state.journals
          .filter(
            (journal) =>
              journal.contactId === contact.id &&
              isReceiptJournal(journal, state.accounts) &&
              journal.date >= state.settings.periodStart &&
              journal.date <= state.settings.periodEnd,
          )
          .sort((a, b) => b.date.localeCompare(a.date));
        const collected = receiptAmountForContact(state, contact.id);
        return { contact, receipts, collected };
      })
      .sort((a, b) => b.collected - a.collected || a.contact.name.localeCompare(b.contact.name));
    const total = customers.reduce((sum, item) => sum + item.collected, 0);
    return { customers, total };
  }, [state]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.customers.filter((item) => {
      if (filter !== "all" && item.contact.status !== filter) return false;
      if (!q) return true;
      return `${item.contact.name} ${item.contact.category} ${item.contact.contactName} ${item.contact.email}`
        .toLowerCase()
        .includes(q);
    });
  }, [data.customers, query, filter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selected = selectedId ? data.customers.find((item) => item.contact.id === selectedId) ?? null : null;
  const activeCount = data.customers.filter((item) => item.contact.status === "active").length;
  const leadCount = data.customers.filter((item) => item.contact.status === "lead").length;
  const topCustomer = data.customers[0];

  return (
    <>
      <PageHeader
        eyebrow="Sales & get paid · Customers"
        title={
          <>
            Customers<span className="title-dot">.</span>
          </>
        }
        subtitle="HMOs, corporate staff schemes, referring clinics and self-pay patients — with collections attributed to each."
        actions={
          <>
            <Link to="/journals/new?template=receipt" className="btn btn--outline btn--md">
              <Receipt size={16} /> Record receipt
            </Link>
            <button type="button" className="btn btn--primary btn--md" onClick={() => setAddOpen(true)}>
              <Plus size={16} /> Add customer
            </button>
          </>
        }
      />

      <div className="metric-tiles">
        <div className="metric-tile metric-tile--primary">
          <div className="metric-tile__head">
            <span className="metric-tile__icon">
              <CircleDollarSign size={18} />
            </span>
            <span>Collections attributed · YTD</span>
          </div>
          <strong title={naira(data.total)}>{nairaShort(data.total)}</strong>
          <small>Receipts linked to a customer or scheme</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Users size={17} />
            </span>
            <span>Active relationships</span>
          </div>
          <strong>{activeCount}</strong>
          <small>Paying patients, HMOs &amp; corporate schemes</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Users size={17} />
            </span>
            <span>Leads &amp; prospects</span>
          </div>
          <strong>{leadCount}</strong>
          <small>Not yet contributing collections</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <CircleDollarSign size={17} />
            </span>
            <span>Largest relationship</span>
          </div>
          <strong className="metric-tile__name">{topCustomer?.contact.name ?? "—"}</strong>
          <small>
            {topCustomer ? `${nairaShort(topCustomer.collected)} · ${percent(data.total > 0 ? (topCustomer.collected / data.total) * 100 : 0, { decimals: 1 })} of attributed collections` : "No collections yet"}
          </small>
        </div>
      </div>

      <Card padded={false} className="directory-card">
        <div className="register-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="Filter customers">
            {(["all", "active", "lead"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={filter === item}
                className={cls("filter-tab", filter === item && "is-active")}
                onClick={() => setFilter(item)}
              >
                {item === "all" ? "All relationships" : item === "active" ? "Active" : "Leads"}
                <span>
                  {item === "all" ? data.customers.length : item === "active" ? activeCount : leadCount}
                </span>
              </button>
            ))}
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search customers…" />
        </div>
        {rows.length === 0 ? (
          <div className="blank-table">
            <h3>No customers match</h3>
            <p>Try a different relationship type or clear the search.</p>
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
              <table className="data-table directory-table customers-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Primary contact</th>
                    <th>Relationship</th>
                    <th className="num">Collected YTD</th>
                    <th>Share</th>
                    <th className="num">Last receipt</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ contact, collected, receipts }) => {
                    const share = data.total > 0 ? (collected / data.total) * 100 : 0;
                    const last = receipts[0];
                    return (
                      <tr
                        key={contact.id}
                        className="row-link"
                        onClick={() => setSelectedId(contact.id)}
                        tabIndex={0}
                        onKeyDown={(event) => event.key === "Enter" && setSelectedId(contact.id)}
                      >
                        <td>
                          <div className="supplier-cell">
                            <span className="supplier-avatar supplier-avatar--customer">{initialsOf(contact.name)}</span>
                            <span>
                              <strong>{contact.name}</strong>
                              <small>{contact.category}</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="memo-cell">
                            <strong>{contact.contactName || "—"}</strong>
                            <small>{contact.email || "No email"}</small>
                          </div>
                        </td>
                        <td>
                          <Badge tone={contact.status === "active" ? "green" : "blue"} dot>
                            {contact.status === "active" ? "Active" : "Lead"}
                          </Badge>
                        </td>
                        <td className="num">
                          <strong>{naira(collected)}</strong>
                        </td>
                        <td>
                          <div className="share-cell">
                            <div className="progress-track progress-track--thin">
                              <span style={{ width: `${Math.min(100, share)}%` }} />
                            </div>
                            <span>{percent(share, { decimals: 1 })}</span>
                          </div>
                        </td>
                        <td className="num muted cell-nowrap">{last ? formatDate(last.date) : "—"}</td>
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
              <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} label="customers" />
            </div>
          </>
        )}
      </Card>

      <ContactModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        kind="customer"
        onCreated={(contact) => {
          setAddOpen(false);
          setSelectedId(contact.id);
        }}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.contact.name ?? "Customer"}
        subtitle={selected?.contact.category ?? undefined}
        footer={
          selected ? (
            <div className="drawer__footer-actions">
              <Link to="/journals/new?template=receipt" className="btn btn--primary btn--md btn--full">
                <Receipt size={15} /> Record a receipt
              </Link>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <>
            <div className="contact-drawer__hero contact-drawer__hero--customer">
              <span className="supplier-avatar supplier-avatar--customer supplier-avatar--lg">{initialsOf(selected.contact.name)}</span>
              <div>
                <strong>{selected.contact.name}</strong>
                <Badge tone={selected.contact.status === "active" ? "green" : "blue"} dot>
                  {selected.contact.status === "active" ? "Active relationship" : "Lead / prospect"}
                </Badge>
              </div>
            </div>
            <div className="contact-drawer__stats">
              <div>
                <span>Collected YTD</span>
                <strong>{naira(selected.collected)}</strong>
              </div>
              <div>
                <span>Share</span>
                <strong>{percent(data.total > 0 ? (selected.collected / data.total) * 100 : 0, { decimals: 1 })}</strong>
              </div>
              <div>
                <span>Receipts</span>
                <strong>{selected.receipts.length}</strong>
              </div>
            </div>
            <div className="contact-drawer__details">
              <div>
                <span>
                  <Users size={14} /> Primary contact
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
              <h3>Recent receipts</h3>
              <span>{selected.receipts.length} in FY 2026</span>
            </div>
            {selected.receipts.length === 0 ? (
              <p className="drawer-empty">
                No collections recorded for this relationship yet. Receipts posted to a journal will appear here.
              </p>
            ) : (
              <div className="account-movements">
                {selected.receipts.slice(0, 7).map((journal) => (
                  <button key={journal.id} type="button" className="account-movement" onClick={() => navigate(`/journals/${journal.id}`)}>
                    <span className="account-movement__date">{formatDate(journal.date, { year: false })}</span>
                    <span className="account-movement__copy">
                      <strong>{journal.memo}</strong>
                      <small>{journal.number} · {journal.reference}</small>
                    </span>
                    <span className="account-movement__amount is-credit">{naira(journalAmount(journal))}</span>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}
