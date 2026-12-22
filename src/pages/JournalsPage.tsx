import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import {
  JOURNAL_KIND_LABEL,
  accountMap,
  isPosted,
  journalAmount,
} from "../lib/accounting";
import { downloadCsv, formatDate, naira, cls } from "../lib/format";
import {
  Badge,
  Card,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
} from "../components/ui";

const PAGE_SIZE = 12;
type StatusFilter = "all" | "draft" | "posted" | "reversed";

export function JournalsPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const rawStatus = params.get("status");
  const status: StatusFilter = rawStatus === "draft" || rawStatus === "posted" || rawStatus === "reversed" ? rawStatus : "all";
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const accounts = useMemo(() => accountMap(state.accounts), [state.accounts]);

  useEffect(() => {
    setPage(1);
  }, [query, status]);

  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = { all: state.journals.length, draft: 0, posted: 0, reversed: 0 };
    for (const journal of state.journals) {
      result[journal.status] += 1;
    }
    return result;
  }, [state.journals]);

  const postedTotal = useMemo(
    () =>
      state.journals
        .filter((journal) => isPosted(journal) && journal.kind !== "opening")
        .reduce((sum, journal) => sum + journalAmount(journal), 0),
    [state.journals],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.journals]
      .filter((journal) => status === "all" || journal.status === status)
      .filter((journal) => {
        if (!q) return true;
        const accountText = journal.lines
          .map((line) => `${line.accountCode} ${accounts.get(line.accountCode)?.name ?? ""} ${line.description}`)
          .join(" ");
        return `${journal.number} ${journal.reference} ${journal.memo} ${journal.kind} ${accountText}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  }, [state.journals, status, query, accounts]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const changeStatus = (next: StatusFilter) => {
    const nextParams = new URLSearchParams(params);
    if (next === "all") nextParams.delete("status");
    else nextParams.set("status", next);
    setParams(nextParams, { replace: true });
  };

  const exportRows = () => {
    if (filtered.length === 0) {
      toast.error("There is nothing to export in this view.");
      return;
    }
    downloadCsv(
      `sahad-journals-${status}-november-2026`,
      ["Date", "Journal number", "Reference", "Description", "Source", "Amount (NGN)", "Status"],
      filtered.map((journal) => [
        journal.date,
        journal.number,
        journal.reference,
        journal.memo,
        JOURNAL_KIND_LABEL[journal.kind],
        journalAmount(journal),
        journal.status,
      ]),
    );
    toast.success(`Exported ${filtered.length} journal rows`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Accounting · General ledger"
        title={
          <>
            Journal entries<span className="title-dot">.</span>
          </>
        }
        subtitle="Every figure in Sahad’s books starts here. Drafts stay out of the ledger until you post them."
        actions={
          <>
            <button type="button" className="btn btn--outline btn--md" onClick={exportRows}>
              <Download size={16} /> Export
            </button>
            <Link to="/journals/new" className="btn btn--primary btn--md">
              <Plus size={16} /> New journal
            </Link>
          </>
        }
      />

      <div className="summary-strip">
        <div className="summary-strip__item">
          <span className="summary-strip__label">Journals in the register</span>
          <strong>{counts.all}</strong>
          <small>Opening, receipts, bills, payroll and adjustments</small>
        </div>
        <div className="summary-strip__item">
          <span className="summary-strip__label">Posted value · YTD</span>
          <strong className="summary-strip__money">{naira(postedTotal)}</strong>
          <small>Excludes opening balances and drafts</small>
        </div>
        <div className="summary-strip__item">
          <span className="summary-strip__label">Awaiting posting</span>
          <strong className={cls(counts.draft > 0 && "text-amber")}>{counts.draft}</strong>
          <small>{counts.draft === 0 ? "Nothing is sitting in drafts" : "Drafts are visible only in the register"}</small>
        </div>
      </div>

      <Card padded={false} className="journals-card">
        <div className="register-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="Filter journals by status">
            {(["all", "posted", "draft", "reversed"] as StatusFilter[]).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={status === item}
                className={cls("filter-tab", status === item && "is-active")}
                onClick={() => changeStatus(item)}
              >
                {item === "all" ? "All journals" : item === "posted" ? "Posted" : item === "draft" ? "Drafts" : "Reversed"}
                <span>{counts[item]}</span>
              </button>
            ))}
          </div>
          <div className="register-toolbar__right">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search journals, accounts…"
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="blank-table">
            <h3>No journals match this view</h3>
            <p>Try a different status or clear the search.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setQuery("");
                changeStatus("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Journal</th>
                    <th>Description</th>
                    <th>Source</th>
                    <th className="num">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((journal) => {
                    const primaryDebit = journal.lines.find((line) => line.debit > 0);
                    const primaryCredit = journal.lines.find((line) => line.credit > 0);
                    return (
                      <tr
                        key={journal.id}
                        className="row-link"
                        onClick={() => navigate(`/journals/${journal.id}`)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") navigate(`/journals/${journal.id}`);
                        }}
                      >
                        <td className="cell-nowrap muted">{formatDate(journal.date)}</td>
                        <td className="cell-nowrap">
                          <div className="journal-no-cell">
                            <span className="journal-number">{journal.number}</span>
                            <small>{journal.reference}</small>
                          </div>
                        </td>
                        <td className="description-cell">
                          <strong title={journal.memo}>{journal.memo}</strong>
                          <small title={`${accounts.get(primaryDebit?.accountCode ?? "")?.name ?? ""} / ${accounts.get(primaryCredit?.accountCode ?? "")?.name ?? ""}`}>
                            {accounts.get(primaryDebit?.accountCode ?? "")?.name ?? "Multiple accounts"}
                            <span className="account-arrow">→</span>
                            {accounts.get(primaryCredit?.accountCode ?? "")?.name ?? "Multiple accounts"}
                          </small>
                        </td>
                        <td className="cell-nowrap">
                          <Badge tone={journal.kind === "receipt" ? "green" : journal.kind === "payroll" ? "blue" : journal.kind === "bill" ? "amber" : "neutral"}>
                            {JOURNAL_KIND_LABEL[journal.kind]}
                          </Badge>
                        </td>
                        <td className="num">
                          <strong>{naira(journalAmount(journal))}</strong>
                        </td>
                        <td>
                          <StatusBadge status={journal.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-card-footer">
              <Pagination
                page={safePage}
                pageSize={PAGE_SIZE}
                total={filtered.length}
                onPageChange={setPage}
                label="journals"
              />
            </div>
          </>
        )}
      </Card>
    </>
  );
}
