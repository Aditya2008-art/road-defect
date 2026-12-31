const express = require('express');
const multer = require('multer');
const supabase = require('../config/supabase');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// 1. LOG a road repair (with optional 'after-repair' photo) & mark defect Resolved
router.post('/', upload.single('after_image'), async (req, res) => {
  try {
    const { defect_id, contractor_name, repair_notes } = req.body;

    if (!defect_id || !contractor_name) {
      return res.status(400).json({ error: 'defect_id and contractor_name are required.' });
    }

    let afterImageUrl = null;

    if (req.file) {
      const fileName = `repaired-${Date.now()}-${req.file.originalname.replace(/\s+/g, '_')}`;
      const { error: uploadError } = await supabase.storage
        .from('road-images')
        .upload(fileName, req.file.buffer, { contentType: req.file.mimetype });

      if (uploadError) {
        return res.status(500).json({ error: `Image upload failed: ${uploadError.message}` });
      }

      const { data: urlData } = supabase.storage
        .from('road-images')
        .getPublicUrl(fileName);

      afterImageUrl = urlData.publicUrl;
    }

    // Save repair log
    const { data: logData, error: logError } = await supabase
      .from('maintenance_logs')
      .insert([
        {
          defect_id,
          contractor_name,
          repair_notes: repair_notes || '',
          after_image_url: afterImageUrl,
        },
      ])
      .select();

    if (logError) {
      return res.status(500).json({ error: logError.message });
    }

    // Automatically mark the linked defect as Resolved
    await supabase
      .from('defects')
      .update({ status: 'Resolved' })
      .eq('id', defect_id);

    res.status(201).json({
      message: 'Maintenance logged and defect marked Resolved!',
      log: logData[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. GET all maintenance history logs (joined with defect details)
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('maintenance_logs')
      .select('*, defects(title, category, zone, severity, image_url)')
      .order('repaired_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.json({ count: data.length, logs: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
