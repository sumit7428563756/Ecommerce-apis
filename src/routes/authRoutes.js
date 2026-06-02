const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const { sendOtp, verifyOtp, signup } = require("../controller/authController");

router.post("/send-otp", sendOtp);

router.post("/verify-otp", verifyOtp);
router.post("/signup", authMiddleware, signup);


module.exports = router;