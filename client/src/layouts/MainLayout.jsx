import { Outlet, Link } from "react-router-dom";
import Navbar from "../components/Navbar";

export default function MainLayout() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />
      <main className="flex-grow-1"><Outlet /></main>
      <footer className="bg-dark text-light py-4 mt-5">
        <div className="container d-flex flex-column flex-md-row justify-content-between gap-2 small">
          <div><strong>Let's<span className="text-primary">Fix</span></strong> · Trusted local services across Kerala</div>
          <div className="d-flex gap-3">
            <Link className="text-light" to="/services">Find a service</Link>
            <Link className="text-light" to="/register">Become a provider</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
