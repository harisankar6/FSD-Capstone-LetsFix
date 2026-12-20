import { useState } from "react";
import { useSelector } from "react-redux";
import { useGetAdminProvidersQuery, useReviewProviderMutation, openDocument } from "../../services/api";
import { selectToken } from "../../features/auth/authSlice";
import { Empty, ErrorAlert, Pagination, Spinner, StatusBadge } from "../../components/ui";
import { errorMessage, formatDate } from "../../utils/format";

const TABS = ["pending", "approved", "rejected", ""];

export default function AdminProviders() {
  const token = useSelector(selectToken);
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const { data, isFetching, error } = useGetAdminProvidersQuery({ status, page });
  const [review, { isLoading, error: reviewError }] = useReviewProviderMutation();

  const decide = async (id, decision) => {
    const res = await review({ id, status: decision, reason });
    if (res.data) { setRejecting(null); setReason(""); }
  };

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">Provider approvals</h1>
      <ul className="nav nav-pills mb-3 gap-1">
        {TABS.map((t) => <li className="nav-item" key={t}><button className={`nav-link py-1 text-capitalize ${status === t ? "active" : "bg-white border"}`} onClick={() => { setStatus(t); setPage(1); }}>{t || "All"}</button></li>)}
      </ul>
      <ErrorAlert message={(error && errorMessage(error)) || (reviewError && errorMessage(reviewError))} />
      {!data ? (isFetching ? <Spinner /> : null) : data.data.length === 0 ? <Empty>No providers in this list.</Empty> : (
        <>
          <div className="row g-3">
            {data?.data.map((p) => (
              <div className="col-xl-6" key={p._id}><div className="card h-100"><div className="card-body">
                <div className="d-flex justify-content-between"><h2 className="h6 fw-bold">{p.businessName}</h2><StatusBadge status={p.verificationStatus} /></div>
                <div className="small">👤 {p.user?.name} · {p.user?.email} · {p.user?.phone}</div>
                <div className="small">📍 {p.locality ? `${p.locality}, ` : ""}{p.district} · {p.experienceYears ?? 0} yrs · registered {formatDate(p.createdAt)}</div>
                {p.bio && <div className="small text-muted mt-1">{p.bio}</div>}
                <div className="small mt-2"><strong>Documents:</strong>{" "}
                  {p.documents.length === 0 ? <span className="text-danger">none uploaded</span> : p.documents.map((f, i) => (
                    <button key={f} className="btn btn-link btn-sm p-0 me-2" onClick={() => openDocument(f, token).catch((e) => alert(e.message))}>Document {i + 1}</button>
                  ))}
                </div>
                {p.rejectionReason && <div className="small text-danger mt-1">Reason: {p.rejectionReason}</div>}

                {rejecting === p._id ? (
                  <div className="mt-3">
                    <input className="form-control form-control-sm mb-2" aria-label="Reason for rejection" placeholder="Reason for rejection (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
                    <button className="btn btn-danger btn-sm me-2" disabled={isLoading || !reason.trim()} onClick={() => decide(p._id, "rejected")}>Confirm reject</button>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setRejecting(null)}>Cancel</button>
                  </div>
                ) : (
                  <div className="mt-3 d-flex gap-2">
                    {p.verificationStatus !== "approved" && <button className="btn btn-success btn-sm" disabled={isLoading} onClick={() => decide(p._id, "approved")}>Approve</button>}
                    {p.verificationStatus !== "rejected" && <button className="btn btn-outline-danger btn-sm" onClick={() => { setRejecting(p._id); setReason(""); }}>Reject</button>}
                  </div>
                )}
              </div></div></div>
            ))}
          </div>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </>
      )}
    </div>
  );
}
