import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useLoginMutation } from "../services/api";
import { selectUser, setCredentials } from "../features/auth/authSlice";
import { ErrorAlert, Field } from "../components/ui";
import { homeFor } from "../utils/roles";
import { errorMessage, isEmail } from "../utils/format";

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [login, { isLoading, error }] = useLoginMutation();
  const dispatch = useDispatch();
  const location = useLocation();
  const user = useSelector(selectUser);

  // Once logged in (now or earlier) go back to where the user was heading, else to their home page.
  const from = location.state?.from;
  if (user) return <Navigate to={user.role === "customer" && from ? from : homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!isEmail(form.email)) errs.email = "Enter a valid email";
    if (!form.password) errs.password = "Password is required";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const res = await login(form);
    if (res.data) dispatch(setCredentials(res.data)); // the redirect above takes over
  };

  return (
    <div className="container py-5" style={{ maxWidth: 440 }}>
      <div className="card shadow-sm"><div className="card-body p-4">
        <h1 className="h4 fw-bold mb-3">Welcome back</h1>
        <ErrorAlert message={error && errorMessage(error)} />
        <form onSubmit={submit} noValidate>
          <Field label="Email" error={errors.email}>
            <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoFocus />
          </Field>
          <Field label="Password" error={errors.password}>
            <input type="password" className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <button className="btn btn-primary w-100" disabled={isLoading}>{isLoading ? "Logging in…" : "Login"}</button>
        </form>
        <div className="text-center small mt-3">New here? <Link to="/register">Create an account</Link></div>
      </div></div>
    </div>
  );
}
