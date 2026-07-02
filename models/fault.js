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

    technician: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    beforeImageUrl: String,
    afterImageUrl: String,

}, { timestamps: true });

const Fault = mongoose.model("Fault", faultSchema);

export default Fault;