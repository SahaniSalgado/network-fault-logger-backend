import mongoose from "mongoose";

const faultSchema = new mongoose.Schema(
  {
    faultType: String,
    status: String,
    description: String,

    location: {
      locationName: String,
      latitude: Number,
      longitude: Number,
    },

    employeeId: {
      type: String,
      trim: true,
    },

    employeeName: {
      type: String,
      trim: true,
    },

    userId: {
      type: String,
      trim: true,
    },

    technician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    beforeImageUrl: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },

    afterImageUrl: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },

    resolutionDate: String,
    repairSubmittedByName: String,
    repairSubmittedById: String,
  },
  { timestamps: true }
);

const Fault = mongoose.model("Fault", faultSchema);

export default Fault;