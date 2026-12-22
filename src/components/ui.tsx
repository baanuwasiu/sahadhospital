import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Inbox, X } from "lucide-react";
import type { Account, AccountType } from "../types";
import { cls } from "../lib/format";

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <div className={cls("brand", light && "brand--light", compact && "brand--compact")}>
      <span className="brand__mark">
        <img src="/sahad-logo.png" alt="" width={44} height={44} />
      </span>
      {!compact && (
        <span className="brand__text">
          <span className="brand__name">sahad</span>
          <span className="brand__sub">HOSPITALS</span>
        </span>
      )}
    </div>
  );
}

type ButtonVariant = "primary" | "outline" | "ghost" | "soft" | "danger";

export function Button({
  variant = "primary",
  size = "md",
  iconOnly = false,
  className,
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  iconOnly?: boolean;
}) {
  return (
    <button
      type={type}
      className={cls("btn", `btn--${variant}`, `btn--${size}`, iconOnly && "btn--icon", className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({
  tone = "neutral",
  children,
  dot = false,
  className,
}: {
  tone?: "neutral" | "green" | "amber" | "red" | "blue" | "navy" | "violet";
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={cls("badge", `badge--${tone}`, className)}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return <section className={cls("card", padded && "card--padded", className)}>{children}</section>;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header__copy">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions no-print">{actions}</div>}
    </header>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cls("field", className)}>
      <span className="field__label">
        {label}
        {required && <span className="field__required"> *</span>}
      </span>
      {children}
      {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cls("input", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cls("select", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cls("textarea", className)} {...props} />;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cls("search-input", className)}>
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none">
        <circle cx="8.7" cy="8.7" r="5.7" stroke="currentColor" strokeWidth="1.7" />
        <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </div>
  );
}

const ACCOUNT_GROUPS: Array<{ label: string; types: AccountType[] }> = [
  { label: "Assets", types: ["Other Current Asset", "Fixed Asset", "Contra Asset"] },
  { label: "Liabilities", types: ["Other Current Liability", "Long-Term Liability"] },
  { label: "Equity", types: ["Equity"] },
  { label: "Revenue", types: ["Income", "Other Income"] },
  { label: "Costs & expenses", types: ["Cost of Goods Sold", "Expense"] },
];

export function AccountSelect({
  accounts,
  value,
  onChange,
  placeholder = "Select account",
  filter,
  className,
  ariaLabel,
}: {
  accounts: Account[];
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  filter?: (account: Account) => boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const active = accounts.filter((account) => account.active && (!filter || filter(account)));
  return (
    <select
      className={cls("select", className)}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={ariaLabel ?? placeholder}
    >
      <option value="">{placeholder}</option>
      {ACCOUNT_GROUPS.map((group) => {
        const options = active.filter((account) => group.types.includes(account.type));
        if (options.length === 0) return null;
        return (
          <optgroup key={group.label} label={group.label}>
            {options.map((account) => (
              <option key={account.code} value={account.code}>
                {account.code} · {account.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}

function useOverlay(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={cls("modal", `modal--${size}`)} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal__header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer__header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel">
            <X size={18} />
          </button>
        </header>
        <div className="drawer__body">{children}</div>
        {footer && <footer className="drawer__footer">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  label = "items",
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  label?: string;
}) {
  if (total === 0) return null;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="pagination">
      <span className="pagination__meta">
        {from}–{to} of {total} {label}
      </span>
      <div className="pagination__controls">
        <button
          type="button"
          className="pagination__btn"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="pagination__page">
          Page {page} of {pageCount}
        </span>
        <button
          type="button"
          className="pagination__btn"
          onClick={() => onPageChange(Math.min(pageCount, page + 1))}
          disabled={page >= pageCount}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon">
        <Inbox size={22} />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: "draft" | "posted" | "reversed" }) {
  const tone = status === "posted" ? "green" : status === "draft" ? "amber" : "neutral";
  return (
    <Badge tone={tone} dot>
      {status === "posted" ? "Posted" : status === "draft" ? "Draft" : "Reversed"}
    </Badge>
  );
}

export function BillStatusBadge({ status }: { status: "Paid" | "Part-paid" | "Overdue" | "Open" }) {
  const tone = status === "Paid" ? "green" : status === "Overdue" ? "red" : status === "Part-paid" ? "blue" : "amber";
  return (
    <Badge tone={tone} dot>
      {status}
    </Badge>
  );
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="info-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}
