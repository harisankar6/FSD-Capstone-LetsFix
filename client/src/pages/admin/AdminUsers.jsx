import { useState } from "react";
import { useGetAdminUsersQuery, useSetUserActiveMutation } from "../../services/api";
import { Empty, ErrorAlert, Pagination, Spinner } from "../../components/ui";
import { errorMessage, formatDate } from "../../utils/format";

export default function AdminUsers() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const { data, isFetching, error } = useGetAdminUsersQuery({ q, role, page });
  const [setActive, { error: actionError }] = useSetUserActiveMutation();

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">Users</h1>
      <div className="row g-2 mb-3">
        <div className="col-md-6"><input className="form-control" aria-label="Search users" placeholder="Search name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="col-md-3"><select className="form-select" aria-label="Filter by role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All roles</option><option value="customer">Customers</option><option value="provider">Providers</option><option value="admin">Admins</option></select></div>
      </div>
      <ErrorAlert message={(error && errorMessage(error)) || (actionError && errorMessage(actionError))} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? <Empty>No users found.</Empty> : (
        <>
          <div className="table-responsive bg-white border rounded">
            <table className="table align-middle mb-0">
              <thead className="table-light"><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Joined</th><th>Status</th></tr></thead>
              <tbody>
                {data.data.map((u) => (
                  <tr key={u._id}>
                    <td>{u.name}</td><td>{u.email}</td><td>{u.phone}</td>
                    <td><span className="badge bg-secondary text-capitalize">{u.role}</span></td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td>{u.role === "admin" ? <span className="text-muted small">—</span> : (
                      <div className="form-check form-switch">
                        <input className="form-check-input" type="checkbox" aria-label={`${u.name} account active`} checked={u.isActive} onChange={() => setActive({ id: u._id, isActive: !u.isActive })} />
                        <label className="form-check-label small">{u.isActive ? "Active" : "Disabled"}</label>
                      </div>)}</td>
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
