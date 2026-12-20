export const homeFor = (role) => (role === "admin" ? "/admin" : role === "provider" ? "/provider" : "/my-bookings");

export const CATEGORY_ICONS = {
  electrical: "💡", plumbing: "🚰", "ac-appliance-repair": "❄️", painting: "🎨", "home-cleaning": "🧹", carpentry: "🪚",
};
