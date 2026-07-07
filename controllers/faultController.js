import Fault from "../models/fault.js";
import User from "../models/user.js";

const normalizeImageUrls = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter(Boolean);
  }
  return [value].filter(Boolean);
};

const normalizeFault = (fault) => {
  const faultObject = fault.toObject ? fault.toObject() : { ...fault };
  const technician = faultObject.technician;
  const technicianName = technician
    ? `${technician.firstName || ""} ${technician.lastName || ""}`.trim()
    : "";

  const beforeImages = normalizeImageUrls(faultObject.beforeImageUrl);
  const afterImages = normalizeImageUrls(faultObject.afterImageUrl);

  return {
    ...faultObject,
    reporterName: faultObject.employeeName || technicianName || "Pending",
    reporterEmployeeId: faultObject.employeeId || "N/A",
    technicianName: faultObject.repairSubmittedByName || technicianName || faultObject.employeeName || "Pending",
    submittedByName: technicianName || faultObject.employeeName || "Pending",
    beforeImages,
    afterImages,
    beforeImageUrl: beforeImages[0] || null,
    afterImageUrl: afterImages[0] || null,
    resolutionDate: faultObject.resolutionDate || faultObject.updatedAt || "Not recorded",
  };
};

// CREATE FAULT - POST /api/faults - http://localhost:5000/api/faults
export async function createFault(req, res) {
  try {
    const {
      faultType,
      status,
      description,
      location,
      beforeImageUrl,
      afterImageUrl,
      resolutionDate,
      repairSubmittedByName,
      repairSubmittedById,
    } = req.body;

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
      resolutionDate,
      repairSubmittedByName: repairSubmittedByName || employeeName,
      repairSubmittedById: repairSubmittedById || req.user.employeeId,
    });

    res.status(201).json({
      message: "Fault created successfully",
      fault: normalizeFault(fault),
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
    const normalizedFaults = faults.map(normalizeFault);

    res.status(200).json(normalizedFaults);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
}

// GET FAULT BY ID - GET /api/faults/:id
export async function getFaultById(req, res) {
  try {
    const fault = await Fault.findById(req.params.id).populate("technician", "firstName lastName email role");

    if (!fault) {
      return res.status(404).json({ message: "Fault not found" });
    }

    res.status(200).json(normalizeFault(fault));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// DELETE ONE FAULT - DELETE /api/faults/:id
export async function deleteFault(req, res) {
  try {
    const deletedFault = await Fault.findByIdAndDelete(req.params.id);

    if (!deletedFault) {
      return res.status(404).json({ message: "Fault not found" });
    }

    res.status(200).json({
      message: "Fault deleted successfully",
      fault: deletedFault,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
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
