import { useState, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';

// Fix default marker icon path issue in Vite + Leaflet
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// const API_BASE = 'http://localhost:5000/api';
const API_BASE = '/api';


// Helper component: lets user click on the map to move the pin
function LocationPicker({ position, setPosition }) {
  useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng]);
    },
  });
  return position ? <Marker position={position} /> : null;
}

// Helper component: smoothly pans map when GPS button is clicked
function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.flyTo(position, 15);
    }
  }, [position, map]);
  return null;
}

export default function GrievancePortal() {
  // Default center: Meerut, UP (updates automatically if user clicks "Use My GPS")
  const [position, setPosition] = useState([28.9845, 77.7064]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Pothole');
  const [severity, setSeverity] = useState('High');
  const [zone, setZone] = useState('');
  const [description, setDescription] = useState('');
  const [rating, setRating] = useState(2);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [recentReports, setRecentReports] = useState([]);

  // Fetch recent public reports so citizens can see live statuses & reviews
  const fetchReports = async () => {
    try {
      const res = await axios.get(`${API_BASE}/defects`);
      setRecentReports(res.data.defects || []);
    } catch (err) {
      console.error('Failed to fetch reports:', err);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // Use browser Geolocation API to grab current GPS coordinates
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition([pos.coords.latitude, pos.coords.longitude]);
      },
      (err) => {
        alert(`Could not detect GPS: ${err.message}. You can click directly on the map instead.`);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    setImageFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', category);
      formData.append('severity', severity);
      formData.append('zone', zone || 'General');
      formData.append('description', description);
      formData.append('rating', rating);
      formData.append('latitude', position[0]);
      formData.append('longitude', position[1]);
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const res = await axios.post(`${API_BASE}/defects`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setMessage(`Success! Grievance logged (ID: ${res.data.defect.id.slice(0, 8)}...)`);
      setTitle('');
      setDescription('');
      setImageFile(null);
      setPreviewUrl(null);
      fetchReports();
    } catch (err) {
      setMessage(`Error: ${err.response?.data?.error || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h2>Citizen Road Grievance & Condition Portal</h2>
      <p style={{ color: '#555' }}>
        Report potholes or road damage, pin the exact spot, and rate local road conditions.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '20px' }}>
        {/* LEFT COLUMN: Grievance Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label>
            <strong>Issue Title *</strong>
            <input
              type="text"
              required
              placeholder="e.g., Deep pothole near Garh Road crossing"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </label>

          <div style={{ display: 'flex', gap: '10px' }}>
            <label style={{ flex: 1 }}>
              <strong>Defect Category *</strong>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              >
                <option value="Pothole">Pothole</option>
                <option value="Crack">Road Crack</option>
                <option value="Waterlogging">Waterlogging</option>
                <option value="Broken Shoulder">Broken Road Edge</option>
              </select>
            </label>

            <label style={{ flex: 1 }}>
              <strong>Severity *</strong>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                style={{ width: '100%', padding: '8px', marginTop: '4px' }}
              >
                <option value="Low">Low (120h SLA)</option>
                <option value="Medium">Medium (72h SLA)</option>
                <option value="High">High (24h SLA)</option>
              </select>
            </label>
          </div>

          <label>
            <strong>Area / Ward / Highway Zone</strong>
            <input
              type="text"
              placeholder="e.g., Meerut-North, NH-334, Shastri Nagar"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </label>

          <label>
            <strong>Road Condition Rating (1 = Terrible, 5 = Smooth): {rating} / 5</strong>
            <input
              type="range"
              min="1"
              max="5"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              style={{ width: '100%', marginTop: '4px' }}
            />
          </label>

          <label>
            <strong>Condition Feedback / Landmark Details</strong>
            <textarea
              rows="3"
              placeholder="Describe traffic impact, depth, or nearby landmarks..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '4px' }}
            />
          </label>

          <label>
            <strong>Upload Road Photo</strong>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              style={{ display: 'block', marginTop: '4px' }}
            />
          </label>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Preview"
              style={{ width: '100%', maxHeight: '180px', objectFit: 'cover', borderRadius: '6px' }}
            />
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '12px',
              backgroundColor: '#1d4ed8',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            {loading ? 'Submitting Report...' : 'Submit Road Grievance'}
          </button>

          {message && (
            <p style={{ padding: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: '6px' }}>
              {message}
            </p>
          )}
        </form>

        {/* RIGHT COLUMN: Interactive Map Location Pin */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <strong>Pin Exact Location (Click map or use GPS)</strong>
            <button
              type="button"
              onClick={handleDetectGPS}
              style={{
                padding: '6px 12px',
                cursor: 'pointer',
                backgroundColor: '#0f766e',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
              }}
            >
              Use My GPS
            </button>
          </div>

          <p style={{ fontSize: '13px', color: '#444', margin: '0 0 8px 0' }}>
            Selected Coordinates: <code>{position[0].toFixed(5)}, {position[1].toFixed(5)}</code>
          </p>

          <div style={{ height: '380px', width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #ccc' }}>
            <MapContainer center={position} zoom={14} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <LocationPicker position={position} setPosition={setPosition} />
                            <RecenterMap position={position} />
            </MapContainer>
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: Live Public Feed & Road Reviews */}
      <hr style={{ margin: '32px 0' }} />
      <h3>Recent Citizen Reports &amp; Road Reviews ({recentReports.length})</h3>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '16px',
        }}
      >
        {recentReports.map((item) => (
          <div
            key={item.id}
            style={{ border: '1px solid #ddd', borderRadius: '8px', padding: '12px' }}
          >
            {item.image_url && (
              <img
                src={item.image_url}
                alt={item.title}
                style={{
                  width: '100%',
                  height: '140px',
                  objectFit: 'cover',
                  borderRadius: '6px',
                  marginBottom: '8px',
                }}
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 'bold' }}>{item.title}</span>
              <span
                style={{
                  fontSize: '12px',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  backgroundColor: item.status === 'Resolved' ? '#dcfce7' : '#fef3c7',
                }}
              >
                {item.status}
              </span>
            </div>

            <p style={{ fontSize: '13px', color: '#555', margin: '6px 0' }}>
              {item.category} &bull; {item.severity} &bull; Zone: {item.zone}
            </p>
            <p style={{ fontSize: '14px', margin: '4px 0' }}>
              Road Rating: {'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}
            </p>
            {item.description && (
              <p style={{ fontSize: '13px', color: '#333', marginTop: '6px' }}>
                {item.description}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

