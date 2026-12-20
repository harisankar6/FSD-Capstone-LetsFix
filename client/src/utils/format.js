export const rupees = (n) => `₹${Number(n ?? 0).toLocaleString("en-IN")}`;

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "";

export const todayISO = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

export const statusLabel = (s) => String(s).replace("_", " ").replace(/^\w/, (c) => c.toUpperCase());

export const errorMessage = (err) =>
  err?.data?.message || (err?.status === "FETCH_ERROR" ? "Cannot reach the server. Is the backend running?" : "Something went wrong");

export const isEmail = (v) => /^\S+@\S+\.\S+$/.test(v.trim());
export const isPhone = (v) => /^[6-9]\d{9}$/.test(v.trim());
