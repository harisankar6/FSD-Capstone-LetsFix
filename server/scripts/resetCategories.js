import "dotenv/config";
import mongoose from "mongoose";
import Category from "../models/Category.js";

await mongoose.connect(process.env.MONGO_URI);
console.log("Database in use:", mongoose.connection.name);

await Category.deleteMany({});
await Category.syncIndexes();

const indexes = await Category.collection.indexes();
console.log("Indexes:", JSON.stringify(indexes, null, 2));

await mongoose.disconnect();
