import express from "express";
import {
  loginUser,
  googleLoginUser,
  forgotPassword,
  resetPassword,
  getAllUsers,
  registerUser,
  deleteUser,
  approveUser,
  createAdminUser,
} from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";

const userRouter = express.Router();

// User authentication and management routes.
// These routes handle registration, login, user listing, and technician deletion.

// REGISTER USER
userRouter.post("/register", registerUser);

// LOGIN USER
userRouter.post("/login", loginUser);

// GOOGLE LOGIN USER
userRouter.post("/google-login", googleLoginUser);

// FORGOT PASSWORD
userRouter.post("/forgot-password", forgotPassword);

// RESET PASSWORD
userRouter.post("/reset-password/:token", resetPassword);

// GET ALL USERS
userRouter.get("/", protect, getAllUsers);

// DELETE TECHNICIAN ACCOUNT
userRouter.delete("/:id", protect, deleteUser);

// APPROVE TECHNICIAN ACCOUNT
userRouter.patch("/:id/approve", protect, approveUser);

// CREATE ADMIN ACCOUNT (ADMIN-ONLY)
userRouter.post("/admin", protect, createAdminUser);



export default userRouter;