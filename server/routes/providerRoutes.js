import { Router } from "express";
import {
  getMyProfile, saveMyProfile, uploadVerificationDocs, deleteVerificationDoc,
  getDocument, listProviders, getProvider,
} from "../controllers/providerController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { uploadDocuments } from "../middleware/uploadMiddleware.js";

const router = Router();

router.get("/", listProviders);

// Provider's own profile (declared before "/:id")
router.get("/me", protect, authorize("provider"), getMyProfile);
router.put("/me", protect, authorize("provider"), saveMyProfile);
router.post("/me/documents", protect, authorize("provider"), uploadDocuments, uploadVerificationDocs);
router.delete("/me/documents/:filename", protect, authorize("provider"), deleteVerificationDoc);
router.get("/documents/:filename", protect, authorize("provider", "admin"), getDocument);

router.get("/:id", getProvider);
export default router;
