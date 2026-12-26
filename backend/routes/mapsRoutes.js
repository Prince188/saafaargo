const express = require("express");
const router = express.Router();
const { autocomplete, placeDetails, computeRoutes, reverseGeocode } = require("../controllers/mapsController");

router.get("/autocomplete", autocomplete);
router.get("/place/:placeId", placeDetails);
router.post("/routes", computeRoutes);
router.get("/geocode", reverseGeocode);

module.exports = router;
