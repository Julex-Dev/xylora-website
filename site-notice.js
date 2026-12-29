/*
 * Site-wide notice banner.
 *
 * One file. scripts/generate-static-routes.js inserts a reserved notice slot
 * and <script src="/site-notice.js" defer></script> right after <body> on every
 * generated route; index.html, agent-ready/index.html, agent-ready/terms/index.html,
 * privacy/index.html and 404.html (not generated) carry the same markup by hand.
 * Together that's every page. The script is deferred so it does not block first
 * paint; it does not use document.write or document.currentScript.
 *
 * To change the wording, edit NOTICE_HTML below. To retire the notice,
 * set NOTICE_ENABLED to false.
 *
 * The banner is fixed to the top of the viewport. Its measured height is
 * written to --site-notice-h so each page's nav/header and content shift
 * down by exactly that amount. Closing it (×) hides it on the current page
 * only; it shows again on reload or on the next page.
 */

/* Holiday closure notice (Dec 2026 – Jan 2027). Separate from the banner
 * below; it switches itself off on 4 Jan. Remove this block when retiring it. */
(function () {
  if (window.__xyHolidayNotice || document.querySelector('script[src="/holiday-notice.js"]')) return;
  var s = document.createElement('script');
  s.src = '/holiday-notice.js';
  s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();

(function () {
  'use strict';

  var NOTICE_ENABLED = true;
  var NOTICE_HTML =
    "We’re currently reviewing and updating our services. Some details on this site may change. " +
    'For anything you’d like to know, email ' +
    '<a class="xsn-link" href="mailto:hello@xyloradigital.com">hello@xyloradigital.com</a>.';

  // A page can opt out of the banner with <html data-no-site-notice> (used by
  // /new-year, which also hides the reserved slot in its own CSS).
  if (document.documentElement.hasAttribute('data-no-site-notice')) {
    var unused = document.getElementById('site-notice-slot');
    if (unused) unused.remove();
    return;
  }

  if (!NOTICE_ENABLED || !document.body || document.getElementById('siteNotice')) return;

  var root = document.documentElement;

  var css =
    ':root{--site-notice-h:0px}' +
    '.xsn{position:fixed;top:0;left:0;right:0;z-index:1000;background:#0D0F0E;color:#E9EEEB;' +
      'border-bottom:2px solid #E8A020;font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif;' +
      '-webkit-font-smoothing:antialiased}' +
    '.xsn-inner{position:relative;max-width:1200px;margin:0 auto;padding:9px 52px;text-align:center;' +
      'font-size:14px;line-height:1.5;font-weight:400;letter-spacing:0}' +
    '.xsn-text{margin:0}' +
    '.xsn-link{color:#00B37E;font-weight:500;text-decoration:underline;text-underline-offset:2px;' +
      'text-decoration-thickness:1px;overflow-wrap:anywhere;transition:color .15s ease}' +
    '.xsn-link:hover{color:#009068}' +
    '.xsn-link:focus-visible{outline:2px solid #00B37E;outline-offset:2px;border-radius:2px}' +
    '.xsn-close{position:absolute;right:10px;top:50%;transform:translateY(-50%);width:36px;height:36px;' +
      'display:flex;align-items:center;justify-content:center;background:none;border:0;border-radius:6px;' +
      'color:#9AA8A1;font-size:22px;line-height:1;cursor:pointer;padding:0;transition:color .15s ease,background .15s ease}' +
    '.xsn-close:hover{color:#fff;background:rgba(255,255,255,.06)}' +
    '.xsn-close:focus-visible{outline:2px solid #E8A020;outline-offset:1px}' +
    '@media(max-width:680px){.xsn-inner{padding:8px 46px 8px 16px;font-size:13px;text-align:left}.xsn-close{right:6px}}' +
    '@media print{.xsn{display:none}}' +

    /* Shift each page's own fixed/sticky top elements down by the banner height. */
    'html.has-site-notice{scroll-padding-top:var(--site-notice-h)}' +
    'html.has-site-notice body{padding-top:var(--site-notice-h)}' +
    /* site.html (all inner routes): fixed nav + mobile dropdown */
    'html.has-site-notice #mainNav{top:var(--site-notice-h)}' +
    'html.has-site-notice .mobile-nav{top:calc(68px + var(--site-notice-h))}' +
    /* index.html: sticky nav + reading-progress bar; agent-ready pages: sticky header */
    'html.has-site-notice body > nav,html.has-site-notice body > header{top:var(--site-notice-h)}' +
    'html.has-site-notice #prog{top:var(--site-notice-h)}';

  var style = document.createElement('style');
  style.id = 'xsn-style';
  style.textContent = css;
  document.head.appendChild(style);

  var banner = document.createElement('div');
  banner.className = 'xsn';
  banner.id = 'siteNotice';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Site notice');
  banner.innerHTML =
    '<div class="xsn-inner">' +
      '<p class="xsn-text">' + NOTICE_HTML + '</p>' +
      '<button type="button" class="xsn-close" aria-label="Close site notice">&times;</button>' +
    '</div>';

  var slot = document.getElementById('site-notice-slot');
  if (slot) slot.remove();

  document.body.insertBefore(banner, document.body.firstChild);
  root.classList.add('has-site-notice');

  function sync() {
    root.style.setProperty('--site-notice-h', banner.offsetHeight + 'px');
  }
  sync();

  var ro = null;
  if (window.ResizeObserver) {
    ro = new ResizeObserver(sync);
    ro.observe(banner);
  } else {
    window.addEventListener('resize', sync);
  }
  window.addEventListener('load', sync);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);

  banner.querySelector('.xsn-close').addEventListener('click', function () {
    if (ro) ro.disconnect();
    window.removeEventListener('resize', sync);
    root.classList.remove('has-site-notice');
    root.style.setProperty('--site-notice-h', '0px');
    banner.remove();
  });
})();
