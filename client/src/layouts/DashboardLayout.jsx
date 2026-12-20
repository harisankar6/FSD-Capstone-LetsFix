import { NavLink, Outlet } from "react-router-dom";

// Sidebar + content area, used for the provider and admin dashboards.
export default function DashboardLayout({ title, links }) {
  return (
    <div className="container-fluid">
      <div className="row">
        <aside className="col-lg-2 sidebar p-3">
          <div className="text-uppercase text-muted small fw-bold mb-2">{title}</div>
          <ul className="nav flex-lg-column flex-row flex-wrap gap-1">
            {links.map((l) => (
              <li className="nav-item" key={l.to}>
                <NavLink end={l.end} to={l.to} className="nav-link py-2">{l.label}</NavLink>
              </li>
            ))}
          </ul>
        </aside>
        <section className="col-lg-10 p-3 p-lg-4"><Outlet /></section>
      </div>
    </div>
  );
}
