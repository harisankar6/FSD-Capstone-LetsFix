import { cloneElement, isValidElement, useId } from "react";
import { statusLabel } from "../utils/format";

export const Spinner = ({ text = "Loading..." }) => (
  <div className="text-center py-5 text-muted">
    <div className="spinner-border text-primary mb-2" role="status" />
    <div>{text}</div>
  </div>
);

export const ErrorAlert = ({ message }) =>
  message ? <div className="alert alert-danger py-2" role="alert">{message}</div> : null;

export const Empty = ({ children }) => <div className="text-center text-muted py-5 bg-white rounded border">{children}</div>;

export const Stars = ({ value = 0, count }) => {
  const full = Math.round(value);
  return (
    <span className="stars" title={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= full ? "" : "off"}>★</span>)}
      {count !== undefined && <span className="text-muted ms-1 small">{count > 0 ? `${value} (${count})` : "No reviews yet"}</span>}
    </span>
  );
};

const COLORS = {
  pending: "warning text-dark", accepted: "info text-dark", in_progress: "primary", completed: "success",
  rejected: "danger", cancelled: "secondary", approved: "success",
};
export const StatusBadge = ({ status }) => (
  <span className={`badge badge-status bg-${COLORS[status] || "secondary"}`}>{statusLabel(status)}</span>
);

export const Pagination = ({ pagination, onPage }) => {
  if (!pagination || pagination.pages <= 1) return null;
  const { page, pages } = pagination;
  return (
    <nav className="d-flex justify-content-center align-items-center gap-3 mt-4">
      <button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>← Previous</button>
      <span className="small text-muted">Page {page} of {pages}</span>
      <button className="btn btn-outline-secondary btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next →</button>
    </nav>
  );
};

// Label + control + error text. The label is linked to the control (click-to-focus, screen readers).
export const Field = ({ label, error, children }) => {
  const id = useId();
  const isControl = isValidElement(children) && ["input", "select", "textarea"].includes(children.type);
  return (
    <div className="mb-3">
      {label && <label htmlFor={isControl ? id : undefined} className="form-label fw-semibold small mb-1">{label}</label>}
      {isControl
        ? cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-err` : undefined })
        : children}
      {error && <div id={`${id}-err`} className="text-danger small mt-1" role="alert">{error}</div>}
    </div>
  );
};
