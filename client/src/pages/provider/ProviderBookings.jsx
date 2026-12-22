import { useState } from "react";
import { Link } from "react-router-dom";
import { useGetMyProfileQuery, useGetProviderBookingsQuery, useUpdateBookingStatusMutation } from "../../services/api";
import { Empty, ErrorAlert, Pagination, Spinner, StatusBadge } from "../../components/ui";
import { errorMessage, formatDate, rupees, statusLabel } from "../../utils/format";

const TABS = ["", "pending", "accepted", "in_progress", "completed", "rejected", "cancelled"];
// What the provider can do next for each status
const ACTIONS = {
  pending: [["accepted", "Accept", "success"], ["rejected", "Reject", "outline-danger"]],
  accepted: [["in_progress", "Start work", "primary"]],
  in_progress: [["completed", "Mark completed", "success"]],
};

export default function ProviderBookings() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data: profile } = useGetMyProfileQuery();
  const { data, isFetching, error } = useGetProviderBookingsQuery({ status, page, limit: 8 });
  const [updateStatus, { isLoading: updating, error: updateError }] = useUpdateBookingStatusMutation();
  const p = profile?.data;

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">Booking requests</h1>
      {profile && !p && <div className="alert alert-warning">You have not created your profile yet. <Link to="/provider/profile">Create it now</Link> so customers can find you.</div>}
      {p?.verificationStatus === "pending" && <div className="alert alert-info">Your profile is waiting for admin approval. You will receive bookings once approved.</div>}
      {p?.verificationStatus === "rejected" && <div className="alert alert-danger">Your profile was rejected: {p.rejectionReason}. <Link to="/provider/profile">Update it</Link> to apply again.</div>}

      <ul className="nav nav-pills mb-3 flex-wrap gap-1">
        {TABS.map((t) => (
          <li className="nav-item" key={t}><button className={`nav-link py-1 ${status === t ? "active" : "bg-white border"}`} onClick={() => { setStatus(t); setPage(1); }}>{t ? statusLabel(t) : "All"}</button></li>
        ))}
      </ul>
      <ErrorAlert message={(error && errorMessage(error)) || (updateError && errorMessage(updateError))} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? <Empty>No bookings in this list.</Empty> : (
        <>
          <div className="row g-3">
            {data?.data.map((b) => (
              <div className="col-xl-6" key={b._id}><div className="card h-100"><div className="card-body">
                <div className="d-flex justify-content-between"><h2 className="h6 fw-bold">{b.service?.title}</h2><StatusBadge status={b.status} /></div>
                <div className="small">👤 {b.customer?.name}{b.customer?.phone && ` · ${b.customer.phone}`}</div>
                <div className="small">📅 {formatDate(b.scheduledDate)} · {b.timeSlot}</div>
                <div className="small">🏠 {b.address}</div>
                <div className="small">📝 {b.problemDescription}</div>
                <div className="small mt-1">Price: <strong>{rupees(b.priceAtBooking)}</strong></div>
                <div className="d-flex gap-2 mt-3">
                  {(ACTIONS[b.status] || []).map(([next, label, style]) => (
                    <button key={next} className={`btn btn-sm btn-${style}`} disabled={updating} onClick={() => updateStatus({ id: b._id, status: next })}>{label}</button>
                  ))}
                </div>
              </div></div></div>
            ))}
          </div>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </>
      )}
    </div>
  );
}
