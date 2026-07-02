import Fault from "../models/fault.js";

// CREATE FAULT - POST /api/faults - http://localhost:5000/api/faults
export async function createFault(req, res) {
  try {
    const { faultType, status, description, location, technician, beforeImageUrl, afterImageUrl } = req.body;

    const fault = await Fault.create({
      faultType,
      status,
      description,
      location,
      technician,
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

// GET ALL FAULTS - GET /api/faults
export async function getAllFaults(req, res) {
  try {
    const faults = await Fault.find().populate("technician", "firstName lastName email role");
    res.status(200).json(faults);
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
