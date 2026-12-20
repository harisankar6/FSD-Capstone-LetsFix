import { useGetAdminStatsQuery } from "../../services/api";
import { ErrorAlert, Spinner, Stars } from "../../components/ui";
import { errorMessage, rupees, statusLabel } from "../../utils/format";

const Stat = ({ label, value }) => (
  <div className="col-6 col-lg-3"><div className="card stat-card h-100"><div className="card-body">
    <div className="text-muted small">{label}</div><div className="h3 fw-bold mb-0">{value}</div>
  </div></div></div>
);

export default function AdminDashboard() {
  const { data, isLoading, error } = useGetAdminStatsQuery();
  if (isLoading) return <Spinner />;
  if (error) return <ErrorAlert message={errorMessage(error)} />;
  const s = data.data;
  const totalUsers = Object.values(s.users).reduce((a, b) => a + b, 0);
  const totalBookings = Object.values(s.bookings).reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...s.bookingsLast7Days.map((d) => d.count));

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">Dashboard</h1>
      <div className="row g-3 mb-4">
        <Stat label="Total users" value={totalUsers} />
        <Stat label="Customers / Providers" value={`${s.users.customer ?? 0} / ${s.users.provider ?? 0}`} />
        <Stat label="Pending approvals" value={s.providers.pending ?? 0} />
        <Stat label="Services" value={s.services} />
        <Stat label="Total bookings" value={totalBookings} />
        <Stat label="Completed jobs" value={s.bookings.completed ?? 0} />
        <Stat label="Completed value" value={rupees(s.completedRevenue)} />
        <Stat label="Reviews" value={s.reviews} />
      </div>

      <div className="row g-3">
        <div className="col-lg-7"><div className="card h-100"><div className="card-body">
          <h2 className="h6 fw-bold mb-4">Bookings in the last 7 days</h2>
          {s.bookingsLast7Days.length === 0 ? <div className="text-muted">No bookings in this period.</div> : (
            <>
              <div className="bar-chart pt-3">
                {s.bookingsLast7Days.map((d) => <div key={d.date} className="bar" style={{ height: `${(d.count / max) * 100}%` }}><span>{d.count}</span></div>)}
              </div>
              <div className="d-flex gap-3 mt-1">{s.bookingsLast7Days.map((d) => <div key={d.date} className="bar-label">{d.date.slice(5)}</div>)}</div>
            </>
          )}
        </div></div></div>

        <div className="col-lg-5"><div className="card h-100"><div className="card-body">
          <h2 className="h6 fw-bold mb-3">Bookings by status</h2>
          {Object.keys(s.bookings).length === 0 ? <div className="text-muted">No bookings yet.</div> : Object.entries(s.bookings).map(([k, v]) => (
            <div key={k} className="mb-2">
              <div className="d-flex justify-content-between small"><span>{statusLabel(k)}</span><span>{v}</span></div>
              <div className="progress" style={{ height: 8 }}><div className="progress-bar bg-primary" style={{ width: `${(v / totalBookings) * 100}%` }} /></div>
            </div>
          ))}
        </div></div></div>

        <div className="col-12"><div className="card"><div className="card-body">
          <h2 className="h6 fw-bold mb-3">Top rated providers</h2>
          {s.topProviders.length === 0 ? <div className="text-muted">No reviews yet.</div> : (
            <ul className="list-group list-group-flush">
              {s.topProviders.map((p) => <li key={p._id} className="list-group-item d-flex justify-content-between"><span>{p.businessName}</span><Stars value={p.ratingAverage} count={p.ratingCount} /></li>)}
            </ul>
          )}
        </div></div></div>
      </div>
    </div>
  );
}
