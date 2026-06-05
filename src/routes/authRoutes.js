const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const { sendOtp, verifyOtp, signup, login,otpRequestForgot, verifyOtpandResetPassword} = require("../controller/authController");

router.post("/send-otp", sendOtp);

router.post("/verify-otp", verifyOtp);
router.post("/signup", authMiddleware, signup);
router.post("/login", login);
router.post("/verify-otp-reset", otpRequestForgot);
router.post("/reset-password", verifyOtpandResetPassword);

module.exports = router;