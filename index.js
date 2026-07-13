import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import userRouter from "./routers/userRouter.js";
import faultRouter from "./routers/faultRouter.js";






// Load environment variables from .env before using them in configuration.
dotenv.config();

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