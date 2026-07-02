import express from "express";
import { createFault, getFaultStats, getAllFaults, deleteFaults } from "../controllers/faultController.js";

const faultRouter = express.Router();

faultRouter.post("/", createFault);
faultRouter.get("/stats", getFaultStats);
faultRouter.get("/", getAllFaults);
faultRouter.delete("/", deleteFaults);

export default faultRouter;
