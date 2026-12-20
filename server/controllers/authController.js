import bcrypt from "bcryptjs";
import User from "../models/User.js";
import HttpError from "../utils/HttpError.js";
import generateToken from "../utils/generateToken.js";
import { isEmail, isPhone } from "../utils/validators.js";

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
});

export const register = async (req, res) => {
  const { name, email, phone, password, role = "customer" } = req.body ?? {};

  if (!name || !email || !phone || !password) {
    throw new HttpError(400, "Name, email, phone and password are required");
  }
  // Values must be plain strings (a JSON body can also contain numbers, arrays or objects).
  if ([name, email, phone, password].some((v) => typeof v !== "string")) {
    throw new HttpError(400, "Name, email, phone and password must be text");
  }
  if (name.trim().length < 2) throw new HttpError(400, "Name must be at least 2 characters");
  if (!isEmail(email)) throw new HttpError(400, "Enter a valid email address");
  if (!isPhone(phone)) throw new HttpError(400, "Enter a valid 10-digit mobile number");
  if (typeof password !== "string" || password.length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters");
  }
  // Whitelist: admins are never created through public registration.
  if (!["customer", "provider"].includes(role)) {
    throw new HttpError(400, "Role must be customer or provider");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, phone, passwordHash, role });

  res.status(201).json({ success: true, token: generateToken(user._id), user: publicUser(user) });
};

export const login = async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) throw new HttpError(400, "Email and password are required");

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+passwordHash");
  const ok = user && (await bcrypt.compare(String(password), user.passwordHash));

  // Same message for unknown email and wrong password (prevents user enumeration).
  if (!ok || !user.isActive) throw new HttpError(401, "Invalid email or password");

  res.json({ success: true, token: generateToken(user._id), user: publicUser(user) });
};

export const getMe = async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
};
