import Fault from "../models/fault.js";
import User from "../models/user.js";

// Convert a stored value into a normalized array of image URLs.
// This supports both single string values and arrays of URLs.
const normalizeImageUrls = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter(Boolean);
  }
  return [value].filter(Boolean);
};

// Normalize a fault document into a shape that is easier to consume by clients.
// This includes reporter names, technician names, image arrays, and default values.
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
      repairNote,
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
      repairNote,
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
    // Build query filters from request query parameters
    const {
      techEmployeeId,
      techName,
      location,
      resolver,
      status,
      faultType,
      startDate,
      endDate,
    } = req.query;

    const filter = {};

    // Status filter (case-insensitive). If 'All' or not provided, don't filter by status.
    if (status && status.toLowerCase() !== "all") {
      filter.status = new RegExp(`^${status}$`, "i");
    }

    // Fault type filter
    if (faultType) {
      filter.faultType = faultType;
    }

    // Location filter (search in location.locationName)
    if (location) {
      filter["location.locationName"] = new RegExp(location, "i");
    }

    // Date range filter on creation date
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const sd = new Date(startDate);
        if (!isNaN(sd)) filter.createdAt.$gte = sd;
      }
      if (endDate) {
        const ed = new Date(endDate);
        if (!isNaN(ed)) filter.createdAt.$lte = ed;
      }
      // Remove empty createdAt if dates were invalid
      if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
    }

    // Resolver / submitted-by search: matches repairSubmittedByName, repairSubmittedById, or employeeName
    if (resolver) {
      const re = new RegExp(resolver, "i");
      filter.$or = filter.$or || [];
      filter.$or.push({ repairSubmittedByName: re }, { repairSubmittedById: re }, { employeeName: re });
    }

    // Technician filters may require looking up users first
    const techIds = [];
    if (techEmployeeId || techName) {
      const userQuery = {};
      const orCond = [];
      if (techEmployeeId) {
        userQuery.employeeId = techEmployeeId;
      }
      if (techName) {
        const nameRe = new RegExp(techName, "i");
        orCond.push({ firstName: nameRe }, { lastName: nameRe });
        // also try matching full name
        orCond.push({ $expr: { $regexMatch: { input: { $concat: ["$firstName", " ", "$lastName"] }, regex: techName, options: "i" } } });
      }

      let users = [];
      if (Object.keys(userQuery).length > 0) {
        users = await User.find(userQuery).select("_id employeeId firstName lastName");
      }

      if (orCond.length > 0) {
        const orUsers = await User.find({ $or: orCond }).select("_id employeeId firstName lastName");
        users = users.concat(orUsers);
      }

      // Deduplicate ids
      users.forEach((u) => {
        if (u && u._id) techIds.push(u._id);
      });

      if (techIds.length > 0) {
        filter.technician = { $in: techIds };
      }
    }

    const faults = await Fault.find(filter).populate("technician", "firstName lastName email role employeeId");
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

// COMPLETE IN-PROGRESS FAULT - PATCH /api/faults/:id/complete
export async function completeFault(req, res) {
  try {
    const { afterImageUrl, repairNote, resolutionDate } = req.body;

    if (!afterImageUrl) {
      return res.status(400).json({ message: "After-repair image is required" });
    }

    const fault = await Fault.findById(req.params.id);

    if (!fault) {
      return res.status(404).json({ message: "Fault not found" });
    }

    const currentUserId = req.user?._id?.toString?.() || req.user?.id;
    const faultTechnicianId = fault.technician?.toString?.();
    const isOwnerByTechnician = Boolean(currentUserId && faultTechnicianId && currentUserId === faultTechnicianId);
    const isOwnerByEmployeeId = Boolean(req.user?.employeeId && fault.employeeId === req.user.employeeId);
    const isAdmin = req.user?.role === "admin";

    if (!isOwnerByTechnician && !isOwnerByEmployeeId && !isAdmin) {
      return res.status(403).json({ message: "You can only complete your own in-progress faults" });
    }

    if (!fault.status || !/in\s*progress/i.test(fault.status)) {
      return res.status(400).json({ message: "Only in-progress faults can be marked completed" });
    }

    const existingAfterImages = normalizeImageUrls(fault.afterImageUrl);
    fault.afterImageUrl = [...existingAfterImages, afterImageUrl];
    fault.status = "Completed";
    fault.repairNote = repairNote || "";
    fault.resolutionDate = resolutionDate || new Date().toISOString();
    fault.repairSubmittedByName = `${req.user?.firstName || ""} ${req.user?.lastName || ""}`.trim() || fault.repairSubmittedByName;
    fault.repairSubmittedById = req.user?.employeeId || currentUserId || fault.repairSubmittedById;

    await fault.save();

    const populatedFault = await Fault.findById(fault._id).populate("technician", "firstName lastName email role employeeId");

    res.status(200).json({
      message: "Fault marked as completed",
      fault: normalizeFault(populatedFault),
    });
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
