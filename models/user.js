import mongoose from "mongoose";

// Mongoose schema for application users.
// Supports admins and technicians with email, employee ID, and hashed credentials.
const userSchema = new mongoose.Schema(
    {

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    employeeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    role: {
      type: String,
      enum: ["admin", "technician"],
      default: "technician",
    },

    approvalStatus: {
      type: String,
      enum: ["pending", "approved"],
      default: "approved",
    },

     profileImage: {
     type: String,
     required : true,
     default: "/defult-profile.png"
    },

    resetPasswordToken: {
      type: String,
      default: null,
    },

    resetPasswordExpires: {
      type: Date,
      default: null,
    }
  },

  {
    timestamps: true,
  }

);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;


