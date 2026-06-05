const jwt = require("jsonwebtoken");
const generateOTP = require("../services/otpGenerator");
const pool = require("../config/db");
const bcrypt = require("bcrypt");
const checkRateLimit = require("../services/checkRateLimit");



// send OTP to user
exports.sendOtp = async (req, res) => {

    try {

        const { phone } = req.body;

        if (!phone || phone.length !== 10) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone number"
            });
        }

        //query for check existing user
        const [existingUser] = await pool.query(
            "SELECT * FROM users WHERE phone = ?",
            [phone]
        );

        if (existingUser.length > 0 && existingUser[0].isProfileCompleted === 1) {
            return res.status(400).json({
                success: false,
                message: "User already exists. Please login."
            });
        }

        const rateLimitResult = await checkRateLimit(phone);

        if (!rateLimitResult.allowed) {
            return res.status(429).json({
                success: false,
                message: rateLimitResult.message
            });
        }

        const otp = generateOTP();
        // otp expiry for 5 min
        const otpExpiry = Date.now() + 5 * 60 * 1000;

        //query for insert user data with otp and otp expiry time
        await pool.query(
            `INSERT INTO otp_verifications (phone, otp, otpExpiry) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE otp = VALUES(otp), otpExpiry = VALUES(otpExpiry)`,
            [phone, otp, otpExpiry]
        );


        res.status(200).json({
            success: true,
            message: "OTP sent successfully",
            otp: otp
        });

        await pool.query(
            "INSERT INTO otp_requests (phone) VALUES (?)",
            [phone]
        );

    } catch (error) {
        res.status(500).json({

            success: false,
            message: "Server error" + error.message
        });

    }
}

//verify OTP and create user
exports.verifyOtp = async (req, res) => {

    try {

        const { phone, otp } = req.body;

        if (!phone || phone.length !== 10 || !otp || otp.length !== 6) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone number or OTP"
            });
        }

        //query for get the latest otp for the phone number
        const [rows] = await pool.query(
            `SELECT * FROM otp_verifications WHERE phone = ? AND otp = ?
            ORDER BY id DESC LIMIT 1`,
            [phone, otp]
        );

        if (rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid OTP"
            });

        }

        const otpData = rows[0];

        if (otpData.otpExpiry < Date.now()) {
            return res.status(400).json({
                success: false,
                message: "OTP expired"
            });
        }

        //query for create user after successful otp verification
        const tempToken = jwt.sign(
            {
                phone: phone,
                verified: true
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "10m"
            }
        );


        //delete the otp record after successful verification
        await pool.query(
            "DELETE FROM otp_verifications WHERE phone = ?",
            [phone]
        );

        return res.status(200).json({
            success: true,
            message: "OTP verified successfully",
            tempToken
        });



    } catch (error) {

        res.status(500).json({

            success: false,
            message: "Server error" + error.message
        });
    }

}


// signup user after otp verification
exports.signup = async (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            password,
            confirmPassword,
            gender
        } = req.body;

        if (!name || !email || !phone || !password || !confirmPassword || !gender) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Password and confirm password do not match"
            });
        }

        // 🔥 check temp token verification
        const token = req.headers.authorization?.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "OTP verification required"
            });
        }


        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!decoded.verified || decoded.phone !== phone) {
            return res.status(401).json({
                success: false,
                message: "Invalid verification"
            });
        }

        // Check existing user
        const [existingUser] = await pool.query(
            `SELECT id FROM users WHERE email = ? OR phone = ?`,
            [email, phone]
        );

        if (existingUser.length > 0) {
            return res.status(400).json({
                success: false,
                message: "User already exists"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert user
        const [result] = await pool.query(
            `INSERT INTO users (name, email, phone, password, gender, isProfileCompleted)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [name, email, phone, hashedPassword, gender, 1]
        );

        res.status(201).json({
            success: true,
            message: "Signup successful",
            user: {
                id: result.insertId,
                name: name,
                email: email,
                phone: phone,
                gender: gender
            }
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// login user
exports.login = async (req, res) => {
    try {
        const { phone, password } = req.body;

        if (!phone || !password) {
            return res.status(400).json({
                success: false,
                message: "Phone and password are required"
            });
        }

        // single query (optimized)
        const [rows] = await pool.query(
            `SELECT id, name, email, phone, gender, password, isProfileCompleted 
             FROM users WHERE phone = ?`,
            [phone]
        );

        if (!rows.length) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone or password"
            });
        }

        const user = rows[0];

        // password check
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone or password"
            });
        }

        // optional: block incomplete profile
        if (user.isProfileCompleted === 0) {
            return res.status(403).json({
                success: false,
                message: "Please complete your profile first"
            });
        }

        // generate token
        const token = jwt.sign(
            {
                userId: user.id,
                phone: user.phone
            },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        // remove password before sending
        delete user.password;

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

//otp request for forgot password
exports.otpRequestForgot = async (req, res) => {


    try {

        console.log("HEADERS:", req.headers);
        console.log("BODY:", req.body);
        const { phone } = req.body;

        if (!phone || phone.length !== 10) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone number"
            });
        }

        //query for check existing user
        const [existingUser] = await pool.query(
            "SELECT * FROM users WHERE phone = ?",
            [phone]
        );

        if (existingUser.length === 0) {
            return res.status(400).json({
                success: false,
                message: "User not found with this phone number"
            });
        }

        const rateLimitResult = await checkRateLimit(phone);

        if (!rateLimitResult.allowed) {
            return res.status(429).json({
                success: false,
                message: rateLimitResult.message
            });
        }

        const otp = generateOTP();
        // otp expiry for 5 min
        const otpExpiry = Date.now() + 5 * 60 * 1000;


        return res.status(200).json({
            success: true,
            message: "OTP sent successfully",
            otp: otp
        });


    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
}


//verify otp with forgot password
exports.verifyOtpandResetPassword = async (req, res) => {


    try {
        const { phone, otp, newPassword } = req.body; 

        if (!phone || phone.length !== 10 || !otp || otp.length !== 6) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone number or OTP"
            });
        }

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Invalid new password"
            });
        }


        //quesry for get user with phone number
        const [existingUser] = await pool.query(
            "SELECT * FROM users WHERE phone = ?",
            [phone]
        );

        if (existingUser.length === 0) {
            return res.status(400).json({
                success: false,
                message: "User not found with this phone number"
            });
        }

        // Hash new password        
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        //update password in database
        await pool.query(
            "UPDATE users SET password = ? WHERE phone = ?",
            [hashedPassword, phone]
        );

        return res.status(200).json({
            success: true,
            message: "Password reset successful"
        });


    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }


}


