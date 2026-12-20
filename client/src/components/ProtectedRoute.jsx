import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectUser } from "../features/auth/authSlice";
import { homeFor } from "../utils/roles";

// Frontend guard only (the real security is on the server).
export default function ProtectedRoute({ roles }) {
  const user = useSelector(selectUser);
  const location = useLocation();

  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
