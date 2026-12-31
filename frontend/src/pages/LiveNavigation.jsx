import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  useMapEvents,
} from 'react-leaflet';

// const API_BASE = 'http://localhost:5000/api';
const API_BASE = '/api';


// Helper component: lets user click on the map to set their destination
function DestinationPicker({ setDestination }) {
  useMapEvents({
    click(e) {
      setDestination([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export default function LiveNavigation() {
  // User's live GPS coordinates (defaults to central Meerut)
  const [currentPos, setCurrentPos] = useState([28.9845, 77.7064]);
  // Destination coordinates (defaults ~2.5 km away so you can test routing immediately)
  const [destination, setDestination] = useState([28.9985, 77.7240]);
  const [routeCoords, setRouteCoords] = useState([]);
  const [routeSummary, setRouteSummary] = useState(null);

  // Known road defects to warn drivers along the route
  const [defects, setDefects] = useState([]);

  // Live Trip & Movement Anomaly States
  const [isNavigating, setIsNavigating] = useState(false);
  const [speedKmh, setSpeedKmh] = useState(35);
  const [stoppedSeconds, setStoppedSeconds] = useState(0);
  const [alertModal, setAlertModal] = useState(null);
  const [patrolDispatchInfo, setPatrolDispatchInfo] = useState(null);

  const watchIdRef = useRef(null);

  // 1. Load reported road defects so they appear as warning dots on the navigation map
  useEffect(() => {
    axios
      .get(`${API_BASE}/defects?status=Open`)
      .then((res) => setDefects(res.data.defects || []))
      .catch((err) => console.error('Failed to fetch road hazards:', err));
  }, []);

  // 2. Fetch driving route from free OSRM API whenever start or destination changes
      const fetchRoute = async () => {
    try {
      const host = 'router.' + 'project-osrm.org';
      const url = `https://${host}/route/v1/driving/${currentPos[1]},${currentPos[0]};${destination[1]},${destination[0]}?overview=full&geometries=geojson`;

      const res = await axios.get(url);

      if (res.data.routes && res.data.routes.length > 0) {
        const route = res.data.routes[0];
        const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        setRouteCoords(latLngs);
        setRouteSummary({
          distanceKm: (route.distance / 1000).toFixed(2),
          durationMin: Math.ceil(route.duration / 60),
        });
      }
    } catch (err) {
      console.error('Routing error:', err);
    }
  };

  


  useEffect(() => {
    fetchRoute();
  }, [currentPos, destination]);

  // 3. Call backend anomaly endpoint when unusual movement occurs
  const triggerMovementCheck = async (speed, stoppedSec, confirmedByUser = false) => {
    try {
      const res = await axios.post(`${API_BASE}/tracking/check-movement`, {
        latitude: currentPos[0],
        longitude: currentPos[1],
        speed_kmh: speed,
        stopped_seconds: stoppedSec,
        user_confirmed_issue: confirmedByUser,
      });

      if (res.data.anomalyDetected) {
        if (confirmedByUser) {
          setAlertModal(null);
          setPatrolDispatchInfo(res.data.nearestPatrolUnit);
        } else {
          setAlertModal(res.data);
        }
      }
    } catch (err) {
      console.error('Tracking check failed:', err);
    }
  };

  // 4. Start / Stop real browser GPS watchPosition
  const toggleNavigation = () => {
    if (isNavigating) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      setIsNavigating(false);
      setStoppedSeconds(0);
      return;
    }

    setIsNavigating(true);
    setPatrolDispatchInfo(null);

    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const newLat = pos.coords.latitude;
          const newLng = pos.coords.longitude;
          // Convert m/s to km/h (default to 0 if null on desktop)
          const currentSpeed = pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 0;

          setCurrentPos([newLat, newLng]);
          setSpeedKmh(currentSpeed);

          if (currentSpeed < 2) {
            setStoppedSeconds((prev) => {
              const updated = prev + 5;
              if (updated === 20) {
                triggerMovementCheck(currentSpeed, updated, false);
              }
              return updated;
            });
          } else {
            setStoppedSeconds(0);
          }
        },
        (err) => console.warn('GPS watch warning:', err.message),
        { enableHighAccuracy: true, maximumAge: 3000 }
      );
    }
  };

  // Clean up GPS watcher if user switches tabs
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h2>Smart GPS Navigation &amp; Road Hazard Monitor</h2>
      <p style={{ color: '#555' }}>
        Click anywhere on the map to set your destination. Red circles indicate reported potholes along your route.
      </p>

      {/* CONTROL BAR */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          padding: '14px',
          backgroundColor: '#f1f5f9',
          borderRadius: '8px',
          marginBottom: '16px',
        }}
      >
        <button
          onClick={toggleNavigation}
          style={{
            padding: '10px 16px',
            backgroundColor: isNavigating ? '#dc2626' : '#16a34a',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 'bold',
            cursor: 'pointer',
          }}
        >
          {isNavigating ? 'Stop Trip Monitoring' : 'Start Live Trip'}
        </button>

        {/* Demo button so you can test unusual-stop alerts from your desk */}
        <button
          onClick={() => {
            setSpeedKmh(0);
            setStoppedSeconds(25);
            triggerMovementCheck(0, 25, false);
          }}
          style={{
            padding: '10px 14px',
            backgroundColor: '#d97706',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          Simulate Unusual Stop (Demo)
        </button>

        {routeSummary && (
          <div style={{ marginLeft: 'auto', fontSize: '14px' }}>
            <strong>Route:</strong> {routeSummary.distanceKm} km (~{routeSummary.durationMin} mins) |{' '}
            <strong>Speed:</strong> {speedKmh} km/h
          </div>
        )}
      </div>

      {/* UNUSUAL MOVEMENT POP-UP BANNER */}
      {alertModal && (
        <div
          style={{
            padding: '16px',
            marginBottom: '16px',
            backgroundColor: '#fef2f2',
            border: '2px solid #dc2626',
            borderRadius: '8px',
          }}
        >
          <strong style={{ color: '#b91c1c', fontSize: '16px' }}>
            Unusual Movement / Sudden Stop Detected!
          </strong>
          <p style={{ margin: '8px 0' }}>{alertModal.promptMessage}</p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => triggerMovementCheck(0, 25, true)}
              style={{
                padding: '8px 14px',
                backgroundColor: '#dc2626',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
              }}
            >
              Yes, Report Road Issue &amp; Alert Patrol
            </button>
            <button
              onClick={() => {
                setAlertModal(null);
                setStoppedSeconds(0);
              }}
              style={{ padding: '8px 14px', cursor: 'pointer' }}
            >
              No, I&apos;m Safe (Dismiss)
            </button>
          </div>
        </div>
      )}

      {/* NEAREST PATROL DISPATCH CONFIRMATION */}
      {patrolDispatchInfo && (
        <div
          style={{
            padding: '14px',
            marginBottom: '16px',
            backgroundColor: '#eff6ff',
            border: '2px solid #2563eb',
            borderRadius: '8px',
          }}
        >
          <strong style={{ color: '#1d4ed8' }}>Nearest Patrol Unit Alerted!</strong>
          <p style={{ margin: '6px 0 0 0' }}>
            Dispatched <strong>{patrolDispatchInfo.unit_name}</strong> ({patrolDispatchInfo.distance_meters} meters away) to inspect your coordinates ({currentPos[0].toFixed(4)}, {currentPos[1].toFixed(4)}).
          </p>
        </div>
      )}

      {/* INTERACTIVE NAVIGATION MAP */}
      <div style={{ height: '440px', width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #ccc' }}>
        <MapContainer center={currentPos} zoom={14} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <DestinationPicker setDestination={setDestination} />

          {/* User Start / Live Position Marker */}
          <Marker position={currentPos}>
            <Popup>Your Current Location</Popup>
          </Marker>

          {/* Destination Marker */}
          <Marker position={destination}>
            <Popup>Destination (Click anywhere on map to move)</Popup>
          </Marker>

          {/* Blue Driving Route Line */}
          {routeCoords.length > 0 && (
            <Polyline positions={routeCoords} pathOptions={{ color: '#2563eb', weight: 5 }} />
          )}
                    {/* Red Warning Circles for Open Road Defects */}
          {defects.map((d) => (
            <CircleMarker
              key={d.id}
              center={[d.latitude, d.longitude]}
              radius={9}
              pathOptions={{ color: '#dc2626', fillColor: '#ef4444', fillOpacity: 0.75 }}
            >
              <Popup>
                <strong>Hazard Ahead: {d.title}</strong>
                <br />
                {d.category} ({d.severity})
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}

