import { Link, useSearchParams } from "react-router-dom";
import { useSearchServicesQuery } from "../services/api";
import Filters from "../components/Filters";
import { Empty, ErrorAlert, Pagination, Spinner, Stars } from "../components/ui";
import { CATEGORY_ICONS } from "../utils/roles";
import { errorMessage, rupees } from "../utils/format";

const SORTS = [["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["rating", "Top rated"], ["newest", "Newest"]];

export default function Services() {
  const [params, setParams] = useSearchParams();
  const query = Object.fromEntries(params.entries());
  const { data, isFetching, error } = useSearchServicesQuery({ ...query, limit: 9 });

  const apply = (form) => {
    const p = new URLSearchParams();
    Object.entries(form).forEach(([k, v]) => v && p.set(k, v));
    setParams(p);
  };
  const goPage = (page) => { const p = new URLSearchParams(params); p.set("page", page); setParams(p); window.scrollTo(0, 0); };

  return (
    <div className="container py-4">
      <h1 className="h3 fw-bold mb-3">Find a service</h1>
      <Filters params={params} onApply={apply} sortOptions={SORTS} />
      <ErrorAlert message={error && errorMessage(error)} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? (
        <Empty>No services match your search. Try changing the filters.</Empty>
      ) : (
        <>
          <div className="text-muted small mb-2">{data?.pagination.total} service(s) found</div>
          <div className="row g-3">
            {data?.data.map((s) => (
              <div className="col-md-6 col-lg-4" key={s._id}>
                <div className="card card-hover h-100"><div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="badge bg-light text-dark border">{CATEGORY_ICONS[s.category.slug] || "🛠️"} {s.category.name}</span>
                    <span className="fw-bold text-primary">{rupees(s.price)}</span>
                  </div>
                  <h2 className="h6 fw-bold mt-2">{s.title}</h2>
                  <p className="small text-muted flex-grow-1">{s.description}</p>
                  <div className="small"><strong>{s.provider.businessName}</strong></div>
                  <div className="small text-muted">📍 {s.provider.locality ? `${s.provider.locality}, ` : ""}{s.provider.district}</div>
                  <div className="mb-2"><Stars value={s.provider.ratingAverage} count={s.provider.ratingCount} /></div>
                  <Link to={`/providers/${s.provider._id}?service=${s._id}`} className="btn btn-primary btn-sm">View & book</Link>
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
