import { useState } from "react";
import { useGetAdminBookingsQuery } from "../../services/api";
import { Empty, ErrorAlert, Pagination, Spinner, StatusBadge } from "../../components/ui";
import { errorMessage, formatDate, rupees, statusLabel } from "../../utils/format";

const TABS = ["", "pending", "accepted", "in_progress", "completed", "rejected", "cancelled"];

export default function AdminBookings() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, isFetching, error } = useGetAdminBookingsQuery({ status, page });

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">All bookings</h1>
      <ul className="nav nav-pills mb-3 flex-wrap gap-1">
        {TABS.map((t) => <li className="nav-item" key={t}><button className={`nav-link py-1 ${status === t ? "active" : "bg-white border"}`} onClick={() => { setStatus(t); setPage(1); }}>{t ? statusLabel(t) : "All"}</button></li>)}
      </ul>
      <ErrorAlert message={error && errorMessage(error)} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? <Empty>No bookings found.</Empty> : (
        <>
          <div className="table-responsive bg-white border rounded">
            <table className="table align-middle mb-0">
              <thead className="table-light"><tr><th>Service</th><th>Customer</th><th>Provider</th><th>Date</th><th>Price</th><th>Status</th></tr></thead>
              <tbody>
                {data.data.map((b) => (
                  <tr key={b._id}>
                    <td>{b.service?.title}</td><td>{b.customer?.name}<div className="small text-muted">{b.customer?.email}</div></td>
                    <td>{b.provider?.businessName}</td><td>{formatDate(b.scheduledDate)}<div className="small text-muted">{b.timeSlot}</div></td>
                    <td>{rupees(b.priceAtBooking)}</td><td><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </>
      )}
    </div>
  );
}
