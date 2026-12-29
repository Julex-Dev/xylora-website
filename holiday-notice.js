/*
 * Holiday closure notice — Christmas / New Year 2026–27.
 *
 * Loaded on every page by site-notice.js (plus a direct tag on the few
 * standalone pages that don't load site-notice.js: /quote, /prices,
 * /agent-ready/start). Independent of the top banner in site-notice.js,
 * which it never touches.
 *
 * What it does, all switched off automatically at CLOSURE_END:
 *   1. A dismissible pop-up, shown once per visitor (remembered in
 *      localStorage; if storage is unavailable it shows once per page load).
 *   2. A short note above the contact / quote / Agent-Ready forms and under
 *      the main "Book a call" buttons.
 *   3. From REPLY_SWAP_FROM, "within 1 business day" promises on the page
 *      are reworded to "once we reopen on Monday 4 January".
 *
 * Preview any time with ?holiday=preview in the URL. Preview ignores the
 * dates and the "already dismissed" flag, and opens the pop-up on load
 * (every load, on every page). Everyone else sees it after their first
 * scroll, tap or keypress, once per visitor.
 *
 * To retire early: set ENABLED to false. After 4 January this file can be
 * deleted along with its loader in site-notice.js and the three direct tags.
 */
(function () {
  'use strict';

  if (window.__xyHolidayNotice) return;
  window.__xyHolidayNotice = true;

  var ENABLED = true;

  // All times are Sydney (AEDT, UTC+11), written as UTC.
  var CLOSURE_END = Date.UTC(2027, 0, 3, 13, 0, 0);      // Mon 4 Jan 2027, 00:00 Sydney
  var REPLY_SWAP_FROM = Date.UTC(2026, 11, 17, 13, 0, 0); // Fri 18 Dec 2026, 00:00 Sydney

  var STORAGE_KEY = 'xy-holiday-2026-dismissed';
  var EMAIL = 'hello@xyloradigital.com';

  var preview = /[?&]holiday=preview\b/.test(location.search);
  var now = Date.now();
  if (!ENABLED || (!preview && now >= CLOSURE_END)) {
    var staleSlot = document.getElementById('holiday-form-note');
    if (staleSlot) staleSlot.remove();
    var staleBook = document.getElementById('holiday-book-note');
    if (staleBook) staleBook.remove();
    return;
  }
  var swapReplyTimes = preview || now >= REPLY_SWAP_FROM;

  var CSS =
    /* Full-width line so the note sits under the button. The box follows the
       parent's text-align: centred sections centre it, left-aligned ones don't. */
    '.xhn-note-slot{display:block;width:100%;max-width:100%;align-self:stretch}' +
    '.xhn-note{display:inline-flex;box-sizing:border-box;width:100%;max-width:560px;vertical-align:top;' +
      'gap:10px;align-items:flex-start;margin:14px 0;padding:10px 14px;' +
      'border-left:3px solid #E8A020;background:rgba(232,160,32,.12);border-radius:6px;' +
      'font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif;font-size:14px;line-height:1.5;' +
      'color:inherit;text-align:left}' +
    '.xhn-note b{font-weight:700}' +
    '.xhn-note-ico{flex-shrink:0;line-height:1.5}' +
    '.xhn-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;' +
      'padding:20px;background:rgba(13,15,14,.62);opacity:0;transition:opacity .2s ease}' +
    '.xhn-ov.xhn-in{opacity:1}' +
    '.xhn-box{position:relative;width:100%;max-width:440px;max-height:calc(100vh - 40px);overflow:auto;' +
      'background:#fff;color:#0D0F0E;border-radius:14px;border-top:4px solid #00B37E;' +
      'box-shadow:0 24px 60px rgba(0,0,0,.35);padding:28px 26px 24px;' +
      'font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;line-height:1.6;' +
      'transform:translateY(10px);transition:transform .2s ease}' +
    '.xhn-in .xhn-box{transform:none}' +
    '.xhn-eyebrow{display:inline-block;margin:0 0 10px;padding:3px 10px;border-radius:999px;background:#FDF3E1;' +
      'color:#8a5a06;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}' +
    '.xhn-title{margin:0 0 12px;font-family:"Bricolage Grotesque","DM Sans",system-ui,sans-serif;font-size:24px;' +
      'line-height:1.2;font-weight:700;color:#0D0F0E}' +
    '.xhn-box p{margin:0 0 12px}' +
    '.xhn-dates{margin:0 0 14px;padding:12px 14px;border-radius:10px;background:#F4F6F5}' +
    '.xhn-dates div{display:flex;justify-content:space-between;gap:12px}' +
    '.xhn-dates span{color:#5d625f}' +
    '.xhn-box a{color:#00805a;font-weight:600;text-decoration:underline;text-underline-offset:2px;overflow-wrap:anywhere}' +
    '.xhn-small{font-size:14px;color:#3f4441}' +
    '.xhn-ok{display:block;width:100%;margin-top:18px;padding:12px 18px;border:0;border-radius:10px;cursor:pointer;' +
      'background:#007a56;color:#fff;font:700 15px "DM Sans",system-ui,sans-serif;transition:background .15s ease}' +
    '.xhn-ok:hover{background:#006b4f}' +
    '.xhn-x{position:absolute;top:10px;right:10px;width:36px;height:36px;display:flex;align-items:center;' +
      'justify-content:center;border:0;border-radius:8px;background:none;color:#6b706d;font-size:24px;' +
      'line-height:1;cursor:pointer}' +
    '.xhn-x:hover{background:#F1F3F2;color:#0D0F0E}' +
    '.xhn-ok:focus-visible,.xhn-x:focus-visible,.xhn-box a:focus-visible{outline:2px solid #E8A020;outline-offset:2px}' +
    '@media(max-width:480px){.xhn-box{padding:24px 18px 18px}.xhn-title{font-size:21px}.xhn-dates div{flex-direction:column;gap:0}}' +
    '@media(prefers-reduced-motion:reduce){.xhn-ov,.xhn-box{transition:none}}' +
    '@media print{.xhn-ov,.xhn-note{display:none}}';

  function injectStyle() {
    if (document.getElementById('xhn-style')) return;
    var s = document.createElement('style');
    s.id = 'xhn-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------- 1. Pop-up ---------- */

  function alreadyDismissed() {
    try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
  }
  function rememberDismissed() {
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* storage blocked: fine */ }
  }

  function showPopup() {
    if (!preview && alreadyDismissed()) return;
    if (document.getElementById('xhnPopup')) return;

    var lastFocus = document.activeElement;
    var ov = document.createElement('div');
    ov.className = 'xhn-ov';
    ov.id = 'xhnPopup';
    ov.innerHTML =
      '<div class="xhn-box" role="dialog" aria-modal="true" aria-labelledby="xhnTitle" aria-describedby="xhnBody">' +
        '<button type="button" class="xhn-x" aria-label="Close">&times;</button>' +
        '<span class="xhn-eyebrow">Holiday hours</span>' +
        '<h2 class="xhn-title" id="xhnTitle">We’re taking a summer break</h2>' +
        '<div id="xhnBody">' +
          '<div class="xhn-dates">' +
            '<div><span>Closed from</span><b>Monday 21 December</b></div>' +
            '<div><span>Back from</span><b>Monday 4 January</b></div>' +
          '</div>' +
          '<p>We’re back to normal hours on 4 January. You can still send an enquiry, book a call or email ' +
            '<a href="mailto:' + EMAIL + '">' + EMAIL + '</a> while we’re away. ' +
            'We’ll check messages now and then, and reply to everything once we’re back.</p>' +
          '<p class="xhn-small"><b>Existing clients:</b> need something during the break? Call Julian directly on ' +
            '<a href="tel:0490393579">0490 393 579</a>. That’s the quickest way to reach us.</p>' +
        '</div>' +
        '<button type="button" class="xhn-ok">Got it</button>' +
      '</div>';

    function close() {
      rememberDismissed();
      document.removeEventListener('keydown', onKey, true);
      ov.classList.remove('xhn-in');
      setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 200);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    }

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      // Keep keyboard focus inside the dialog.
      var f = ov.querySelectorAll('button, a[href]');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelector('.xhn-x').addEventListener('click', close);
    ov.querySelector('.xhn-ok').addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);

    document.body.appendChild(ov);
    requestAnimationFrame(function () {
      ov.classList.add('xhn-in');
      ov.querySelector('.xhn-ok').focus({ preventScroll: true });
    });
  }

  /* ---------- 2. Inline notes at contact & booking points ---------- */

  function makeNote(html) {
    var slot = document.createElement('div');
    slot.className = 'xhn-note-slot';
    var d = document.createElement('div');
    d.className = 'xhn-note';
    d.setAttribute('role', 'note');
    d.innerHTML = '<span class="xhn-note-ico" aria-hidden="true">🎄</span><span>' + html + '</span>';
    slot.appendChild(d);
    return slot;
  }

  function isNote(el) {
    return !!(el && el.classList && (el.classList.contains('xhn-note-slot') || el.classList.contains('xhn-note')));
  }

  var FORM_NOTE =
    '<b>Closed 21 December – 3 January.</b> You can still send this, and we’ll reply once we reopen on Monday 4 January.';
  var BOOK_NOTE =
    '<b>Closed 21 December – 3 January.</b> Calls resume Monday 4 January.';

  function addFormNotes() {
    // Contact page (pages/contact.html and site.html), /quote and /agent-ready/start.
    var forms = document.querySelectorAll('#contactForm, form#f.form');
    for (var i = 0; i < forms.length; i++) {
      var form = forms[i];
      var slot = document.getElementById('holiday-form-note');
      if (slot && slot.parentNode === form.parentNode) {
        if (!slot.querySelector('.xhn-note')) {
          slot.removeAttribute('aria-hidden');
          slot.appendChild(makeNote(FORM_NOTE).firstChild);
        }
        continue;
      }
      if (isNote(form.previousElementSibling)) continue;
      form.parentNode.insertBefore(makeNote(FORM_NOTE), form);
    }
  }

  function isOnlyButtons(el) {
    for (var i = 0; i < el.children.length; i++) {
      var t = el.children[i].tagName;
      if (t !== 'A' && t !== 'BUTTON') return false;
    }
    return true;
  }

  function addBookingNotes() {
    var reserved = document.getElementById('holiday-book-note');
    if (reserved && !reserved.querySelector('.xhn-note')) {
      reserved.removeAttribute('aria-hidden');
      reserved.appendChild(makeNote(BOOK_NOTE).firstChild);
    }
    var links = document.querySelectorAll('a.btn[href="/book"], a.btn[href*="calendar.app.google"]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      // Skip the small nav buttons and footer links; notes go under main CTAs only.
      if (a.classList.contains('btn-s') || a.closest('nav, footer, #mainNav, .mobile-nav, body > header:not(#hero)')) continue;
      if (reserved && a.closest('.hero')) continue;
      var parent = a.parentNode;
      var anchor = isOnlyButtons(parent) ? parent : a;
      var next = anchor.nextElementSibling;
      if (isNote(next)) continue;
      anchor.parentNode.insertBefore(makeNote(BOOK_NOTE), anchor.nextSibling);
    }
  }

  /* ---------- 3. Reword "within 1 business day" during the closure ---------- */

  var REPLY_RE = /within (?:1|one) business day/gi;
  var REPLY_TEXT = 'once we reopen on Monday 4 January';

  function swapReplyText() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(p.nodeName)) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('.xhn-ov')) return NodeFilter.FILTER_REJECT;
        REPLY_RE.lastIndex = 0;
        return REPLY_RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].nodeValue = nodes[i].nodeValue.replace(REPLY_RE, function (m) {
        // "Within 1 business day" as a standalone value (e.g. Response time) keeps its capital.
        return m.charAt(0) === 'W' ? 'Once we reopen on Monday 4 January' : REPLY_TEXT;
      });
    }
  }

  // Show only after a real visit gesture. Lighthouse does not scroll, tap or
  // press a key, so the pop-up is not the Largest Contentful Paint. A scroll
  // event while still at the top is layout, not the visitor moving the page.
  // A page can opt out of the pop-up with <html data-no-holiday-popup> (used by
  // /new-year, where it would cover the scroll animation). The notes still show.
  function armPopup() {
    if (document.documentElement.hasAttribute('data-no-holiday-popup')) return;
    if (!preview && alreadyDismissed()) return;
    var shown = false;

    function detach() {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('wheel', reveal, true);
      window.removeEventListener('pointerdown', reveal, true);
      window.removeEventListener('touchstart', reveal, true);
      window.removeEventListener('keydown', reveal, true);
    }
    function reveal() {
      if (shown) return;
      shown = true;
      detach();
      requestAnimationFrame(showPopup);
    }
    function onScroll() {
      if (window.scrollY > 0) reveal();
    }

    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('wheel', reveal, true);
    window.addEventListener('pointerdown', reveal, true);
    window.addEventListener('touchstart', reveal, true);
    window.addEventListener('keydown', reveal, true);
  }

  function init() {
    injectStyle();
    addFormNotes();
    addBookingNotes();
    if (swapReplyTimes) swapReplyText();
    // Preview opens immediately and ignores the dismissed flag (showPopup
    // already skips that check when preview is set). Visitors wait for a gesture.
    if (preview) showPopup();
    else armPopup();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
