import { useState } from "react";
import { useSelector } from "react-redux";
import {
  useDeleteDocumentMutation, useGetMetaQuery, useGetMyProfileQuery,
  useSaveMyProfileMutation, useUploadDocumentsMutation, openDocument,
} from "../../services/api";
import { selectToken } from "../../features/auth/authSlice";
import { ErrorAlert, Field, Spinner, StatusBadge } from "../../components/ui";
import { errorMessage } from "../../utils/format";

function ProfileForm({ profile }) {
  const { data: meta } = useGetMetaQuery();
  const [save, { isLoading, error }] = useSaveMyProfileMutation();
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    businessName: profile?.businessName ?? "", bio: profile?.bio ?? "", experienceYears: profile?.experienceYears ?? "",
    district: profile?.district ?? "", locality: profile?.locality ?? "",
  });
  const set = (k) => (e) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.businessName.trim()) errs.businessName = "Business name is required";
    if (!form.district) errs.district = "Choose your district";
    if (form.experienceYears !== "" && Number(form.experienceYears) < 0) errs.experienceYears = "Cannot be negative";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const res = await save(form);
    if (res.data) setSaved(true);
  };

  return (
    <form onSubmit={submit} noValidate className="card card-body mb-4">
      <div className="fw-semibold mb-2">Business details</div>
      <ErrorAlert message={error && errorMessage(error)} />
      {saved && <div className="alert alert-success py-2">Profile saved.</div>}
      <div className="row">
        <div className="col-md-8"><Field label="Business name" error={errors.businessName}><input className="form-control" value={form.businessName} onChange={set("businessName")} /></Field></div>
        <div className="col-md-4"><Field label="Years of experience" error={errors.experienceYears}><input type="number" min="0" className="form-control" value={form.experienceYears} onChange={set("experienceYears")} /></Field></div>
        <div className="col-md-6"><Field label="District" error={errors.district}>
          <select className="form-select" value={form.district} onChange={set("district")}><option value="">Select…</option>{meta?.districts.map((d) => <option key={d}>{d}</option>)}</select></Field></div>
        <div className="col-md-6"><Field label="Locality / area"><input className="form-control" value={form.locality} onChange={set("locality")} /></Field></div>
      </div>
      <Field label="About your work"><textarea rows={3} className="form-control" value={form.bio} onChange={set("bio")} /></Field>
      <div><button className="btn btn-primary" disabled={isLoading}>{profile ? "Save changes" : "Create profile"}</button></div>
    </form>
  );
}

function Documents({ profile }) {
  const token = useSelector(selectToken);
  const [upload, { isLoading, error }] = useUploadDocumentsMutation();
  const [remove] = useDeleteDocumentMutation();
  const [files, setFiles] = useState([]);
  const [key, setKey] = useState(0);

  const submit = async (e) => {
    e.preventDefault();
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("documents", f));
    const res = await upload(fd);
    if (res.data) { setFiles([]); setKey(key + 1); }
  };

  return (
    <div className="card card-body">
      <div className="fw-semibold mb-1">Verification documents</div>
      <div className="small text-muted mb-3">Upload ID proof or a trade licence (PDF, JPG or PNG, max 5 MB each, up to 5 files). Only you and the admin can view them.</div>
      {profile.documents.length > 0 && (
        <ul className="list-group mb-3">
          {profile.documents.map((f) => (
            <li key={f} className="list-group-item d-flex justify-content-between align-items-center">
              <button className="btn btn-link p-0" onClick={() => openDocument(f, token).catch((e) => alert(e.message))}>📄 {f.replace(/^\d+-[a-f0-9]+/, "document")}</button>
              <button className="btn btn-sm btn-outline-danger" onClick={() => window.confirm("Delete this document?") && remove(f)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
      <ErrorAlert message={error && errorMessage(error)} />
      <form onSubmit={submit} className="d-flex gap-2 flex-wrap">
        <input key={key} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="form-control" style={{ flex: "1 1 200px", minWidth: 0 }} aria-label="Choose verification documents" onChange={(e) => setFiles([...e.target.files])} />
        <button className="btn btn-primary" disabled={isLoading || !files.length}>{isLoading ? "Uploading…" : "Upload"}</button>
      </form>
    </div>
  );
}

export default function ProviderProfile() {
  const { data, isLoading } = useGetMyProfileQuery();
  if (isLoading) return <Spinner />;
  const profile = data?.data;

  return (
    <div>
      <h1 className="h4 fw-bold mb-3">My profile</h1>
      {!profile && <div className="alert alert-info">Welcome! Fill in your business details to get started. After that you can add services and upload verification documents.</div>}
      {profile && (
        <div className="mb-3 d-flex align-items-center gap-2">
          Verification status: <StatusBadge status={profile.verificationStatus} />
          {profile.verificationStatus === "pending" && <span className="small text-muted">Waiting for admin review</span>}
        </div>
      )}
      {profile?.verificationStatus === "rejected" && (
        <div className="alert alert-danger">Rejected: {profile.rejectionReason}. Update your details or documents and save to apply again.</div>
      )}
      <ProfileForm key="profile-form" profile={profile} />
      {profile && <Documents profile={profile} />}
    </div>
  );
}
