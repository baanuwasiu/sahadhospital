import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BriefcaseBusiness, Plus, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import { naturalBalance } from "../lib/accounting";
import { cls, formatDate, initialsOf, naira, nairaShort, parseMoney } from "../lib/format";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
} from "../components/ui";

const PAGE_SIZE = 10;

function AddEmployeeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addEmployee } = useApp();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("");
  const [gross, setGross] = useState("");
  const [startDate, setStartDate] = useState("2026-11-01");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) setError("");
  }, [open]);

  const submit = () => {
    const result = addEmployee({
      name,
      role,
      department,
      grossMonthly: parseMoney(gross),
      startDate,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(`${result.data.name} added to the team`);
    setName("");
    setRole("");
    setDepartment("");
    setGross("");
    setStartDate("2026-11-01");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a team member"
      subtitle="This updates the people directory only. Process pay through a payroll journal."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>
            <Plus size={15} /> Add to team
          </Button>
        </>
      }
    >
      <div className="form-stack">
        {error && <div className="form-alert">{error}</div>}
        <div className="form-grid form-grid--two">
          <Field label="Full name" required>
            <Input value={name} placeholder="e.g. Dr. Hauwa Sule" onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Role" required>
            <Input value={role} placeholder="e.g. Consultant Obstetrician" onChange={(event) => setRole(event.target.value)} />
          </Field>
        </div>
        <div className="form-grid form-grid--three">
          <Field label="Department" required>
            <Input value={department} placeholder="e.g. Obstetrics" onChange={(event) => setDepartment(event.target.value)} />
          </Field>
          <Field label="Gross monthly (₦)" required>
            <Input
              inputMode="decimal"
              value={gross}
              placeholder="0.00"
              onChange={(event) => setGross(event.target.value.replace(/[^\d.,]/g, ""))}
            />
          </Field>
          <Field label="Start date" required>
            <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

export function TeamPage() {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => setPage(1), [query, department]);

  const departments = useMemo(
    () => Array.from(new Set(state.employees.map((employee) => employee.department))).sort(),
    [state.employees],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.employees.filter((employee) => {
      if (department !== "all" && employee.department !== department) return false;
      if (!q) return true;
      return `${employee.name} ${employee.role} ${employee.department}`.toLowerCase().includes(q);
    });
  }, [state.employees, query, department]);

  const payrollYtd = useMemo(
    () =>
      state.accounts
        .filter((account) => account.type === "Expense" && account.code.startsWith("600"))
        .reduce(
          (sum, account) =>
            sum + naturalBalance(account, state.journals, state.settings.periodStart, state.settings.periodEnd),
          0,
        ),
    [state.accounts, state.journals, state.settings.periodStart, state.settings.periodEnd],
  );
  const rosterGross = state.employees.reduce((sum, employee) => sum + employee.grossMonthly, 0);
  const onLeave = state.employees.filter((employee) => employee.status === "On leave").length;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <PageHeader
        eyebrow="People · Employee roster"
        title={
          <>
            Team<span className="title-dot">.</span>
          </>
        }
        subtitle="Sahad’s people directory, with the context the finance team needs. Payroll journals post the real cost to the ledger."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus size={16} /> Add team member
          </Button>
        }
      />

      <div className="metric-tiles">
        <div className="metric-tile metric-tile--primary">
          <div className="metric-tile__head">
            <span className="metric-tile__icon">
              <Users size={18} />
            </span>
            <span>People on the roster</span>
          </div>
          <strong>{state.employees.length}</strong>
          <small>{onLeave === 0 ? "Everyone is currently active" : `${onLeave} currently on leave`}</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <BriefcaseBusiness size={17} />
            </span>
            <span>Departments</span>
          </div>
          <strong>{departments.length}</strong>
          <small>Clinical, diagnostics, finance &amp; support</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <UserRound size={17} />
            </span>
            <span>Roster gross / month</span>
          </div>
          <strong>{nairaShort(rosterGross)}</strong>
          <small>Sum of listed team members’ gross pay</small>
        </div>
        <div className="metric-tile">
          <div className="metric-tile__head">
            <span className="metric-tile__icon metric-tile__icon--soft">
              <Users size={17} />
            </span>
            <span>Payroll cost · YTD</span>
          </div>
          <strong>{nairaShort(payrollYtd)}</strong>
          <small>Salaries &amp; agency staff in the ledger</small>
        </div>
      </div>

      <Card padded={false} className="directory-card team-card">
        <div className="register-toolbar">
          <div className="register-toolbar__filters">
            <Select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter by department">
              <option value="all">All departments</option>
              {departments.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, role or department…" />
        </div>
        {rows.length === 0 ? (
          <div className="blank-table">
            <h3>No team members match</h3>
            <p>Try a different department or clear the search.</p>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setQuery("");
                setDepartment("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table directory-table team-table">
                <thead>
                  <tr>
                    <th>Team member</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Start date</th>
                    <th className="num">Gross monthly</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((employee, index) => (
                    <tr key={employee.id}>
                      <td>
                        <div className="supplier-cell">
                          <span className={cls("supplier-avatar", index % 2 === 0 && "supplier-avatar--customer")}>
                            {initialsOf(employee.name.replace("Dr. ", ""))}
                          </span>
                          <span>
                            <strong>{employee.name}</strong>
                            <small>Joined {formatDate(employee.startDate, { month: "short" })}</small>
                          </span>
                        </div>
                      </td>
                      <td>{employee.role}</td>
                      <td className="cell-nowrap">
                        <Badge tone="neutral">{employee.department}</Badge>
                      </td>
                      <td className="cell-nowrap muted">{formatDate(employee.startDate)}</td>
                      <td className="num">
                        <strong>{naira(employee.grossMonthly)}</strong>
                      </td>
                      <td>
                        <Badge tone={employee.status === "Active" ? "green" : "amber"} dot>
                          {employee.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-card-footer">
              <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} label="team members" />
            </div>
          </>
        )}
      </Card>
      <p className="page-footnote">
        The roster is people context for the MVP; it does not calculate tax, pension or net pay. Actual payroll is posted
        through journals to salaries, PAYE and pension accounts.{" "}
        <Link to="/journals/new" className="text-link">
          Open a journal
        </Link>
      </p>
      <AddEmployeeModal open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}
