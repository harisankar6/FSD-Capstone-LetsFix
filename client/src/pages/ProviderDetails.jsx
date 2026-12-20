import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useCreateBookingMutation, useGetMetaQuery, useGetProviderQuery } from "../services/api";
import { selectUser } from "../features/auth/authSlice";
import { ErrorAlert, Field, Spinner, Stars } from "../components/ui";
import { errorMessage, formatDate, rupees, todayISO } from "../utils/format";

function BookingForm({ providerServices, preselect }) {
  const navigate = useNavigate();
  const { data: meta } = useGetMetaQuery();
  const [createBooking, { isLoading, error }] = useCreateBookingMutation();
  const [form, setForm] = useState({
    service: providerServices.find((s) => s._id === preselect)?._id ?? providerServices[0]?._id ?? "",
    scheduledDate: "", timeSlot: "", address: "", problemDescription: "",
  });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const chosen = providerServices.find((s) => s._id === form.service);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.service) errs.service = "Choose a service";
    if (!form.scheduledDate) errs.scheduledDate = "Choose a date";
    else if (form.scheduledDate < todayISO()) errs.scheduledDate = "Date cannot be in the past";
    if (!form.timeSlot) errs.timeSlot = "Choose a time slot";
    if (form.address.trim().length < 10) errs.address = "Enter your full address (at least 10 characters)";
    if (!form.problemDescription.trim()) errs.problemDescription = "Describe the problem";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const res = await createBooking(form);
    if (res.data) navigate("/my-bookings", { state: { justBooked: true } });
  };

  return (
    <form onSubmit={submit} noValidate>
      <ErrorAlert message={error && errorMessage(error)} />
      <Field label="Service" error={errors.service}>
        <select className="form-select" value={form.service} onChange={set("service")}>
          {providerServices.map((s) => <option key={s._id} value={s._id}>{s.title} — {rupees(s.price)}</option>)}
        </select>
      </Field>
      <div className="row">
        <div className="col-md-6"><Field label="Date" error={errors.scheduledDate}><input type="date" min={todayISO()} className="form-control" value={form.scheduledDate} onChange={set("scheduledDate")} /></Field></div>
        <div className="col-md-6"><Field label="Time slot" error={errors.timeSlot}>
          <select className="form-select" value={form.timeSlot} onChange={set("timeSlot")}>
            <option value="">Select…</option>{meta?.timeSlots.map((t) => <option key={t}>{t}</option>)}
          </select></Field></div>
      </div>
      <Field label="Address" error={errors.address}><textarea rows={2} className="form-control" value={form.address} onChange={set("address")} placeholder="House / flat, street, area, PIN" /></Field>
      <Field label="Describe the problem" error={errors.problemDescription}><textarea rows={3} className="form-control" value={form.problemDescription} onChange={set("problemDescription")} /></Field>
      <div className="d-flex justify-content-between align-items-center">
        <div className="small text-muted">Estimated price: <strong className="text-dark">{chosen ? rupees(chosen.price) : "-"}</strong></div>
        <button className="btn btn-primary" disabled={isLoading}>{isLoading ? "Booking…" : "Request booking"}</button>
      </div>
    </form>
  );
}

export default function ProviderDetails() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const user = useSelector(selectUser);
  const { data, isLoading, error } = useGetProviderQuery(id);

  if (isLoading) return <Spinner />;
  if (error) return <div className="container py-5"><ErrorAlert message={errorMessage(error)} /><Link to="/providers">← Back to providers</Link></div>;

  const { profile, services, reviews } = data.data;

  return (
    <div className="container py-4">
      <Link to="/providers" className="small">← All providers</Link>
      <div className="row g-4 mt-1">
        <div className="col-lg-7">
          <div className="card mb-4"><div className="card-body">
            <h1 className="h4 fw-bold">{profile.businessName} <span className="text-success" title="Verified">✔</span></h1>
            <div className="text-muted small mb-2">by {profile.user?.name} · {profile.experienceYears ?? 0} yrs experience · 📍 {profile.locality ? `${profile.locality}, ` : ""}{profile.district}</div>
            <Stars value={profile.ratingAverage} count={profile.ratingCount} />
            {profile.bio && <p className="mt-3 mb-0">{profile.bio}</p>}
          </div></div>

          <h2 className="h5 fw-bold">Services</h2>
          {services.length === 0 ? <div className="text-muted mb-4">No services listed yet.</div> : (
            <div className="list-group mb-4">
              {services.map((s) => (
                <div key={s._id} className="list-group-item d-flex justify-content-between align-items-start">
                  <div><div className="fw-semibold">{s.title}</div><div className="small text-muted">{s.category?.name} · {s.description}</div></div>
                  <div className="fw-bold text-primary ms-3">{rupees(s.price)}</div>
                </div>
              ))}
            </div>
          )}

          <h2 className="h5 fw-bold">Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? <div className="text-muted">No reviews yet.</div> : reviews.map((r) => (
            <div key={r._id} className="bg-white border rounded p-3 mb-2">
              <div className="d-flex justify-content-between"><strong>{r.customer?.name}</strong><span className="small text-muted">{formatDate(r.createdAt)}</span></div>
              <Stars value={r.rating} />
              {r.comment && <div className="mt-1">{r.comment}</div>}
            </div>
          ))}
        </div>

        <div className="col-lg-5">
          <div className="card sticky-top" style={{ top: 76 }}><div className="card-body">
            <h2 className="h5 fw-bold mb-3">Book this provider</h2>
            {!user ? (
              <div>
                <p className="text-muted">Please log in as a customer to book.</p>
                <Link to="/login" state={{ from: location.pathname + location.search }} className="btn btn-primary me-2">Login</Link>
                <Link to="/register" className="btn btn-outline-primary">Sign up</Link>
              </div>
            ) : user.role !== "customer" ? (
              <div className="alert alert-info mb-0">Only customer accounts can make bookings.</div>
            ) : services.length === 0 ? (
              <div className="text-muted">This provider has no active services right now.</div>
            ) : <BookingForm providerServices={services} preselect={params.get("service")} />}
          </div></div>
        </div>
      </div>
    </div>
  );
}
