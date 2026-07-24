const urjaPortal = require("../services/portalService");

function toPageNumber(value) {
    const page = Number.parseInt(value, 10);
    return Number.isFinite(page) && page > 0 ? page : 1;
}

exports.getTransformers = async (req, res, next) => {
    try {
        const page = toPageNumber(req.query.page);
        const transformers = await urjaPortal.getTransformers(page);

        res.json({
            success: true,
            data: transformers
        });
    } catch (error) {
        next(error);
    }
};