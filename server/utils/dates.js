import HttpError from "./HttpError.js";

// "Today" in Indian Standard Time (UTC+5:30), as YYYY-MM-DD.
export const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

// Accepts "YYYY-MM-DD", returns a Date at 00:00 UTC for that day.
export const parseBookingDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, "Date must be in YYYY-MM-DD format");
  }
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, "Invalid date");
  }
  if (value < todayIST()) throw new HttpError(400, "Scheduled date cannot be in the past");
  return d;
};
