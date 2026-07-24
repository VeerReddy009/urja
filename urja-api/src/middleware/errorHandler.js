const { UpstreamError } = require("../services/portalService");

module.exports = function errorHandler(err, req, res, next) {
    const statusCode = err instanceof UpstreamError ? err.statusCode : err.statusCode || 500;
    const message = err instanceof UpstreamError ? err.message : err.message || "Unexpected server error.";

    res.status(statusCode).json({
        success: false,
        error: message,
        ...(err.details ? { details: err.details } : {})
    });
};