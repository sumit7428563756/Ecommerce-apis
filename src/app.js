const express = require("express");
const authRoutes = require("./routes/authRoutes");
const profileRouter = require("./routes/profileRoutes");

const app = express();

app.use(express.json());
app.use("/uploads", express.static("uploads"));

app.use("/api/ecommerce", authRoutes, profileRouter);



module.exports = app;