const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const supabase = require('./config/supabase');

const defectRoutes = require('./routes/defects');
const maintenanceRoutes = require('./routes/maintenance');
const trackingRoutes = require('./routes/tracking');

const app = express();

// Middleware (MUST come before routes!)
app.use(cors());
app.use(express.json());

// 1. Basic health-check route
// app.get('/', (req, res) => {
//   res.json({ message: 'Road Defect Detection API is running!' });
// });

// 2. Database connection test route
app.get('/api/test-db', async (req, res) => {
  const { data, error } = await supabase.from('defects').select('*').limit(1);

  if (error) {
    return res.status(500).json({ connected: false, error: error.message });
  }

  res.json({
    connected: true,
    message: 'Successfully connected to Supabase!',
    sampleData: data,
  });
});

// 3. Feature Routes
app.use('/api/defects', defectRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/tracking', trackingRoutes);
const { startSlaJob, checkOverdueDefects } = require('./jobs/slaEscalation');

// Start hourly automated escalation timer
startSlaJob();

// Optional manual trigger route so you can test SLA escalation anytime in Postman without waiting 1 hour
app.post('/api/test-sla', async (req, res) => {
  await checkOverdueDefects();
  res.json({ message: 'SLA check executed! Check your VS Code terminal / email.' });
});
// Serve built React frontend in production
app.use(express.static(path.join(__dirname, '../frontend/dist')));

app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
