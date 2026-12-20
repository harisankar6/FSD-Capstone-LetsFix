import { useState } from "react";
import { useCreateCategoryMutation, useGetCategoriesQuery, useUpdateCategoryMutation } from "../../services/api";
import { ErrorAlert, Field, Spinner } from "../../components/ui";
import { errorMessage } from "../../utils/format";

const slugify = (s) => s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function AdminCategories() {
  const { data, isLoading, error: listError } = useGetCategoriesQuery(true);
  const [create, c] = useCreateCategoryMutation();
  const [update, u] = useUpdateCategoryMutation();
  const [name, setName] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await create({ name: name.trim(), slug: slugify(name) });
    if (res.data) setName("");
  };

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">Categories</h1>
      <form onSubmit={submit} className="card card-body mb-4">
        <ErrorAlert message={(c.error && errorMessage(c.error)) || (u.error && errorMessage(u.error))} />
        <Field label="New category name">
          <div className="d-flex gap-2"><input className="form-control" aria-label="New category name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn btn-primary" disabled={c.isLoading}>Add</button></div>
        </Field>
      </form>
      <ErrorAlert message={listError && errorMessage(listError)} />
      {isLoading ? <Spinner /> : !data ? null : (
        <ul className="list-group">
          {data.data.map((cat) => (
            <li key={cat._id} className="list-group-item d-flex justify-content-between align-items-center">
              <div>{cat.name} <span className="text-muted small">/{cat.slug}</span></div>
              <div className="form-check form-switch"><input className="form-check-input" type="checkbox" aria-label={`${cat.name} active`} checked={cat.isActive} onChange={() => update({ id: cat._id, isActive: !cat.isActive })} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
