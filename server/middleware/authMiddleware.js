import jwt from "jsonwebtoken";
import User from "../models/User.js";
import HttpError from "../utils/HttpError.js";

const loadUser = async (header) => {
  const token = header.split(" ")[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET); // throws on bad/expired token
  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    throw new HttpError(401, "Not authorized, user not found or disabled");
  }
  return user;
};

// Authentication: who are you? Sets req.user.
export const protect = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new HttpError(401, "Not authorized, no token");
  }
  req.user = await loadUser(header);
  next();
};

// Sets req.user when a valid token is present, otherwise continues as a guest.
export const optionalAuth = async (req, res, next) => {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    try {
      req.user = await loadUser(header);
    } catch {
      /* treat as guest */
    }
  }
  next();
};

// Authorization: are you allowed? Must run after protect.
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new HttpError(403, "You do not have permission to do this");
    }
    next();
  };
