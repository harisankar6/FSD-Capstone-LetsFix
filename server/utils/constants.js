export const TIME_SLOTS = ["09:00-11:00", "11:00-13:00", "14:00-16:00", "16:00-18:00"];

export const KERALA_DISTRICTS = [
  "Thiruvananthapuram", "Kollam", "Pathanamthitta", "Alappuzha", "Kottayam",
  "Idukki", "Ernakulam", "Thrissur", "Palakkad", "Malappuram",
  "Kozhikode", "Wayanad", "Kannur", "Kasaragod",
];

export const CATEGORIES = [
  { name: "Electrical", slug: "electrical" },
  { name: "Plumbing", slug: "plumbing" },
  { name: "AC & Appliance Repair", slug: "ac-appliance-repair" },
  { name: "Painting", slug: "painting" },
  { name: "Home Cleaning", slug: "home-cleaning" },
  { name: "Carpentry", slug: "carpentry" },
];

// Allowed status changes: from -> who may move it -> to
export const STATUS_FLOW = {
  pending: { provider: ["accepted", "rejected"], customer: ["cancelled"] },
  accepted: { provider: ["in_progress"], customer: [] },
  in_progress: { provider: ["completed"], customer: [] },
  completed: { provider: [], customer: [] },
  rejected: { provider: [], customer: [] },
  cancelled: { provider: [], customer: [] },
};

// A slot is "taken" while a booking is in one of these states.
export const ACTIVE_BOOKING_STATUSES = ["pending", "accepted", "in_progress"];
