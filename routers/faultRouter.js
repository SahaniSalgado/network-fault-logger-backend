import express from "express";
import { createFault, getFaultStats, getAllFaults, getFaultById, completeFault, deleteFault, deleteFaults } from "../controllers/faultController.js";
import { protect } from "../middleware/authMiddleware.js";

const faultRouter = express.Router();

// Fault management routes
faultRouter.post("/", protect, createFault);
faultRouter.get("/stats", getFaultStats);
faultRouter.patch("/:id/complete", protect, completeFault);
faultRouter.get("/:id", getFaultById);
faultRouter.get("/", getAllFaults);
faultRouter.delete("/:id", deleteFault);
faultRouter.delete("/", deleteFaults);

export default faultRouter;
