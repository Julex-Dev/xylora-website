// Emails a free AI Check report to the person who ran it, as a PDF,
// and sends Julian a lead notification. The report data is signed by the
// checker (xylora-ai-check) with REPORT_SECRET, so only genuine check
// results can be emailed out from our address.
const crypto = require('crypto');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const RESEND_API_URL = 'https://api.resend.com/emails';
const LEAD_TO = 'hello@xyloradigital.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ORIGINS = ['https://xyloradigital.com', 'https://www.xyloradigital.com', 'https://xylora-ai-check.vercel.app'];
const BUY_URL = 'https://buy.stripe.com/aFa5kw2njf2W3VsfoFasg02';
const BOOK_URL = 'https://xyloradigital.com/book';
const hits = new Map();

const C = {
  ink: rgb(0.051, 0.059, 0.055),
  mute: rgb(0.29, 0.333, 0.314),
  green: rgb(0, 0.702, 0.494),
  greenDark: rgb(0, 0.478, 0.337),
  amber: rgb(0.91, 0.627, 0.125),
  red: rgb(0.702, 0.149, 0.118),
  line: rgb(0.867, 0.898, 0.878),
  white: rgb(1, 1, 1),
  pale: rgb(0.957, 0.969, 0.961)
};
const LEVEL = { good: ['Good', C.green], weak: ['Weak', C.amber], missing: ['Missing', C.red], unknown: ['Not checked', C.line], partial: ['Partly checked', C.amber] };

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Standard PDF fonts only cover WinAnsi characters.
function ansi(s) {
  return String(s == null ? '' : s)
    .replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-').replace(/…/g, '...').replace(/ /g, ' ')
    .replace(/[^\x20-\x7E·éèà]/g, '');
}

function shortSummary(d) {
  const top = d.competitors && d.competitors[0] ? d.competitors[0].name : '';
  let s = `In short: when we asked ChatGPT, Gemini and Claude ${d.asked} questions a customer would ask, ${d.business} was named in ${d.named} of ${d.asked} answers.`;
  if (top) s += ` ${top} was named most often instead.`;
  if (d.fixes && d.fixes[0]) s += ` The first thing to fix: ${d.fixes[0].replace(/\.$/, '')}.`;
  return s;
}

