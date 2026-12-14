import express from "express";
import cors from "cors";
import categoryRoutes from "./routes/categoryRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Let'sFix API is running" });
});

app.use("/api/categories", categoryRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
