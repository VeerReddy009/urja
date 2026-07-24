const urjaPortal = require("../services/portalService");

function toPageNumber(value) {
    const page = Number.parseInt(value, 10);
    return Number.isFinite(page) && page > 0 ? page : 1;
}

function getSearchTerm(query) {
    if (typeof query.search === "string") {
        return query.search.trim();
    }

    if (typeof query.q === "string") {
        return query.q.trim();
    }

    return "";
}

exports.getMeters = async (req, res, next) => {
    try {
        const page = toPageNumber(req.query.page);
        const search = getSearchTerm(req.query);
        const meters = await urjaPortal.getMeters(page, search);

        res.json({
            success: true,
            data: meters
        });
    } catch (error) {
        next(error);
    }
};

exports.getMeterById = async (req, res, next) => {
    try {
        const { meterId } = req.params;
        const meter = await urjaPortal.getMeterById(meterId);

        res.json({
            success: true,
            data: meter
        });
    } catch (error) {
        next(error);
    }
};