import { useState } from "react";
import { useGetCategoriesQuery, useGetMetaQuery } from "../services/api";

const EMPTY = { q: "", category: "", district: "", locality: "", minPrice: "", maxPrice: "", sort: "" };

// Only the filter fields live in the form (never "page"), so changing a filter always goes back to page 1.
const fromParams = (params) => {
  const form = { ...EMPTY };
  Object.keys(EMPTY).forEach((k) => { form[k] = params.get(k) ?? ""; });
  return form;
};

// Controlled by URL search params so results can be shared / bookmarked.
// With no filter chosen the list shows everything; every filter chosen narrows it further (AND).
// Dropdowns apply immediately; text and number boxes apply on Enter or the Apply button.
export default function Filters({ params, onApply, sortOptions }) {
  const [form, setForm] = useState(() => fromParams(params));
  const [seen, setSeen] = useState(params.toString());
  const { data: cats } = useGetCategoriesQuery();
  const { data: meta } = useGetMetaQuery();

  // Back/forward buttons, "clear" and links change the URL: bring the form in line with it.
  if (params.toString() !== seen) {
    setSeen(params.toString());
    setForm(fromParams(params));
  }

  const priceRangeOk = (f) => !(f.minPrice && f.maxPrice && Number(f.minPrice) > Number(f.maxPrice));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setAndApply = (k) => (e) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    if (priceRangeOk(next)) onApply(next); // an invalid price range waits for the Apply button, which explains the problem
  };

  const submit = (e) => {
    e.preventDefault();
    if (!priceRangeOk(form)) {
      alert("Minimum price cannot be more than maximum price");
      return;
    }
    onApply(form);
  };
  const clear = () => { setForm(EMPTY); onApply(EMPTY); };

  return (
    <form onSubmit={submit} className="card card-body mb-4">
      <div className="row g-2">
        <div className="col-12 col-md-4">
          <input className="form-control" aria-label="Search by keyword" placeholder="Search by keyword" value={form.q} onChange={set("q")} />
        </div>
        <div className="col-6 col-md-4">
          <select className="form-select" aria-label="Category" value={form.category} onChange={setAndApply("category")}>
            <option value="">All categories</option>
            {cats?.data.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div className="col-6 col-md-4">
          <select className="form-select" aria-label="District" value={form.district} onChange={setAndApply("district")}>
            <option value="">All districts</option>
            {meta?.districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div className="col-6 col-md-3">
          <input className="form-control" aria-label="Locality" placeholder="Locality" value={form.locality} onChange={set("locality")} />
        </div>
        <div className="col-3 col-md-2">
          <input type="number" min="0" className="form-control" aria-label="Minimum price" placeholder="Min ₹" value={form.minPrice} onChange={set("minPrice")} />
        </div>
        <div className="col-3 col-md-2">
          <input type="number" min="0" className="form-control" aria-label="Maximum price" placeholder="Max ₹" value={form.maxPrice} onChange={set("maxPrice")} />
        </div>
        <div className="col-6 col-md-3">
          <select className="form-select" aria-label="Sort by" value={form.sort} onChange={setAndApply("sort")}>
            <option value="">Sort by…</option>
            {sortOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="col-6 col-md-2 d-flex gap-2">
          <button className="btn btn-primary flex-fill">Apply</button>
          <button type="button" className="btn btn-outline-secondary" onClick={clear} title="Clear filters">✕</button>
        </div>
      </div>
    </form>
  );
}
