const express = require("express");
const profileRouter = express.Router();
const upload = require("../middleware/upload");
const authMiddleware = require("../middleware/authMiddleware");

const { getProfile, updateProfile } = require("../controller/profileController");

profileRouter.get("/profile", authMiddleware, getProfile);
profileRouter.patch("/edit-profile", authMiddleware,   upload.single("image"),  updateProfile);

module.exports = profileRouter;