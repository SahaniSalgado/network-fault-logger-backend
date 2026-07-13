
import User from "../models/user.js";
import Fault from "../models/fault.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// User-facing authentication and management endpoints for registration, login, user listing, and deletion.
// These endpoints are used by the frontend to build the necessary admin + technician user workflows.

// REGISTER USER - http://localhost:5000/api/users/register
export async function registerUser(req, res) {
  try {
    const { firstName, lastName, email, password, role, employeeId } = req.body;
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
      role,
    });

    const safeUser = user.toObject();
    delete safeUser.password;

    res.status(201).json({
      message: "User registered successfully",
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

    res.status(200).json({
      message: "Login successful",
      token,
      user: safeUser,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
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
