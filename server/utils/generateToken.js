import jwt from "jsonwebtoken";

// Token holds only the user id; the role is always re-read from the database.
const generateToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

export default generateToken;
