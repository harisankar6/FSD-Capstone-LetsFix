import { Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Services from "./pages/Services";
import Providers from "./pages/Providers";
import ProviderDetails from "./pages/ProviderDetails";
import MyBookings from "./pages/MyBookings";
import NotFound from "./pages/NotFound";
import ProviderBookings from "./pages/provider/ProviderBookings";
import ProviderServices from "./pages/provider/ProviderServices";
import ProviderProfile from "./pages/provider/ProviderProfile";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProviders from "./pages/admin/AdminProviders";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminServices from "./pages/admin/AdminServices";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminCategories from "./pages/admin/AdminCategories";

const providerLinks = [
  { to: "/provider", label: "Booking requests", end: true },
  { to: "/provider/services", label: "My services" },
  { to: "/provider/profile", label: "Profile & documents" },
];
const adminLinks = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/providers", label: "Provider approvals" },
  { to: "/admin/users", label: "Users" },
  { to: "/admin/services", label: "Services" },
  { to: "/admin/bookings", label: "Bookings" },
  { to: "/admin/categories", label: "Categories" },
];

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/services" element={<Services />} />
          <Route path="/providers" element={<Providers />} />
          <Route path="/providers/:id" element={<ProviderDetails />} />

          <Route element={<ProtectedRoute roles={["customer"]} />}>
            <Route path="/my-bookings" element={<MyBookings />} />
          </Route>

          <Route element={<ProtectedRoute roles={["provider"]} />}>
            <Route element={<DashboardLayout title="Provider" links={providerLinks} />}>
              <Route path="/provider" element={<ProviderBookings />} />
              <Route path="/provider/services" element={<ProviderServices />} />
              <Route path="/provider/profile" element={<ProviderProfile />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={["admin"]} />}>
            <Route element={<DashboardLayout title="Admin" links={adminLinks} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/providers" element={<AdminProviders />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/services" element={<AdminServices />} />
              <Route path="/admin/bookings" element={<AdminBookings />} />
              <Route path="/admin/categories" element={<AdminCategories />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}
