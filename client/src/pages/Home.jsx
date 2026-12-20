import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useGetCategoriesQuery, useGetMetaQuery, useGetProvidersQuery } from "../services/api";
import { Spinner, Stars } from "../components/ui";
import { CATEGORY_ICONS } from "../utils/roles";
import { rupees } from "../utils/format";

export default function Home() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState("");
  const { data: cats, isLoading } = useGetCategoriesQuery();
  const { data: meta } = useGetMetaQuery();
  const { data: top } = useGetProvidersQuery({ sort: "rating", limit: 3 });

  const search = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (district) p.set("district", district);
    navigate(`/services?${p}`);
  };

  return (
    <>
      <section className="hero py-5">
        <div className="container py-lg-4">
          <h1 className="display-5 fw-bold">Trusted home services, <span className="text-warning">one tap away</span></h1>
          <p className="lead mb-4 text-light opacity-75">Find verified electricians, plumbers, cleaners and more near you in Kerala.</p>
          <form onSubmit={search} className="row g-2 col-lg-9">
            <div className="col-12 col-md-5"><input className="form-control form-control-lg" aria-label="What do you need fixed?" placeholder="What do you need fixed?" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="col-8 col-md-4">
              <select className="form-select form-select-lg" aria-label="District" value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option value="">All Kerala</option>
                {meta?.districts.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="col-4 col-md-3 d-grid"><button className="btn btn-primary btn-lg">Search</button></div>
          </form>
        </div>
      </section>

      <section className="container py-5">
        <h2 className="h4 fw-bold mb-3">Browse by category</h2>
        {isLoading ? <Spinner /> : (
          <div className="row g-3">
            {cats?.data.map((c) => (
              <div className="col-6 col-md-4 col-lg-2" key={c._id}>
                <Link to={`/services?category=${c.slug}`} className="text-decoration-none text-dark">
                  <div className="cat-tile bg-white rounded p-3 text-center h-100">
                    <div className="cat-icon mx-auto mb-2">{CATEGORY_ICONS[c.slug] || "🛠️"}</div>
                    <div className="fw-semibold small">{c.name}</div>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="container pb-4">
        <h2 className="h4 fw-bold mb-3">How it works</h2>
        <div className="row g-3 text-center">
          {[["1", "Search", "Pick a service and your area."], ["2", "Book", "Choose a date, time slot and describe the problem."], ["3", "Get it fixed", "The provider accepts and completes the job."], ["4", "Review", "Rate the work to help others."]].map(([n, t, d]) => (
            <div className="col-6 col-md-3" key={n}>
              <div className="bg-white rounded border p-3 h-100">
                <div className="cat-icon mx-auto mb-2 fw-bold text-primary">{n}</div>
                <div className="fw-semibold">{t}</div><div className="small text-muted">{d}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {top?.data?.length > 0 && (
        <section className="container py-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h4 fw-bold mb-0">Top rated providers</h2>
            <Link to="/providers">View all →</Link>
          </div>
          <div className="row g-3">
            {top.data.map((p) => (
              <div className="col-md-4" key={p._id}>
                <Link to={`/providers/${p._id}`} className="text-decoration-none text-dark">
                  <div className="card card-hover h-100"><div className="card-body">
                    <h3 className="h6 fw-bold mb-1">{p.businessName}</h3>
                    <Stars value={p.ratingAverage} count={p.ratingCount} />
                    <div className="small text-muted mt-1">📍 {p.locality ? `${p.locality}, ` : ""}{p.district}</div>
                    <div className="small mt-2">Starting from <strong>{rupees(p.minPrice)}</strong></div>
                  </div></div>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="container py-4">
        <div className="bg-white border rounded p-4 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div><h2 className="h5 fw-bold mb-1">Are you a skilled professional?</h2><div className="text-muted">Join Let'sFix, get verified and receive bookings from customers near you.</div></div>
          <Link to="/register?role=provider" className="btn btn-primary">Become a provider</Link>
        </div>
      </section>
    </>
  );
}
