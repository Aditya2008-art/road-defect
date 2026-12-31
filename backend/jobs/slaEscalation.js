const cron = require('node-cron');
const nodemailer = require('nodemailer');
const supabase = require('../config/supabase');
require('dotenv').config();

// Configure Gmail transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function checkOverdueDefects() {
  try {
    const now = new Date().toISOString();

    // Find defects that are NOT resolved, past their deadline, and not yet escalated
    const { data: overdueDefects, error } = await supabase
      .from('defects')
      .select('*')
      .neq('status', 'Resolved')
      .eq('escalated', false)
      .lt('deadline_at', now);

    if (error) {
      console.error('[SLA Job] DB query error:', error.message);
      return;
    }

    if (!overdueDefects || overdueDefects.length === 0) {
      console.log('[SLA Job] Checked overdue defects: 0 pending escalations.');
      return;
    }

    for (const defect of overdueDefects) {
      const subject = `URGENT SLA BREACH: Unresolved ${defect.category} (${defect.severity}) in ${defect.zone}`;
      const text = `
Higher Authority Escalation Notice,

The following road defect was not resolved within its allotted SLA deadline:
- Title: ${defect.title}
- Category: ${defect.category} | Severity: ${defect.severity}
- Zone: ${defect.zone}
- Location: ${defect.latitude}, ${defect.longitude}
- Deadline Was: ${new Date(defect.deadline_at).toLocaleString()}
- Photo Evidence: ${defect.image_url || 'No image attached'}

Please assign immediate maintenance action.
      `;

      // Safe check if Gmail App Password hasn't been configured yet
      if (!process.env.EMAIL_PASS || process.env.EMAIL_PASS === 'pending') {
        console.log(`[SLA Job - Dry Run] Would email ${process.env.AUTHORITY_EMAIL} about defect ID: ${defect.id}`);
      } else {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: process.env.AUTHORITY_EMAIL,
          subject,
          text,
        });
        console.log(`[SLA Job] Escalation email sent for defect ID: ${defect.id}`);
      }

      // Mark as escalated so we don't spam the authority every hour
      await supabase
        .from('defects')
        .update({ escalated: true })
        .eq('id', defect.id);
    }
  } catch (err) {
    console.error('[SLA Job] Error:', err.message);
  }
}

// Schedule to run at minute 0 of every hour ('0 * * * *')
function startSlaJob() {
  cron.schedule('0 * * * *', () => {
    console.log('[SLA Job] Running hourly SLA deadline check...');
    checkOverdueDefects();
  });
  console.log('SLA Escalation Cron Job scheduled (runs hourly).');
}

module.exports = { startSlaJob, checkOverdueDefects };
