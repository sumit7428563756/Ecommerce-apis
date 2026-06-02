const pool = require("../config/db");

const checkRateLimit =  async (phone) => {

    // query to check the number of OTP requests made by the phone number in the last 5 minutes
    const [rows]  = await pool.query(
        `SELECT COUNT(*) as count
        FROM otp_requests WHERE phone = ? AND created_at > DATE_SUB(NOW(), INTERVAL 5 MINUTE)`,
        [phone]
    );


    if(rows[0].count >= 3) {
        return {
            allowed : false,
            message : "Too many OTP requests. Please try again after some time."
        };
    }

    return {
        allowed : true,
    };

};

module.exports = checkRateLimit;