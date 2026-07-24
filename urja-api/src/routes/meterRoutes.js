const express = require("express");
const router = express.Router();

const meterController = require("../controllers/meterController");

router.get("/", meterController.getMeters);

router.get("/:meterId", meterController.getMeterById);

module.exports = router;