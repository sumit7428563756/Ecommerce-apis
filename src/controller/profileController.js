const pool = require("../config/db");



//get user profile
exports.getProfile = async (req, res) => {

    try {

        const userId = req.user.userId;

        const [rows] = await pool.query(
            "SELECT id, name, email, phone, gender, isProfileCompleted FROM users WHERE id = ?",
            [userId]
        );


        if (!rows.length) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            user: rows[0]
        });


    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Server error" + error.message

        });


    }

}


exports.updateProfile = async (req, res) => {
    try {

        const userId = req.user.userId;

        const { name, email, gender } = req.body;



        const profileImage = req.file
            ? `/uploads/images/${req.file.filename}`
            : null;

        if (!name && !email && !gender && !profileImage) {
            return res.status(400).json({
                success: false,
                message: "At least one field is required"
            });
        }


        console.log("BODY:", req.body);
        console.log("FILE:", req.file);

        // build dynamic query
        let fields = [];
        let values = [];

        if (name) {
            fields.push("name = ?");
            values.push(name);
        }

        if (email) {
            fields.push("email = ?");
            values.push(email);
        }

        if (gender) {
            fields.push("gender = ?");
            values.push(gender);
        }

        if (profileImage) {
            fields.push("profile_image = ?");
            values.push(profileImage);
        }

        values.push(userId);

        const sql = `UPDATE users SET ${fields.join(", ")} WHERE id = ?`;

        await pool.query(sql, values);

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            imageUrl: profileImage
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Server error: " + error.message
        });
    }
};