import express from "express";
import {
  loginUser,
  getAllUsers,
  registerUser
} from "../controllers/userController.js";

const userRouter = express.Router();


// REGISTER USER
userRouter.post("/register", registerUser);


// LOGIN USER
userRouter.post("/login", loginUser);


// GET ALL USERS (Admin use later)
userRouter.get("/", getAllUsers);



export default userRouter;