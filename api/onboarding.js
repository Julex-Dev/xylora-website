const RESEND_API_URL = 'https://api.resend.com/emails';
const TO_ADDRESS = 'hello@xyloradigital.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELDS = [
  ['name', 'Name', 120],
  ['business', 'Business name', 160],
  ['email', 'Email', 200],
  ['phone', 'Mobile', 40],
  ['trade', 'What they do', 120],
  ['suburb', 'Suburb', 120],
  ['site', 'Website or Facebook', 300],
  ['areas', 'Areas serviced', 1500],
  ['hours', 'Opening hours', 500],
  ['prices', 'Prices', 4000],
  ['calltime', 'Best time for kickoff call', 60],
  ['notes', 'Anything else', 3000],
  ['session_id', 'Stripe checkout session', 200]
];
const REQUIRED = ['name', 'business', 'email', 'phone', 'trade', 'suburb'];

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
    console.error('onboarding.js: missing RESEND_API_KEY or RESEND_FROM_EMAIL');
    return res.status(500).json({ error: 'We could not send your details.' });
  }

  const lines = FIELDS.map(([key, label]) => `${label}: ${d[key] || '(left blank)'}`);
  lines.push('', 'Next: contact them within 1 business day to book the 15-minute kickoff call.');

  try {
    const r = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: [TO_ADDRESS],
        reply_to: d.email,
        subject: `Agent-Ready onboarding: ${d.business}`,
        text: lines.join('\n'),
        html: `<p>${lines.map(escapeHtml).join('<br>')}</p>`
      })
    });
    if (!r.ok) {
      console.error('onboarding.js: Resend error', r.status, await r.text().catch(() => ''));
      return res.status(502).json({ error: 'We could not send your details.' });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('onboarding.js: request failed', err);
    return res.status(500).json({ error: 'We could not send your details.' });
  }
};
