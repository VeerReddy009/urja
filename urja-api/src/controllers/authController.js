const urjaPortal = require("../services/portalService");

exports.login = async (req, res, next) => {
    try {
        const credentials = {
            username: req.body?.username || req.body?.email,
            password: req.body?.password
        };

        const session = await urjaPortal.login(credentials);

        res.json({
            success: true,
            message: "Portal session established.",
            data: session
        });
    } catch (error) {
        next(error);
    }
};