import Fault from "../models/fault.js";
import User from "../models/user.js";

// CREATE FAULT - POST /api/faults - http://localhost:5000/api/faults
export async function createFault(req, res) {
  try {
    const { faultType, status, description, location, beforeImageUrl, afterImageUrl } = req.body;

    if (!req.user?.employeeId || !req.user?.firstName || !req.user?.lastName) {
      return res.status(400).json({
        message: "Authenticated employee details are required",
      });
    }

    const employeeName = `${req.user.firstName} ${req.user.lastName}`.trim();
    const userId = req.user._id?.toString?.() || req.user.id;

    const fault = await Fault.create({
      faultType,
      status,
      description,
      location,
      technician: req.user._id,
      employeeId: req.user.employeeId,
      employeeName,
      userId,
      beforeImageUrl,
      afterImageUrl,
    });

    res.status(201).json({
      message: "Fault created successfully",
      fault,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// GET FAULTS STATS - GET /api/faults/stats
export async function getFaultStats(req, res) {
  try {
    const total = await Fault.countDocuments();
    const pending = await Fault.countDocuments({ status: /pending/i });
    const completed = await Fault.countDocuments({ status: /completed/i });
    const technicians = await User.countDocuments({ role: "technician" });

    res.status(200).json({
      total,
      pending,
      completed,
      technicians,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// GET ALL FAULTS - GET /api/faults
export async function getAllFaults(req, res) {
  try {
    const faults = await Fault.find().populate("technician", "firstName lastName email role");

    const normalizedFaults = faults.map((fault) => {
      const faultObject = fault.toObject();
      const technician = faultObject.technician;
      const submittedByName = technician
        ? `${technician.firstName || ""} ${technician.lastName || ""}`.trim()
        : faultObject.employeeName || "Pending";

      return {
        ...faultObject,
        submittedByName,
      };
    });

    res.status(200).json(normalizedFaults);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// DELETE ALL FAULTS - DELETE /api/faults
export async function deleteFaults(req, res) {
  try {
    await Fault.deleteMany({});
    res.status(200).json({
      message: "All faults deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}
