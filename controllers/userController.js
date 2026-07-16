
import User from "../models/user.js";
import Fault from "../models/fault.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import crypto from "crypto";
import nodemailer from "nodemailer";

const googleClient = new OAuth2Client();
const RESET_TOKEN_EXPIRES_MS = 15 * 60 * 1000;

function getResetBaseUrl() {
  return process.env.FRONTEND_URL || "http://localhost:5173";
}

function getMailTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error("Email service is not configured");
  }

  if (
    SMTP_USER === "your-email@example.com" ||
    SMTP_PASS === "your-app-password" ||
    SMTP_USER.includes("example.com")
  ) {
    throw new Error("SMTP credentials are placeholders. Update backend .env with real values");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

async function sendPasswordResetEmail({ toEmail, firstName, resetUrl }) {
  const transporter = getMailTransporter();
  const fromEmail = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from: fromEmail,
    to: toEmail,
    subject: "Password Reset Request - Network Fault Logger",
    text: `Hello ${firstName},\n\nWe received a password reset request for your account.\n\nReset your password using this link: ${resetUrl}\n\nThis link expires in 15 minutes.\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Hello ${firstName},</p><p>We received a password reset request for your account.</p><p><a href="${resetUrl}">Click here to reset your password</a></p><p>This link expires in 15 minutes.</p><p>If you did not request this, you can ignore this email.</p>`,
  });
}

