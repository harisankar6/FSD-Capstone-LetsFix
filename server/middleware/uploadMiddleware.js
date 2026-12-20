import multer from "multer";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import HttpError from "../utils/HttpError.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DOCUMENT_DIR = path.join(__dirname, "..", "uploads", "documents");

const ALLOWED = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png" };

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, DOCUMENT_DIR),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ALLOWED[file.mimetype]}`),
});

export const uploadDocuments = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) =>
    ALLOWED[file.mimetype]
      ? cb(null, true)
      : cb(new HttpError(400, "Only PDF, JPG or PNG files are allowed")),
}).array("documents", 5);
