import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { logout, selectUser } from "../features/auth/authSlice";
import { api } from "../services/api";
import { homeFor } from "../utils/roles";


export default function Navbar() {
  const [open, setOpen] = useState(false);
  const user = useSelector(selectUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const close = () => setOpen(false);

  const handleLogout = () => {
    close();
    navigate("/", { replace: true }); // leave protected pages first, so no redirect to /login flashes
    dispatch(logout());
    dispatch(api.util.resetApiState()); // clear cached private data
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark sticky-top">
      <div className="container">
        <Link className="navbar-brand brand" to="/" onClick={close}>Let's<span>Fix</span></Link>
        <button className="navbar-toggler" type="button" aria-label="Toggle navigation" onClick={() => setOpen(!open)}>
          <span className="navbar-toggler-icon" />
        </button>
        <div className={`collapse navbar-collapse ${open ? "show" : ""}`}>
          <ul className="navbar-nav me-auto">
            <li className="nav-item"><NavLink className="nav-link" to="/services" onClick={close}>Services</NavLink></li>
            <li className="nav-item"><NavLink className="nav-link" to="/providers" onClick={close}>Providers</NavLink></li>
            {user?.role === "customer" && (
              <li className="nav-item"><NavLink className="nav-link" to="/my-bookings" onClick={close}>My Bookings</NavLink></li>
            )}
            {user?.role === "provider" && (
              <li className="nav-item"><NavLink className="nav-link" to="/provider" onClick={close}>Provider Dashboard</NavLink></li>
            )}
            {user?.role === "admin" && (
              <li className="nav-item"><NavLink className="nav-link" to="/admin" onClick={close}>Admin Dashboard</NavLink></li>
            )}
          </ul>
          <div className="d-flex align-items-lg-center flex-column flex-lg-row gap-2">
            {user ? (
              <>
                <Link to={homeFor(user.role)} className="text-light small text-decoration-none" onClick={close}>
                  {user.name} <span className="badge bg-secondary text-capitalize">{user.role}</span>
                </Link>
                <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-light btn-sm" onClick={close}>Login</Link>
                <Link to="/register" className="btn btn-primary btn-sm" onClick={close}>Sign up</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