async function buildPdf(d) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Free AI Check: ${ansi(d.business)}`);
  pdf.setAuthor('Xylora Digital');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 48;
  let page = pdf.addPage([W, H]);
  let y = H;

  function wrap(text, f, size, width) {
    const words = ansi(text).split(/\s+/).filter(Boolean);
    const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (f.widthOfTextAtSize(t, size) > width && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function ensure(h) { if (y - h < 60) { page = pdf.addPage([W, H]); y = H - M; } }
  function para(text, opt = {}) {
    const f = opt.bold ? bold : font, size = opt.size || 10.5, lh = size * 1.4, x = opt.x || M, width = opt.width || (W - M - x);
    for (const line of wrap(text, f, size, width)) {
      ensure(lh);
      page.drawText(line, { x, y: y - size, size, font: f, color: opt.color || C.ink });
      y -= lh;
    }
  }
  function heading(text) { y -= 14; ensure(30); page.drawText(ansi(text), { x: M, y: y - 15, size: 15, font: bold, color: C.ink }); y -= 24; }

  // Header band
  page.drawRectangle({ x: 0, y: H - 86, width: W, height: 86, color: C.ink });
  page.drawText('XYLORA DIGITAL  ·  FREE AI CHECK', { x: M, y: H - 34, size: 9, font: bold, color: C.green });
  page.drawText(ansi(`${d.business} · ${d.suburb}`).slice(0, 70), { x: M, y: H - 60, size: 20, font: bold, color: C.white });
  page.drawText(ansi(`Checked ${new Date(d.generatedAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' })} · ${d.trade}`), { x: M, y: H - 77, size: 9, font, color: rgb(0.85, 0.87, 0.86) });
  y = H - 86 - 22;

  // Score
  const scoreText = d.score === null || d.score === undefined ? '-' : String(d.score);
  page.drawText(scoreText, { x: M, y: y - 44, size: 48, font: bold, color: C.greenDark });
  const sw = bold.widthOfTextAtSize(scoreText, 48);
  page.drawText('/100', { x: M + sw + 4, y: y - 44, size: 16, font: bold, color: C.mute });
  page.drawText(ansi(`Named in ${d.named} of ${d.asked} AI answers`), { x: M + sw + 60, y: y - 22, size: 13, font: bold, color: C.ink });
  if (d.partial) page.drawText('Partial score: some parts were not checked.', { x: M + sw + 60, y: y - 38, size: 9.5, font, color: C.mute });
  y -= 62;

  // In short box
  const sumLines = wrap(shortSummary(d), font, 10.5, W - 2 * M - 24);
  const boxH = sumLines.length * 14.7 + 18;
  page.drawRectangle({ x: M, y: y - boxH, width: W - 2 * M, height: boxH, color: C.pale, borderColor: C.line, borderWidth: 1 });
  let yy = y - 9;
  sumLines.forEach((l) => { page.drawText(l, { x: M + 12, y: yy - 10.5, size: 10.5, font, color: C.ink }); yy -= 14.7; });
  y -= boxH;

  heading('The four things AI looks for');
  for (const c of d.checks || []) {
    const [label, col] = LEVEL[c.level] || ['', C.line];
    ensure(40);
    page.drawText(ansi(c.title), { x: M, y: y - 11, size: 11, font: bold, color: C.ink });
    const lw = bold.widthOfTextAtSize(label, 8.5) + 14;
    page.drawRectangle({ x: W - M - lw, y: y - 13, width: lw, height: 15, color: col });
    page.drawText(label, { x: W - M - lw + 7, y: y - 9, size: 8.5, font: bold, color: c.level === 'missing' ? C.white : C.ink });
    y -= 17;
    para(c.note, { size: 9.5, color: C.mute });
    y -= 6;
  }

  if (d.fixes && d.fixes.length) {
    heading('What to fix first');
    d.fixes.forEach((f, i) => { para(`${i + 1}. ${f}`, { size: 10 }); y -= 3; });
  }

  if (d.competitors && d.competitors.length) {
    heading('Businesses named instead');
    d.competitors.forEach((c) => para(`${c.name} (in ${c.count} answers)`, { size: 10 }));
  }

  heading('Want us to fix it?');
  para('Agent-Ready fixes what AI can\'t find, quote or book: your business profiles, your prices and business details on your website, and a quote and booking path. Delivered within 5 business days.', { size: 10 });
  y -= 4;
  para(`Start now: ${BUY_URL}`, { size: 10, bold: true, color: C.greenDark });
  para(`Or book a free 15-minute call: ${BOOK_URL}`, { size: 10, bold: true, color: C.greenDark });

  y -= 10;
  para('Answers from AI companies\' developer tools can differ from what customers see in the apps, and they change from one ask to the next. Treat this as a sample, not a ranking. No guarantee of customer results.', { size: 8.5, color: C.mute });

  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`Xylora Digital · ABN 42 170 939 238 · Springwood NSW · hello@xyloradigital.com · 0490 393 579   ${i + 1}/${pages.length}`, { x: M, y: 28, size: 7.5, font, color: C.mute }));
  return Buffer.from(await pdf.save());
}

