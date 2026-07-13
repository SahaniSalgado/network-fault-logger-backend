import express from "express";
import { createFault, getFaultStats, getAllFaults, getFaultById, deleteFault, deleteFaults } from "../controllers/faultController.js";
import { protect } from "../middleware/authMiddleware.js";

const faultRouter = express.Router();

// Fault management routes
faultRouter.post("/", protect, createFault);
faultRouter.get("/stats", getFaultStats);
faultRouter.get("/:id", getFaultById);
faultRouter.get("/", getAllFaults);
faultRouter.delete("/:id", deleteFault);
faultRouter.delete("/", deleteFaults);

export default faultRouter;
