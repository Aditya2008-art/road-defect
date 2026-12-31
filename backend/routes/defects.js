const express = require('express');
const multer = require('multer');
const supabase = require('../config/supabase');

const router = express.Router();

// Store uploaded file temporarily in RAM before sending to Supabase Storage
const upload = multer({ storage: multer.memoryStorage() });

// 1. CREATE a new defect / citizen grievance (with optional photo upload)
router.post('/', upload.single('image'), async (req, res) => {
  try {
    const { title, description, category, severity, zone, latitude, longitude, rating } = req.body;

    if (!title || !category || !latitude || !longitude) {
      return res.status(400).json({ error: 'title, category, latitude, and longitude are required.' });
    }

    let imageUrl = null;

    // Upload image to Supabase 'road-images' bucket if a file was attached
    if (req.file) {
      const fileName = `${Date.now()}-${req.file.originalname.replace(/\s+/g, '_')}`;
      const { error: uploadError } = await supabase.storage
        .from('road-images')
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
        });

      if (uploadError) {
        return res.status(500).json({ error: `Image upload failed: ${uploadError.message}` });
      }

      const { data: publicUrlData } = supabase.storage
        .from('road-images')
        .getPublicUrl(fileName);

      imageUrl = publicUrlData.publicUrl;
    }

    // Set automatic SLA deadline based on severity (High = 24h, Medium = 72h, Low = 120h)
    const hoursToResolve = severity === 'High' ? 24 : severity === 'Low' ? 120 : 72;
    const deadlineAt = new Date(Date.now() + hoursToResolve * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('defects')
      .insert([
        {
          title,
          description: description || '',
          category,
          severity: severity || 'Medium',
          zone: zone || 'General',
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          image_url: imageUrl,
          rating: rating ? parseInt(rating, 10) : 3,
          deadline_at: deadlineAt,
        },
      ])
      .select();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.status(201).json({ message: 'Defect reported successfully!', defect: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. GET all defects (with optional category, zone, severity, and status filters)
router.get('/', async (req, res) => {
  try {
    const { category, zone, severity, status } = req.query;

    let query = supabase
      .from('defects')
      .select('*')
      .order('created_at', { ascending: false });

    if (category) query = query.eq('category', category);
    if (zone) query = query.eq('zone', zone);
    if (severity) query = query.eq('severity', severity);
    if (status) query = query.eq('status', status);

    const { data, error } = await query;

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.json({ count: data.length, defects: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. UPDATE defect status (Open -> In Progress -> Resolved)
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const { data, error } = await supabase
      .from('defects')
      .update({ status })
      .eq('id', id)
      .select();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.json({ message: 'Status updated!', defect: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
