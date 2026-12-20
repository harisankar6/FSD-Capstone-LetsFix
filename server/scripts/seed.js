// Fills the database with demo data.
//   node scripts/seed.js           -> only runs if the database has no users yet
//   node scripts/seed.js --reset   -> WIPES the six collections first, then seeds
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Category from "../models/Category.js";
import ProviderProfile from "../models/ProviderProfile.js";
import Service from "../models/Service.js";
import Booking from "../models/Booking.js";
import Review from "../models/Review.js";
import { CATEGORIES } from "../utils/constants.js";
import { updateProviderRating } from "../utils/updateRating.js";

const MODELS = [User, Category, ProviderProfile, Service, Booking, Review];
const reset = process.argv.includes("--reset");

if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("Refusing to seed in production without --force");
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI);

if (reset) {
  await Promise.all(MODELS.map((M) => M.deleteMany({})));
} else if (await User.estimatedDocumentCount()) {
  console.error("Database already has users. Re-run with --reset to wipe and reseed.");
  await mongoose.disconnect();
  process.exit(1);
}
await Promise.all(MODELS.map((M) => M.syncIndexes()));

const hash = await bcrypt.hash("Password@123", 10);
const adminEmail = (process.env.ADMIN_EMAIL || "admin@letsfix.com").toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || "Admin@12345";

await User.create({ name: "Admin", email: adminEmail, phone: "9999999999", passwordHash: await bcrypt.hash(adminPassword, 10), role: "admin" });

const cats = Object.fromEntries((await Category.insertMany(CATEGORIES)).map((c) => [c.slug, c]));

const customers = await User.create([
  { name: "Anjali Menon", email: "customer@letsfix.com", phone: "9847000001", passwordHash: hash, role: "customer" },
  { name: "Rahul Nair", email: "customer2@letsfix.com", phone: "9847000002", passwordHash: hash, role: "customer" },
]);

const providerDefs = [
  { name: "Suresh Kumar", email: "provider1@letsfix.com", phone: "9847100001", businessName: "Suresh Electricals", district: "Ernakulam", locality: "Kakkanad", bio: "Licensed electrician with 10 years of residential experience.", experienceYears: 10, status: "approved",
    services: [["electrical", "Fan and light installation", "Fitting of ceiling fans, tube lights and LED panels.", 350], ["electrical", "House wiring check", "Full safety inspection of wiring and switchboards.", 800]] },
  { name: "Biju Thomas", email: "provider2@letsfix.com", phone: "9847100002", businessName: "Biju Plumbing Works", district: "Thiruvananthapuram", locality: "Pattom", bio: "Leak repair, bathroom fittings and pipeline work.", experienceYears: 7, status: "approved",
    services: [["plumbing", "Leak repair", "Tap, pipe and tank leak fixing.", 450], ["plumbing", "Bathroom fitting", "Installation of taps, showers and commodes.", 1200]] },
  { name: "Fathima Beevi", email: "provider3@letsfix.com", phone: "9847100003", businessName: "Sparkle Home Cleaning", district: "Kozhikode", locality: "Mavoor Road", bio: "Trained team for deep cleaning of homes and apartments.", experienceYears: 5, status: "approved",
    services: [["home-cleaning", "Full home deep cleaning", "Kitchen, bathrooms, floors and windows.", 2500], ["home-cleaning", "Kitchen cleaning", "Degreasing of chimney, stove and tiles.", 900]] },
  { name: "Manoj Varghese", email: "provider4@letsfix.com", phone: "9847100004", businessName: "CoolAir Appliance Care", district: "Ernakulam", locality: "Edappally", bio: "AC servicing and washing machine repair.", experienceYears: 8, status: "approved",
    services: [["ac-appliance-repair", "AC service", "Cleaning, gas check and performance test.", 650], ["ac-appliance-repair", "Washing machine repair", "Diagnosis and repair of all major brands.", 500]] },
  { name: "Joseph Antony", email: "provider5@letsfix.com", phone: "9847100005", businessName: "Joseph Carpentry", district: "Thrissur", locality: "Ollur", bio: "Furniture repair and custom woodwork.", experienceYears: 12, status: "pending",
    services: [["carpentry", "Door and window repair", "Repair and refitting of wooden doors and windows.", 600]] },
];

const providers = [];
for (const d of providerDefs) {
  const user = await User.create({ name: d.name, email: d.email, phone: d.phone, passwordHash: hash, role: "provider" });
  const profile = await ProviderProfile.create({
    user: user._id, businessName: d.businessName, bio: d.bio, experienceYears: d.experienceYears,
    district: d.district, locality: d.locality, verificationStatus: d.status,
  });
  const services = await Service.insertMany(d.services.map(([slug, title, description, price]) => ({
    provider: profile._id, category: cats[slug]._id, title, description, price,
  })));
  providers.push({ profile, services });
}

const todayMs = new Date(new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10) + "T00:00:00.000Z").getTime();
const mk = (customer, p, s, offset, slot, status) => ({
  customer: customer._id, provider: providers[p].profile._id, service: providers[p].services[s]._id,
  scheduledDate: new Date(todayMs + offset * 86400e3), timeSlot: slot,
  address: "Flat 4B, Lakeview Apartments, Kochi 682030",
  problemDescription: "Please check and fix the issue.", priceAtBooking: providers[p].services[s].price, status,
});

const bookings = await Booking.insertMany([
  mk(customers[0], 0, 0, -10, "09:00-11:00", "completed"),
  mk(customers[1], 0, 1, -7, "11:00-13:00", "completed"),
  mk(customers[0], 1, 0, -5, "14:00-16:00", "completed"),
  mk(customers[0], 2, 0, 2, "09:00-11:00", "pending"),
  mk(customers[1], 3, 0, 3, "16:00-18:00", "accepted"),
  mk(customers[1], 1, 1, -3, "09:00-11:00", "rejected"),
]);

await Review.insertMany([
  { booking: bookings[0]._id, customer: customers[0]._id, provider: providers[0].profile._id, rating: 5, comment: "Quick and neat work. Highly recommended." },
  { booking: bookings[1]._id, customer: customers[1]._id, provider: providers[0].profile._id, rating: 4, comment: "Good service, arrived on time." },
  { booking: bookings[2]._id, customer: customers[0]._id, provider: providers[1].profile._id, rating: 5, comment: "Fixed the leak in minutes." },
]);
await updateProviderRating(providers[0].profile._id);
await updateProviderRating(providers[1].profile._id);

console.log("Seeded. Demo logins (password Password@123): customer@letsfix.com, provider1@letsfix.com (approved), provider5@letsfix.com (pending).");
console.log(`Admin: ${adminEmail} / ${adminPassword}`);
await mongoose.disconnect();
