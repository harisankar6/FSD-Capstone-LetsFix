import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import providerRoutes from "./routes/providerRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import { TIME_SLOTS, KERALA_DISTRICTS } from "./utils/constants.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const app = express();

const allowed = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim());
app.use(cors({ origin: allowed }));
app.use(express.json());

app.get("/", (req, res) => res.json({ message: "Let'sFix API is running" }));
app.get("/api/meta", (req, res) => res.json({ success: true, timeSlots: TIME_SLOTS, districts: KERALA_DISTRICTS }));

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
