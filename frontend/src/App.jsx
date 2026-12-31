import { useState } from 'react';
import GrievancePortal from './pages/GrievancePortal';
import AdminDashboard from './pages/AdminDashboard';
import LiveNavigation from './pages/LiveNavigation';

export default function App() {
  const [activeTab, setActiveTab] = useState('grievance');

  return (
    <div>
      {/* Top Navigation Bar */}
      <nav
        style={{
          display: 'flex',
          gap: '12px',
          padding: '12px 24px',
          backgroundColor: '#1e293b',
          color: 'white',
          alignItems: 'center',
        }}
      >
        <strong style={{ marginRight: 'auto', fontSize: '18px' }}>RoadWatch System</strong>

        <button
          onClick={() => setActiveTab('grievance')}
          style={{
            padding: '8px 14px',
            borderRadius: '6px',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 'bold',
            backgroundColor: activeTab === 'grievance' ? '#3b82f6' : '#334155',
            color: 'white',
          }}
        >
          1. Citizen Grievance Portal
        </button>

        <button
          onClick={() => setActiveTab('admin')}
          style={{
            padding: '8px 14px',
            borderRadius: '6px',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 'bold',
            backgroundColor: activeTab === 'admin' ? '#3b82f6' : '#334155',
            color: 'white',
          }}
        >
          2. Admin Dashboard &amp; Heatmap
        </button>

        <button
          onClick={() => setActiveTab('navigation')}
          style={{
            padding: '8px 14px',
            borderRadius: '6px',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 'bold',
            backgroundColor: activeTab === 'navigation' ? '#3b82f6' : '#334155',
            color: 'white',
          }}
        >
          3. Live GPS Navigation
        </button>
      </nav>

      {/* Active Page View */}
      {activeTab === 'grievance' && <GrievancePortal />}
      {activeTab === 'admin' && <AdminDashboard />}
      {activeTab === 'navigation' && <LiveNavigation />}
    </div>
  );
}
