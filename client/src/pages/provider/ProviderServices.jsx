import { useState } from "react";
import { Link } from "react-router-dom";
import {
  useCreateServiceMutation, useDeleteServiceMutation, useGetCategoriesQuery,
  useGetMyProfileQuery, useGetMyServicesQuery, useUpdateServiceMutation,
} from "../../services/api";
import { Empty, ErrorAlert, Field, Spinner } from "../../components/ui";
import { errorMessage, rupees } from "../../utils/format";

const BLANK = { category: "", title: "", description: "", price: "" };

export default function ProviderServices() {
  const { data: profile } = useGetMyProfileQuery();
  const { data, isLoading, error: listError } = useGetMyServicesQuery();
  const { data: cats } = useGetCategoriesQuery();
  const [createService, c] = useCreateServiceMutation();
  const [updateService, u] = useUpdateServiceMutation();
  const [deleteService, d] = useDeleteServiceMutation();
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (profile && !profile.data) {
    return <div className="alert alert-warning">Create your <Link to="/provider/profile">provider profile</Link> before adding services.</div>;
  }

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.category) errs.category = "Choose a category";
    if (!form.title.trim()) errs.title = "Title is required";
    if (form.price === "" || Number(form.price) < 0) errs.price = "Enter a valid price";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const res = editing ? await updateService({ id: editing, ...form }) : await createService(form);
    if (res.data) { setForm(BLANK); setEditing(null); setNotice(""); }
  };

  const startEdit = (s) => {
    setEditing(s._id);
    setForm({ category: s.category?._id ?? "", title: s.title, description: s.description ?? "", price: s.price });
    window.scrollTo(0, 0);
  };

  const remove = async (s) => {
    if (!window.confirm(`Remove "${s.title}"?`)) return;
    const res = await deleteService(s._id);
    if (res.data) setNotice(res.data.message);
  };

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">My services</h1>
      <form onSubmit={submit} noValidate className="card card-body mb-4">
        <div className="fw-semibold mb-2">{editing ? "Edit service" : "Add a service"}</div>
        <ErrorAlert message={(c.error || u.error) && errorMessage(c.error || u.error)} />
        <div className="row">
          <div className="col-md-4"><Field label="Category" error={errors.category}>
            <select className="form-select" value={form.category} onChange={set("category")}>
              <option value="">Select…</option>{cats?.data.map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}
            </select></Field></div>
          <div className="col-md-5"><Field label="Title" error={errors.title}><input className="form-control" value={form.title} onChange={set("title")} /></Field></div>
          <div className="col-md-3"><Field label="Price (₹)" error={errors.price}><input type="number" min="0" className="form-control" value={form.price} onChange={set("price")} /></Field></div>
        </div>
        <Field label="Description"><textarea rows={2} className="form-control" value={form.description} onChange={set("description")} /></Field>
        <div className="d-flex gap-2">
          <button className="btn btn-primary" disabled={c.isLoading || u.isLoading}>{editing ? "Save changes" : "Add service"}</button>
          {editing && <button type="button" className="btn btn-outline-secondary" onClick={() => { setEditing(null); setForm(BLANK); }}>Cancel</button>}
        </div>
      </form>

      {notice && <div className="alert alert-info py-2">{notice}</div>}
      <ErrorAlert message={(d.error && errorMessage(d.error)) || (listError && errorMessage(listError))} />
      {isLoading ? <Spinner /> : !data ? null : data.data.length === 0 ? <Empty>You have not added any services yet.</Empty> : (
        <div className="table-responsive bg-white border rounded">
          <table className="table align-middle mb-0">
            <thead className="table-light"><tr><th>Service</th><th>Category</th><th>Price</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.data.map((s) => (
                <tr key={s._id}>
                  <td><div className="fw-semibold">{s.title}</div><div className="small text-muted">{s.description}</div></td>
                  <td>{s.category?.name}</td><td>{rupees(s.price)}</td>
                  <td>
                    <div className="form-check form-switch">
                      <input className="form-check-input" type="checkbox" aria-label={`${s.title} visible to customers`} checked={s.isActive} onChange={() => updateService({ id: s._id, isActive: !s.isActive })} />
                      <label className="form-check-label small">{s.isActive ? "Active" : "Hidden"}</label>
                    </div>
                  </td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => startEdit(s)}>Edit</button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => remove(s)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
