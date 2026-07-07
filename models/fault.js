import mongoose from "mongoose";

const faultSchema = new mongoose.Schema(
    {
    faultType: String,
    status: String,

    description: String,

    location: {
        locationName: String,
        latitude: Number,
        longitude: Number
    },

    employeeId: {
        type: String,
        required: true,
        trim: true,
    },

    employeeName: {
        type: String,
        required: true,
        trim: true,
    },

    userId: {
        type: String,
        required: true,
        trim: true,
    },

    technician: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    beforeImageUrl: String,
    afterImageUrl: String,

}, { timestamps: true });

const Fault = mongoose.model("Fault", faultSchema);

export default Fault;