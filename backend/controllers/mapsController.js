const cache = require("../util/cache");
const { createCircuitBreaker } = require("../util/circuitBreaker");
const logger = require("../util/logger");

function getMapsKey() {
    return process.env.GOOGLE_MAPS_API_KEY || process.env.REACT_APP_GOOGLE_API_KEY || "";
}

const fetchMapsWithBreaker = createCircuitBreaker(
    "google_maps_api",
    async (url, options = {}) => {
        const res = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(10000),
        });
        return res;
    },
    { failureThreshold: 5, cooldownMs: 30000, timeoutMs: 11000 }
);

exports.autocomplete = async (req, res) => {
    try {
        const key = getMapsKey();
        const query = String(req.query.q || "").trim();
        if (!key || query.length < 3) {
            return res.json({ suggestions: [] });
        }

        const cacheKey = `maps:ac:${query.toLowerCase()}`;
        const cached = await cache.getJson(cacheKey);
        if (cached) return res.json(cached);

        const response = await fetchMapsWithBreaker("https://places.googleapis.com/v1/places:autocomplete", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": key,
            },
            body: JSON.stringify({
                input: query,
                includedRegionCodes: ["in"],
                languageCode: "en",
            }),
        });

        if (!response.ok) {
            logger.warn("maps_autocomplete_upstream_error", { status: response.status, requestId: req.id });
            return res.json({ suggestions: [] });
        }

        const data = await response.json();
        const suggestions = (data.suggestions || [])
            .map((item) => item.placePrediction)
            .filter((p) => p?.placeId && p?.text?.text)
            .map((p) => ({
                placeId: p.placeId,
                displayName: p.text.text,
                mainText: p.structuredFormat?.mainText?.text || p.text.text,
                secondaryText: p.structuredFormat?.secondaryText?.text || "",
            }));

        const payload = { suggestions };
        await cache.setJson(cacheKey, payload, 300);
        res.json(payload);
    } catch (err) {
        logger.warn("maps_autocomplete_error", { error: err.message, requestId: req.id });
        res.json({ suggestions: [] });
    }
};

exports.placeDetails = async (req, res) => {
    try {
        const key = getMapsKey();
        const placeId = String(req.params.placeId || "").trim();
        if (!key || !placeId) {
            return res.status(400).json({ message: "Invalid placeId or server Maps key not configured" });
        }

        const cacheKey = `maps:place:${placeId}`;
        const cached = await cache.getJson(cacheKey);
        if (cached) return res.json(cached);

        const response = await fetchMapsWithBreaker(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
            headers: {
                "X-Goog-Api-Key": key,
                "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents",
            },
        });

        if (!response.ok) {
            return res.status(502).json({ message: "Failed to load place details" });
        }

        const data = await response.json();
        const components = data.addressComponents || [];
        const locality = components.find((c) => c.types?.includes("locality"))?.longText;
        const admin2 = components.find((c) => c.types?.includes("administrative_area_level_2"))?.longText;
        const admin1 = components.find((c) => c.types?.includes("administrative_area_level_1"))?.longText;
        const city = locality || admin2 || admin1 || data.displayName?.text;

        const payload = {
            place: {
                displayName: data.formattedAddress || data.displayName?.text || "",
                address: data.formattedAddress || data.displayName?.text || "",
                city: city || undefined,
                lat: data.location?.latitude,
                lng: data.location?.longitude,
            },
        };
        await cache.setJson(cacheKey, payload, 3600);
        res.json(payload);
    } catch (err) {
        logger.warn("maps_place_details_error", { error: err.message, requestId: req.id });
        res.status(502).json({ message: "Maps service unavailable" });
    }
};

exports.computeRoutes = async (req, res) => {
    try {
        const key = getMapsKey();
        const { origin, destination } = req.body || {};
        if (!key || origin?.lat == null || origin?.lng == null || destination?.lat == null || destination?.lng == null) {
            return res.status(400).json({ message: "Valid origin and destination coordinates are required" });
        }

        const cacheKey = `maps:route:${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}:${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
        const cached = await cache.getJson(cacheKey);
        if (cached) return res.json(cached);

        const response = await fetchMapsWithBreaker("https://routes.googleapis.com/directions/v2:computeRoutes", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": key,
                "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
            },
            body: JSON.stringify({
                origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
                destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
                travelMode: "DRIVE",
                routingPreference: "TRAFFIC_UNAWARE",
            }),
        });

        if (!response.ok) {
            return res.status(502).json({ message: "Route calculation failed" });
        }

        const data = await response.json();
        const route = data.routes?.[0];
        if (!route) {
            return res.status(404).json({ message: "No route found" });
        }

        const distanceKm = Math.max(1, Math.round((route.distanceMeters || 0) / 1000));
        const durationSeconds = Number(String(route.duration || "0s").replace("s", "")) || 0;
        const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));

        const payload = {
            distanceKm,
            durationMinutes,
            encodedPolyline: route.polyline?.encodedPolyline || null,
        };
        await cache.setJson(cacheKey, payload, 1800);
        res.json(payload);
    } catch (err) {
        logger.warn("maps_routes_error", { error: err.message, requestId: req.id });
        res.status(502).json({ message: "Route service unavailable" });
    }
};

exports.reverseGeocode = async (req, res) => {
    try {
        const key = getMapsKey();
        const lat = Number(req.query.lat);
        const lng = Number(req.query.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return res.status(400).json({ message: "Valid lat and lng required" });
        }

        const fallback = {
            place: {
                displayName: `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                lat,
                lng,
            },
        };
        if (!key) return res.json(fallback);

        const cacheKey = `maps:geo:${lat.toFixed(4)},${lng.toFixed(4)}`;
        const cached = await cache.getJson(cacheKey);
        if (cached) return res.json(cached);

        const response = await fetchMapsWithBreaker(
            `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(key)}`
        );
        if (!response.ok) return res.json(fallback);

        const data = await response.json();
        const top = data.results?.[0];
        if (!top) return res.json(fallback);

        const components = top.address_components || [];
        const locality = components.find((c) => c.types?.includes("locality"))?.long_name;
        const admin2 = components.find((c) => c.types?.includes("administrative_area_level_2"))?.long_name;

        const payload = {
            place: {
                displayName: top.formatted_address,
                address: top.formatted_address,
                city: locality || admin2 || undefined,
                lat,
                lng,
            },
        };
        await cache.setJson(cacheKey, payload, 3600);
        res.json(payload);
    } catch {
        const lat = Number(req.query.lat) || 0;
        const lng = Number(req.query.lng) || 0;
        res.json({
            place: {
                displayName: `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                lat,
                lng,
            },
        });
    }
};
