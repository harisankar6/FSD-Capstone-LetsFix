import { Link, useSearchParams } from "react-router-dom";
import { useGetProvidersQuery } from "../services/api";
import Filters from "../components/Filters";
import { Empty, ErrorAlert, Pagination, Spinner, Stars } from "../components/ui";
import { errorMessage, rupees } from "../utils/format";

const SORTS = [["rating", "Top rated"], ["experience", "Most experienced"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["newest", "Newest"]];

export default function Providers() {
  const [params, setParams] = useSearchParams();
  const { data, isFetching, error } = useGetProvidersQuery({ ...Object.fromEntries(params.entries()), limit: 9 });

  const apply = (form) => {
    const p = new URLSearchParams();
    Object.entries(form).forEach(([k, v]) => v && p.set(k, v));
    setParams(p);
  };
  const goPage = (page) => { const p = new URLSearchParams(params); p.set("page", page); setParams(p); window.scrollTo(0, 0); };

  return (
    <div className="container py-4">
      <h1 className="h3 fw-bold mb-3">Verified providers</h1>
      <Filters params={params} onApply={apply} sortOptions={SORTS} />
      <ErrorAlert message={error && errorMessage(error)} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? (
        <Empty>No providers match your search.</Empty>
      ) : (
        <>
          <div className="text-muted small mb-2">{data?.pagination.total} provider(s) found</div>
          <div className="row g-3">
            {data?.data.map((p) => (
              <div className="col-md-6 col-lg-4" key={p._id}>
                <div className="card card-hover h-100"><div className="card-body d-flex flex-column">
                  <h2 className="h6 fw-bold mb-1">{p.businessName} <span title="Verified" className="text-success">✔</span></h2>
                  <div className="small text-muted mb-1">{p.name} · {p.experienceYears ?? 0} yrs experience</div>
                  <Stars value={p.ratingAverage} count={p.ratingCount} />
                  <div className="small text-muted mt-1">📍 {p.locality ? `${p.locality}, ` : ""}{p.district}</div>
                  <div className="my-2 d-flex flex-wrap gap-1">{p.categories.map((c) => <span key={c._id} className="badge bg-light text-dark border">{c.name}</span>)}</div>
                  <div className="small flex-grow-1">{p.serviceCount} service(s) · from <strong>{rupees(p.minPrice)}</strong></div>
                  <Link to={`/providers/${p._id}`} className="btn btn-outline-primary btn-sm mt-2">View profile</Link>
                </div></div>
              </div>
            ))}
          </div>
          <Pagination pagination={data?.pagination} onPage={goPage} />
        </>
      )}
    </div>
  );
}
