const express = require('express');
const supabase = require('../config/supabase');

const router = express.Router();

// Helper: Haversine formula to compute distance in meters between two GPS points
function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 1. CHECK live GPS movement for unusual stops/swerves & locate nearest patrol unit
router.post('/check-movement', async (req, res) => {
  try {
    const { latitude, longitude, speed_kmh, stopped_seconds, user_confirmed_issue } = req.body;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'latitude and longitude are required.' });
    }

    // Rule: Unusual movement if user is stopped > 20s mid-trip (speed < 2 km/h) or already confirmed an issue
    const isUnusual = user_confirmed_issue || (Number(speed_kmh) < 2 && Number(stopped_seconds) >= 20);

    if (!isUnusual) {
      return res.json({ status: 'NORMAL', anomalyDetected: false });
    }

    // Fetch available patrol units and find the closest one
    const { data: units, error } = await supabase
      .from('patrol_units')
      .select('*')
      .eq('is_available', true);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    let nearestUnit = null;
    let minDistance = Infinity;

    for (const unit of units) {
      const dist = getDistanceMeters(
        parseFloat(latitude),
        parseFloat(longitude),
        unit.latitude,
        unit.longitude
      );
      if (dist < minDistance) {
        minDistance = dist;
        nearestUnit = { ...unit, distance_meters: Math.round(dist) };
      }
    }

    res.json({
      status: 'ANOMALY_DETECTED',
      anomalyDetected: true,
      promptUser: !user_confirmed_issue,
      promptMessage: 'Unusual stop detected. Is there a road hazard or pothole our department can fix?',
      nearestPatrolUnit: nearestUnit,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. ADD a patrol unit (helper route to seed units for testing)
router.post('/patrol-units', async (req, res) => {
  try {
    const { unit_name, contact_email, latitude, longitude } = req.body;
    const { data, error } = await supabase
      .from('patrol_units')
      .insert([{ unit_name, contact_email, latitude: parseFloat(latitude), longitude: parseFloat(longitude) }])
      .select();

    if (error) return res.status(500).json({ error: error.message });
    res.status(201).json({ message: 'Patrol unit added!', unit: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// 3. GET all patrol units (to display on Admin map)
router.get('/patrol-units', async (req, res) => {
  const { data, error } = await supabase.from('patrol_units').select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json({ units: data });
});

module.exports = router;
