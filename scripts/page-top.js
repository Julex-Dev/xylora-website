'use strict';

/*
 * What every page carries at the top of <body>:
 *   - the New Year New Site banner (theme/new-year-banner.html), on every page
 *     except /new-year, which is the offer itself
 *   - the holiday closure notice script (/holiday-notice.js)
 *
 * Edit the banner in theme/new-year-banner.html only. The build puts it on
 * generated pages and refreshes it between the NY-BANNER markers on committed
 * ones. It hides itself after 18 Feb 2027 (Sydney). To retire it, delete that
 * file, the marker blocks and the code here that uses them.
 */

const fs = require('fs');
const path = require('path');

const START = '<!-- NY-BANNER:START (edit theme/new-year-banner.html) -->';
const END = '<!-- NY-BANNER:END -->';
const HOLIDAY_TAG = '<script src="/holiday-notice.js" defer></script>';

const bannerBlock = () =>
  START + '\n' + fs.readFileSync(path.join(__dirname, '..', 'theme', 'new-year-banner.html'), 'utf8').trim() + '\n' + END;

// Generated pages: insert straight after <body>.
function addPageTop(html, { banner = true } = {}) {
  const bodyOpen = /<body[^>]*>/i;
  if (!bodyOpen.test(html)) throw new Error('page-top: no <body> tag found');
  let top = '';
  if (banner) top += '\n' + bannerBlock();
  if (!html.includes(HOLIDAY_TAG)) top += '\n' + HOLIDAY_TAG;
  return html.replace(bodyOpen, (m) => m + top);
}

// Committed pages: replace what is between the markers.
function refreshBanner(html, label) {
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (s === -1 || e < s) throw new Error('page-top: ' + label + ' is missing NY-BANNER markers');
  return html.slice(0, s) + bannerBlock() + html.slice(e + END.length);
}

module.exports = { addPageTop, refreshBanner };
