import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import userRouter from "./routers/userRouter.js";

dotenv.config();

const app = express(); // ✅ CREATE APP FIRST

app.use(express.json()); // middleware


// plug routers
app.use("/api/users", userRouter);


// MongoDB connection
const mongodbURI = process.env.MONGO_URI;

mongoose
  .connect(mongodbURI)
  .then(() => {
    console.log("connected to mongodb");

    // start server ONLY after DB connects
    app.listen(5000, () => {
      console.log("server is running on port 5000");
    });
  })
  .catch((err) => {
    console.log("MongoDB connection error:", err.message);
  });