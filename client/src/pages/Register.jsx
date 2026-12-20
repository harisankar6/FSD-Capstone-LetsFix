import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useRegisterMutation } from "../services/api";
import { selectUser, setCredentials } from "../features/auth/authSlice";
import { ErrorAlert, Field } from "../components/ui";
import { homeFor } from "../utils/roles";
import { errorMessage, isEmail, isPhone } from "../utils/format";

export default function Register() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    role: params.get("role") === "provider" ? "provider" : "customer",
    name: "", email: "", phone: "", password: "", confirm: "",
  });
  const [errors, setErrors] = useState({});
  const [register, { isLoading, error }] = useRegisterMutation();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);

  // New providers go straight to the profile form; everyone else to their home page.
  if (user) return <Navigate to={user.role === "provider" ? "/provider/profile" : homeFor(user.role)} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = "Enter your full name";
    if (!isEmail(form.email)) errs.email = "Enter a valid email";
    if (!isPhone(form.phone)) errs.phone = "Enter a valid 10-digit mobile number";
    if (form.password.length < 6) errs.password = "Password must be at least 6 characters";
    if (form.password !== form.confirm) errs.confirm = "Passwords do not match";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = { role: form.role, name: form.name, email: form.email, phone: form.phone, password: form.password };
    const res = await register(body);
    if (res.data) dispatch(setCredentials(res.data)); // the redirect above takes over
  };

  return (
    <div className="container py-5" style={{ maxWidth: 520 }}>
      <div className="card shadow-sm"><div className="card-body p-4">
        <h1 className="h4 fw-bold mb-3">Create your account</h1>
        <div className="btn-group w-100 mb-3" role="group">
          {[["customer", "I need a service"], ["provider", "I provide services"]].map(([v, l]) => (
            <button key={v} type="button" className={`btn ${form.role === v ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setForm({ ...form, role: v })}>{l}</button>
          ))}
        </div>
        <ErrorAlert message={error && errorMessage(error)} />
        <form onSubmit={submit} noValidate>
          <Field label="Full name" error={errors.name}><input className="form-control" value={form.name} onChange={set("name")} /></Field>
          <Field label="Email" error={errors.email}><input type="email" className="form-control" value={form.email} onChange={set("email")} /></Field>
          <Field label="Mobile number" error={errors.phone}><input className="form-control" inputMode="numeric" maxLength={10} value={form.phone} onChange={set("phone")} /></Field>
          <div className="row">
            <div className="col-md-6"><Field label="Password" error={errors.password}><input type="password" className="form-control" value={form.password} onChange={set("password")} /></Field></div>
            <div className="col-md-6"><Field label="Confirm password" error={errors.confirm}><input type="password" className="form-control" value={form.confirm} onChange={set("confirm")} /></Field></div>
          </div>
          <button className="btn btn-primary w-100" disabled={isLoading}>{isLoading ? "Creating account…" : "Sign up"}</button>
        </form>
        <div className="text-center small mt-3">Already registered? <Link to="/login">Login</Link></div>
      </div></div>
    </div>
  );
}
