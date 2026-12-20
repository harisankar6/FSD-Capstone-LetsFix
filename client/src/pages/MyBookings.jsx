import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useCreateReviewMutation, useGetMyBookingsQuery, useUpdateBookingStatusMutation } from "../services/api";
import { Empty, ErrorAlert, Pagination, Spinner, StatusBadge } from "../components/ui";
import { errorMessage, formatDate, rupees, statusLabel } from "../utils/format";

const TABS = ["", "pending", "accepted", "in_progress", "completed", "rejected", "cancelled"];

function ReviewForm({ bookingId }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [createReview, { isLoading, error }] = useCreateReviewMutation();

  return (
    <form className="border-top pt-3 mt-3" onSubmit={(e) => { e.preventDefault(); createReview({ booking: bookingId, rating, comment }); }}>
      <div className="fw-semibold small mb-1">Rate this service</div>
      <ErrorAlert message={error && errorMessage(error)} />
      <div className="d-flex gap-2 flex-wrap">
        <select className="form-select form-select-sm w-auto" aria-label="Rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
        </select>
        <input className="form-control form-control-sm flex-grow-1" style={{ minWidth: 180 }} aria-label="Review comment" placeholder="Write a short review (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
        <button className="btn btn-primary btn-sm" disabled={isLoading}>Submit review</button>
      </div>
    </form>
  );
}

export default function MyBookings() {
  const location = useLocation();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, isFetching, error } = useGetMyBookingsQuery({ status, page, limit: 6 });
  const [updateStatus, { isLoading: updating, error: updateError }] = useUpdateBookingStatusMutation();

  return (
    <div className="container py-4">
      <h1 className="h3 fw-bold mb-3">My bookings</h1>
      {location.state?.justBooked && <div className="alert alert-success">Booking requested! The provider will accept or reject it soon.</div>}
      <ul className="nav nav-pills mb-3 flex-wrap gap-1">
        {TABS.map((t) => (
          <li className="nav-item" key={t}>
            <button className={`nav-link py-1 ${status === t ? "active" : "bg-white border"}`} onClick={() => { setStatus(t); setPage(1); }}>{t ? statusLabel(t) : "All"}</button>
          </li>
        ))}
      </ul>
      <ErrorAlert message={(error && errorMessage(error)) || (updateError && errorMessage(updateError))} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? (
        <Empty>No bookings here yet. <Link to="/services">Find a service</Link></Empty>
      ) : (
        <>
          <div className="row g-3">
            {data?.data.map((b) => (
              <div className="col-lg-6" key={b._id}><div className="card h-100"><div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-1">
                  <h2 className="h6 fw-bold mb-0">{b.service?.title}</h2><StatusBadge status={b.status} />
                </div>
                <div className="small text-muted mb-2">{b.provider?.businessName} · {b.provider?.district}</div>
                <div className="small">📅 {formatDate(b.scheduledDate)} · {b.timeSlot}</div>
                <div className="small">🏠 {b.address}</div>
                <div className="small">📝 {b.problemDescription}</div>
                <div className="small mt-1">Price: <strong>{rupees(b.priceAtBooking)}</strong></div>
                {b.status === "pending" && (
                  <button className="btn btn-outline-danger btn-sm mt-3" disabled={updating}
                    onClick={() => window.confirm("Cancel this booking?") && updateStatus({ id: b._id, status: "cancelled" })}>Cancel booking</button>
                )}
                {b.status === "completed" && !b.hasReview && <ReviewForm bookingId={b._id} />}
                {b.status === "completed" && b.hasReview && <div className="small text-success mt-3">✔ You reviewed this booking</div>}
              </div></div></div>
            ))}
          </div>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </>
      )}
    </div>
  );
}
