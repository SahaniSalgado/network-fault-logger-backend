import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import userRouter from "./routers/userRouter.js";
import faultRouter from "./routers/faultRouter.js";

// Load environment variables from the backend .env regardless of launch directory.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });

if (!process.env.GOOGLE_CLIENT_ID) {
  console.error("Missing GOOGLE_CLIENT_ID in backend .env");
}

const app = express(); 

// Middleware
app.use(cors());
app.use(express.json());

// Register API routes for users and fault management.
app.use("/api/users", userRouter);
app.use("/api/faults", faultRouter);







// MongoDB connection
const mongodbURI = process.env.MONGO_URI;

// Connect to MongoDB and start the application server once the database is available.
mongoose
  .connect(mongodbURI)
  .then(() => {
    console.log("connected to mongodb");

    app.listen(5000, () => {
      console.log("server is running on port 5000");
    });
  })
  .catch((err) => {
    console.log("MongoDB connection error:", err.message);
  });