import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

await mongoose.connect(process.env.MONGO_URI);
const email = process.env.ADMIN_EMAIL.toLowerCase();

if (await User.findOne({ email })) {
  console.log("Admin already exists:", email);
} else {
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
  await User.create({ name: "Admin", email, phone: "9999999999", passwordHash, role: "admin" });
  console.log("Admin created:", email);
}
await mongoose.disconnect();
