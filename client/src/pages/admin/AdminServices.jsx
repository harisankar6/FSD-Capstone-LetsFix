import { useState } from "react";
import { useGetAdminServicesQuery, useSetServiceActiveMutation } from "../../services/api";
import { Empty, ErrorAlert, Pagination, Spinner } from "../../components/ui";
import { errorMessage, rupees } from "../../utils/format";

export default function AdminServices() {
  const [page, setPage] = useState(1);
  const { data, isFetching, error } = useGetAdminServicesQuery({ page });
  const [setActive, { error: actionError }] = useSetServiceActiveMutation();

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">Services</h1>
      <ErrorAlert message={(error && errorMessage(error)) || (actionError && errorMessage(actionError))} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? <Empty>No services yet.</Empty> : (
        <>
          <div className="table-responsive bg-white border rounded">
            <table className="table align-middle mb-0">
              <thead className="table-light"><tr><th>Service</th><th>Category</th><th>Provider</th><th>Price</th><th>Visible</th></tr></thead>
              <tbody>
                {data.data.map((s) => (
                  <tr key={s._id}>
                    <td>{s.title}</td><td>{s.category?.name}</td><td>{s.provider?.businessName}<div className="small text-muted">{s.provider?.district}</div></td><td>{rupees(s.price)}</td>
                    <td><div className="form-check form-switch"><input className="form-check-input" type="checkbox" aria-label={`${s.title} visible`} checked={s.isActive} onChange={() => setActive({ id: s._id, isActive: !s.isActive })} /></div></td>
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