function sign(data) {
  return crypto.createHmac('sha256', process.env.REPORT_SECRET).update(JSON.stringify(data)).digest('hex');
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin) || /^https:\/\/xylora-ai-check-[a-z0-9-]+\.vercel\.app$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }

  const body = req.body || {};
  if (String(body.company_url || '').trim()) return res.status(200).json({ ok: true }); // honeypot

  const email = String(body.email || '').trim().slice(0, 200);
  const d = body.report && body.report.data;
  const sig = body.report && body.report.sig;
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please check your email address.' });
  if (!process.env.REPORT_SECRET || !process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    console.error('report.js: missing REPORT_SECRET, RESEND_API_KEY or RESEND_FROM_EMAIL');
    return res.status(500).json({ error: 'We couldn\'t send the report.' });
  }
  if (!d || typeof sig !== 'string' || sig.length !== 64) return res.status(400).json({ error: 'Please run the check again, then try once more.' });
  const want = sign(d);
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return res.status(400).json({ error: 'Please run the check again, then try once more.' });
  if (d.mock) return res.status(400).json({ error: 'Demo reports can\'t be emailed. Run a real check first.' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const mine = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (mine.length >= 5) return res.status(429).json({ error: 'Please try again later.' });
  mine.push(now); hits.set(ip, mine);

  let pdf;
  try { pdf = await buildPdf(d); } catch (e) { console.error('report.js: pdf failed', e); return res.status(500).json({ error: 'We couldn\'t make the PDF.' }); }

  const summary = shortSummary(d);
  const filename = `AI-Check-${ansi(d.business).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'report'}.pdf`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0D0F0E;max-width:560px">
<p>Hi,</p>
<p>Here's the free AI Check for <b>${escapeHtml(d.business)}</b>. Your full report is attached as a PDF.</p>
<p style="background:#F4F7F5;border:1px solid #DDE5E0;border-radius:10px;padding:12px 14px">${escapeHtml(summary)}</p>
<p>Want us to fix it? Agent-Ready fixes what AI can't find, quote or book. Founding offer for the first 10 businesses: $99 setup, then $79 a month starting 14 days later.</p>
<p><a href="${BUY_URL}" style="display:inline-block;background:#00B37E;color:#0D0F0E;font-weight:bold;text-decoration:none;padding:12px 18px;border-radius:8px">Fix this for me</a> &nbsp; <a href="${BOOK_URL}" style="color:#007A56;font-weight:bold">Book a free 15-minute call</a></p>
<p>Any questions, just reply to this email.</p>
<p>Julian<br>Xylora Digital</p>
<p style="font-size:12px;color:#4A5550">Xylora Digital · ABN 42 170 939 238 · Springwood NSW · 0490 393 579<br>You got this email because you asked for your report at xyloradigital.com/ai-check. We won't email you again unless you reply.</p>
</div>`;
  const text = `Hi,\n\nHere's the free AI Check for ${d.business}. Your full report is attached as a PDF.\n\n${summary}\n\nWant us to fix it? Agent-Ready fixes what AI can't find, quote or book. Founding offer for the first 10 businesses: $99 setup, then $79 a month starting 14 days later.\n\nFix this for me: ${BUY_URL}\nBook a free 15-minute call: ${BOOK_URL}\n\nAny questions, just reply to this email.\n\nJulian\nXylora Digital\n\nXylora Digital · ABN 42 170 939 238 · Springwood NSW · 0490 393 579\nYou got this email because you asked for your report at xyloradigital.com/ai-check. We won't email you again unless you reply.`;

  async function resend(payload) {
    const r = await fetch(RESEND_API_URL, { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) throw new Error(`Resend ${r.status} ${await r.text().catch(() => '')}`);
  }

  try {
    await resend({
      from: process.env.RESEND_FROM_EMAIL,
      to: [email],
      reply_to: LEAD_TO,
      subject: `Your free AI Check: ${d.business}`,
      html, text,
      attachments: [{ filename, content: pdf.toString('base64') }]
    });
  } catch (e) {
    console.error('report.js: customer email failed', e);
    return res.status(502).json({ error: 'We couldn\'t send the report. Please try again, or email hello@xyloradigital.com.' });
  }

  try {
    await resend({
      from: process.env.RESEND_FROM_EMAIL,
      to: [LEAD_TO],
      reply_to: email,
      subject: `AI Check lead: ${d.business} (${d.named} of ${d.asked})`,
      text: `New AI Check lead. They asked for their report by email.\n\nEmail: ${email}\nBusiness: ${d.business}\nWhat they do: ${d.trade}\nSuburb: ${d.suburb}\nScore: ${d.score === null ? 'n/a' : d.score}/100\nNamed: ${d.named} of ${d.asked}\nNamed instead: ${(d.competitors || []).map((c) => c.name).join(', ') || 'none'}\n\n${summary}\n\nThe same PDF they received is attached. Reply to this email to write to them.`,
      attachments: [{ filename, content: pdf.toString('base64') }]
    });
  } catch (e) {
    console.error('report.js: lead email failed', e);
  }

  return res.status(200).json({ ok: true });
};

module.exports._t = { buildPdf, shortSummary, sign };
