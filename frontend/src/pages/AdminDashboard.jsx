import { useState, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
window.L=L;
import 'leaflet.heat';

// const API_BASE = 'http://localhost:5000/api';
const API_BASE = '/api';


// Custom Leaflet Heatmap Layer Component
function HeatmapLayer({ points, showHeatmap }) {
  const map = useMap();

  useEffect(() => {
    const heatFn = window.L?.heatLayer || L.heatLayer;
    if (!showHeatmap || !points || points.length === 0 || !heatFn) return;

    const heatLayer = heatFn(points, {
      radius: 28,
      blur: 18,
      maxZoom: 17,
    }).addTo(map);

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [map, points, showHeatmap]);

  return null;
}


export default function AdminDashboard() {
  const [defects, setDefects] = useState([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState([]);

  // Filter States
  const [categoryFilter, setCategoryFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');

  // Map View Toggle
  const [showHeatmap, setShowHeatmap] = useState(true);

  // Repair Modal / Form States
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [contractorName, setContractorName] = useState('');
  const [repairNotes, setRepairNotes] = useState('');
  const [afterImage, setAfterImage] = useState(null);
  const [submittingRepair, setSubmittingRepair] = useState(false);

  // Fetch filtered defects from Express backend
  const fetchDefects = async () => {
    try {
      const params = {};
      if (categoryFilter) params.category = categoryFilter;
      if (severityFilter) params.severity = severityFilter;
      if (statusFilter) params.status = statusFilter;
      if (zoneFilter.trim()) params.zone = zoneFilter.trim();

      const res = await axios.get(`${API_BASE}/defects`, { params });
      setDefects(res.data.defects || []);
    } catch (err) {
      console.error('Error fetching defects:', err);
    }
  };

  // Fetch past maintenance records
  const fetchMaintenanceLogs = async () => {
    try {
      const res = await axios.get(`${API_BASE}/maintenance`);
      setMaintenanceLogs(res.data.logs || []);
    } catch (err) {
      console.error('Error fetching maintenance logs:', err);
    }
  };

  useEffect(() => {
    fetchDefects();
  }, [categoryFilter, severityFilter, statusFilter, zoneFilter]);

  useEffect(() => {
    fetchMaintenanceLogs();
  }, []);

  // Quick status toggle (e.g., Open -> In Progress)
  const handleStatusChange = async (id, newStatus) => {
    try {
      await axios.patch(`${API_BASE}/defects/${id}`, { status: newStatus });
      fetchDefects();
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    }
  };

  // Submit full maintenance log & mark defect Resolved
  const handleLogRepair = async (e) => {
    e.preventDefault();
    if (!selectedDefect) return;
    setSubmittingRepair(true);

    try {
      const formData = new FormData();
      formData.append('defect_id', selectedDefect.id);
      formData.append('contractor_name', contractorName);
      formData.append('repair_notes', repairNotes);
      if (afterImage) {
        formData.append('after_image', afterImage);
      }

      await axios.post(`${API_BASE}/maintenance`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      alert('Repair logged and defect marked as Resolved!');
      setSelectedDefect(null);
      setContractorName('');
      setRepairNotes('');
      setAfterImage(null);
      fetchDefects();
      fetchMaintenanceLogs();
    } catch (err) {
      alert('Error logging repair: ' + (err.response?.data?.error || err.message));
    } finally {
      setSubmittingRepair(false);
    }
  };

  // Convert defects into weighted heatmap points [lat, lng, intensity]
  const heatmapPoints = defects.map((d) => [
    d.latitude,
    d.longitude,
    d.severity === 'High' ? 1.0 : d.severity === 'Medium' ? 0.6 : 0.3,
  ]);

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h2>Authority Dashboard, Defect Heatmap &amp; Maintenance Records</h2>

      {/* FILTER BAR */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '14px',
          backgroundColor: '#f1f5f9',
          borderRadius: '8px',
          marginBottom: '20px',
          alignItems: 'center',
        }}
      >
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{ padding: '8px', borderRadius: '4px' }}
        >
          <option value="">All Categories</option>
          <option value="Pothole">Pothole</option>
          <option value="Crack">Road Crack</option>
          <option value="Waterlogging">Waterlogging</option>
          <option value="Broken Shoulder">Broken Road Edge</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          style={{ padding: '8px', borderRadius: '4px' }}
        >
          <option value="">All Severities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '8px', borderRadius: '4px' }}
        >
          <option value="">All Statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
        </select>

        <input
          type="text"
          placeholder="Filter by Zone (e.g., Meerut-North)"
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          style={{ padding: '8px', borderRadius: '4px', minWidth: '210px' }}
        />

        <button
          onClick={() => {
            setCategoryFilter('');
            setSeverityFilter('');
            setStatusFilter('');
            setZoneFilter('');
          }}
          style={{ padding: '8px 12px', cursor: 'pointer' }}
        >
          Reset Filters
        </button>

        <label style={{ marginLeft: 'auto', fontWeight: 'bold', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showHeatmap}
            onChange={(e) => setShowHeatmap(e.target.checked)}
            style={{ marginRight: '6px' }}
          />
          Show Density Heatmap
        </label>
      </div>

      {/* INTERACTIVE HEATMAP & DEFECT PINS */}
      <div style={{ height: '380px', width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #ccc' }}>
        <MapContainer center={[28.9845, 77.7064]} zoom={13} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <HeatmapLayer points={heatmapPoints} showHeatmap={showHeatmap} />

          {defects.map((d) => (
            <Marker key={d.id} position={[d.latitude, d.longitude]}>
              <Popup>
                <strong>{d.title}</strong>
                <br />
                {d.category} | Severity: <strong>{d.severity}</strong>
                <br />
                Status: {d.status} | Zone: {d.zone}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* DEFECT ACTION TABLE */}
      <h3 style={{ marginTop: '28px' }}>Filtered Road Defects ({defects.length})</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: '#e2e8f0' }}>
              <th style={{ padding: '10px' }}>Title</th>
              <th style={{ padding: '10px' }}>Category</th>
              <th style={{ padding: '10px' }}>Severity</th>
              <th style={{ padding: '10px' }}>Zone</th>
              <th style={{ padding: '10px' }}>SLA Deadline</th>
              <th style={{ padding: '10px' }}>Status</th>
              <th style={{ padding: '10px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {defects.map((d) => {
              const isOverdue = d.status !== 'Resolved' && new Date(d.deadline_at) < new Date();
              return (
                <tr key={d.id} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '10px' }}>{d.title}</td>
                  <td style={{ padding: '10px' }}>{d.category}</td>
                  <td style={{ padding: '10px', fontWeight: 'bold', color: d.severity === 'High' ? '#dc2626' : '#333' }}>
                    {d.severity}
                  </td>
                  <td style={{ padding: '10px' }}>{d.zone}</td>
                  <td style={{ padding: '10px', color: isOverdue ? '#dc2626' : '#333' }}>
                    {new Date(d.deadline_at).toLocaleString()} {isOverdue && '(OVERDUE)'}
                  </td>
                  <td style={{ padding: '10px' }}>
                    <select
                      value={d.status}
                      onChange={(e) => handleStatusChange(d.id, e.target.value)}
                      style={{ padding: '4px' }}
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </td>
                                    <td style={{ padding: '10px' }}>
                    {d.status !== 'Resolved' ? (
                      <button
                        onClick={() => setSelectedDefect(d)}
                        style={{
                          padding: '6px 10px',
                          backgroundColor: '#16a34a',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                        }}
                      >
                        Log Repair
                      </button>
                    ) : (
                      <span style={{ color: '#16a34a', fontWeight: 'bold' }}>Completed</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* LOG REPAIR FORM (Appears when "Log Repair" is clicked) */}
      {selectedDefect && (
        <div
          style={{
            marginTop: '24px',
            padding: '20px',
            border: '2px solid #16a34a',
            borderRadius: '8px',
            backgroundColor: '#f0fdf4',
          }}
        >
          <h4>Log Maintenance Repair for: {selectedDefect.title}</h4>
          <form
            onSubmit={handleLogRepair}
            style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '500px' }}
          >
            <input
              type="text"
              required
              placeholder="Contractor / Agency Name (e.g., PWD Unit 4)"
              value={contractorName}
              onChange={(e) => setContractorName(e.target.value)}
              style={{ padding: '8px' }}
            />
            <textarea
              rows="2"
              placeholder="Materials used & repair notes..."
              value={repairNotes}
              onChange={(e) => setRepairNotes(e.target.value)}
              style={{ padding: '8px' }}
            />
            <label>
              Upload After-Repair Photo (Optional):
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setAfterImage(e.target.files[0])}
                style={{ display: 'block', marginTop: '4px' }}
              />
            </label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="submit"
                disabled={submittingRepair}
                style={{
                  padding: '10px 16px',
                  backgroundColor: '#16a34a',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                {submittingRepair ? 'Saving...' : 'Confirm Repair & Mark Resolved'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDefect(null)}
                style={{ padding: '10px 16px', cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MAINTENANCE HISTORY ARCHIVE */}
      <hr style={{ margin: '32px 0' }} />
      <h3>Road Maintenance &amp; Repair History ({maintenanceLogs.length})</h3>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: '16px',
        }}
      >
        {maintenanceLogs.map((log) => (
          <div
            key={log.id}
            style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '14px' }}
          >
            <p style={{ fontWeight: 'bold', margin: '0 0 6px 0' }}>
              {log.defects?.title || 'Repaired Defect'}
            </p>
            <p style={{ fontSize: '13px', margin: '4px 0' }}>
              Contractor: <strong>{log.contractor_name}</strong>
            </p>
            <p style={{ fontSize: '13px', margin: '4px 0', color: '#555' }}>
              Repaired On: {new Date(log.repaired_at).toLocaleString()}
            </p>
            {log.repair_notes && (
              <p style={{ fontSize: '13px', margin: '6px 0' }}>Notes: {log.repair_notes}</p>
            )}
            {log.after_image_url && (
              <img
                src={log.after_image_url}
                alt="After repair"
                style={{
                  width: '100%',
                  height: '130px',
                  objectFit: 'cover',
                  borderRadius: '6px',
                  marginTop: '8px',
                }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

