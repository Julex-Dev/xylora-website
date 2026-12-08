const RESEND_API_URL = 'https://api.resend.com/emails';
const TO_ADDRESS = 'hello@xyloradigital.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELDS = [
  ['service', 'What they need', 120],
  ['details', 'Details', 3000],
  ['budget', 'Rough budget', 60],
  ['timing', 'When', 60],
  ['name', 'Name', 120],
  ['business', 'Business name', 160],
  ['email', 'Email', 200],
  ['phone', 'Phone', 40]
];
const REQUIRED = ['service', 'details', 'name', 'business', 'email'];

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const body = req.body || {};

  // Honeypot: real visitors never see or fill this field.
  if (String(body.company_url || '').trim()) return res.status(200).json({ ok: true });

  const d = {};
  for (const [key, , max] of FIELDS) d[key] = String(body[key] || '').trim().slice(0, max);

  if (REQUIRED.some((k) => !d[k])) {
    return res.status(400).json({ error: 'Please fill in the fields marked *.' });
  }
  if (!EMAIL_RE.test(d.email)) {
    return res.status(400).json({ error: 'Please check your email address.' });
  }
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    console.error('quote.js: missing RESEND_API_KEY or RESEND_FROM_EMAIL');
    return res.status(500).json({ error: 'We could not send your request.' });
  }

  const lines = FIELDS.map(([key, label]) => `${label}: ${d[key] || '(left blank)'}`);
  lines.push('', 'Next: reply within 1 business day with a price or a couple of questions. Just hit reply.');

  try {
    const r = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: [TO_ADDRESS],
        reply_to: d.email,
        subject: `Quote request: ${d.service} for ${d.business}`,
        text: lines.join('\n'),
        html: `<p>${lines.map(escapeHtml).join('<br>')}</p>`
      })
    });
    if (!r.ok) {
      console.error('quote.js: Resend error', r.status, await r.text().catch(() => ''));
      return res.status(502).json({ error: 'We could not send your request.' });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('quote.js: request failed', err);
    return res.status(500).json({ error: 'We could not send your request.' });
  }
};
