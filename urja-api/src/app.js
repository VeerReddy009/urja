const express = require("express");
const swaggerUi = require("swagger-ui-express");
const openApiDocument = require("../docs/openapi.json");

const authRoutes = require("./routes/authRoutes");
const meterRoutes = require("./routes/meterRoutes");
const transformerRoutes = require("./routes/transformerRoutes");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/openapi.json", (req, res) => {
    res.json(openApiDocument);
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument, {
    explorer: true,
    swaggerOptions: {
        persistAuthorization: true
    }
}));

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Urja API is running successfully."
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/meters", meterRoutes);
app.use("/api/transformers", transformerRoutes);

app.use(errorHandler);

module.exports = app;