function buildAuthResponse(user, message = "Login successful") {
  const token = jwt.sign(
    {
      id: user._id,
      role: user.role,
      employeeId: user.employeeId,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );

  const safeUser = user.toObject();
  delete safeUser.password;

  return {
    message,
    token,
    user: safeUser,
  };
}

// User-facing authentication and management endpoints for registration, login, user listing, and deletion.
// These endpoints are used by the frontend to build the necessary admin + technician user workflows.

// REGISTER USER - http://localhost:5000/api/users/register
export async function registerUser(req, res) {
  try {
    const { firstName, lastName, email, password, employeeId } = req.body;
    const trimmedEmployeeId = employeeId?.trim();
    const normalizedEmail = email?.trim().toLowerCase();
    const normalizedRole = "technician";
    const approvalStatus = "pending";

    if (!firstName || !lastName || !normalizedEmail || !password || !trimmedEmployeeId) {
      return res.status(400).json({
        message: "Please provide first name, last name, email, password, and employee ID",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    const existingEmployeeId = await User.findOne({ employeeId: trimmedEmployeeId });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists with that email",
      });
    }

    if (existingEmployeeId) {
      return res.status(400).json({
        message: "Employee ID already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      firstName,
      lastName,
      email: normalizedEmail,
      password: hashedPassword,
      employeeId: trimmedEmployeeId,
      role: normalizedRole,
      approvalStatus,
    });

    const safeUser = user.toObject();
    delete safeUser.password;

    res.status(201).json({
      message: "Registration submitted. Awaiting admin approval",
      user: safeUser,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// LOGIN USER - http://localhost:5000/api/users/login
export async function loginUser(req, res) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    if (user.role === "technician" && user.approvalStatus === "pending") {
      return res.status(403).json({
        message: "Your account is pending admin approval",
      });
    }

    res.status(200).json(buildAuthResponse(user));
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// GOOGLE LOGIN - http://localhost:5000/api/users/google-login
export async function googleLoginUser(req, res) {
  try {
    const { credential } = req.body;

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        message: "Google OAuth is not configured on the server",
      });
    }

    if (!credential) {
      return res.status(400).json({
        message: "Google credential is required",
      });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const normalizedEmail = payload?.email?.trim().toLowerCase();

    if (!normalizedEmail || !payload?.email_verified) {
      return res.status(401).json({
        message: "Google account email is not verified",
      });
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        message: "No account found for this Google email. Please register first",
      });
    }

    if (user.role === "technician" && user.approvalStatus === "pending") {
      return res.status(403).json({
        message: "Your account is pending admin approval",
      });
    }

    res.status(200).json(buildAuthResponse(user, "Google login successful"));
  } catch (error) {
    res.status(401).json({
      message: "Google authentication failed",
    });
  }
}

// FORGOT PASSWORD - http://localhost:5000/api/users/forgot-password
export async function forgotPassword(req, res) {
  try {
    const normalizedEmail = req.body?.email?.trim().toLowerCase();

    if (!normalizedEmail) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email: normalizedEmail });

    // Keep this response generic to avoid account enumeration.
    if (!user) {
      return res.status(200).json({
        message: "If your account exists, a reset link has been sent to your email",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_EXPIRES_MS);
    await user.save();

    const resetUrl = `${getResetBaseUrl()}/reset-password/${rawToken}`;
    try {
      await sendPasswordResetEmail({
        toEmail: user.email,
        firstName: user.firstName,
        resetUrl,
      });
    } catch (mailError) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      throw mailError;
    }

    return res.status(200).json({
      message: "If your account exists, a reset link has been sent to your email",
    });
  } catch (error) {
    console.error("Forgot password mail error:", error.message);
    return res.status(500).json({
      message: "Failed to process reset request. Check SMTP settings on server",
    });
  }
}

// RESET PASSWORD - http://localhost:5000/api/users/reset-password/:token
export async function resetPassword(req, res) {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (!token) {
      return res.status(400).json({ message: "Reset token is required" });
    }

    if (!password || !confirmPassword) {
      return res.status(400).json({ message: "Password and confirm password are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: "Reset link is invalid or expired" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    return res.status(200).json({ message: "Password reset successful" });
  } catch (error) {
    return res.status(500).json({ message: "Failed to reset password" });
  }
}

// GET ALL USERS - http://localhost:5000/api/users
export async function getAllUsers(req, res) {
  try {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }

    const users = await User.find().select("-password").sort({ createdAt: -1 });

    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// DELETE TECHNICIAN USER
export async function deleteUser(req, res) {
  try {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }

    const userId = req.params.id;

    if (!userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    if (req.user._id.toString() === userId) {
      return res.status(400).json({ message: "You cannot delete your own account" });
    }

    const userToDelete = await User.findById(userId);

    if (!userToDelete) {
      return res.status(404).json({ message: "User not found" });
    }

    if (userToDelete.role !== "technician") {
      return res.status(400).json({ message: "Only technician accounts can be deleted from this page" });
    }

    await Fault.updateMany({ technician: userId }, { $set: { technician: null } });
    await User.findByIdAndDelete(userId);

    res.status(200).json({
      message: "Technician account deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// APPROVE TECHNICIAN USER
export async function approveUser(req, res) {
  try {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }

    const userId = req.params.id;

    if (!userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    const userToApprove = await User.findById(userId);

    if (!userToApprove) {
      return res.status(404).json({ message: "User not found" });
    }

    if (userToApprove.role !== "technician") {
      return res.status(400).json({ message: "Only technician accounts can be approved" });
    }

    if (userToApprove.approvalStatus === "approved") {
      return res.status(200).json({ message: "User is already approved" });
    }

    userToApprove.approvalStatus = "approved";
    await userToApprove.save();

    const safeUser = userToApprove.toObject();
    delete safeUser.password;

    res.status(200).json({
      message: "Technician account approved successfully",
      user: safeUser,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// CREATE ADMIN USER (ADMIN-ONLY)
export async function createAdminUser(req, res) {
  try {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }

    const { firstName, lastName, email, password, employeeId } = req.body;
    const trimmedEmployeeId = employeeId?.trim();
    const normalizedEmail = email?.trim().toLowerCase();

    if (!firstName || !lastName || !normalizedEmail || !password || !trimmedEmployeeId) {
      return res.status(400).json({
        message: "Please provide first name, last name, email, password, and employee ID",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    const existingEmployeeId = await User.findOne({ employeeId: trimmedEmployeeId });

    if (existingUser) {
      return res.status(400).json({ message: "User already exists with that email" });
    }

    if (existingEmployeeId) {
      return res.status(400).json({ message: "Employee ID already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      firstName,
      lastName,
      email: normalizedEmail,
      password: hashedPassword,
      employeeId: trimmedEmployeeId,
      role: "admin",
      approvalStatus: "approved",
    });

    const safeUser = user.toObject();
    delete safeUser.password;

    res.status(201).json({
      message: "Admin account created successfully",
      user: safeUser,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}
