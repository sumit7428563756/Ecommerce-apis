const pool = require("./src/config/db");
const app = require("./src/app");
require("dotenv").config();

async function startServer() {
    try {
        const connection = await pool.getConnection();

         const [rows] = await pool.query("SELECT 1");

        console.log(rows);

        console.log("Database connected successfully");

        connection.release();

        app.listen(process.env.PORT || 5000, () => {
            console.log(` Server running on port ${process.env.PORT || 5000}`);
        });

    }catch (error) {

        console.error(" Database Connection Failed:", error.message);

    }
};

startServer();

