/* /new-year: the scroll-built sample site, the "try your name" previews and the
   offer visuals. Without this file (or with reduced motion) the page is static. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  // the page's head script has already chosen: .ny-live is the pinned scene, without it the page is static
  var calm = !root.classList.contains('ny-live'), paused = false;
  try { paused = !calm && sessionStorage.getItem('ny-paused') === '1'; } catch (e) {}
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var io3 = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var out3 = function (t) { return 1 - Math.pow(1 - t, 3); };
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  /* ---------------- landscape ---------------- */
  var cv = $('sky'), cx = cv.getContext('2d'), W = 0, H = 0;
  var hex = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
  // midnight, first light, sunrise: four sky stops, then far and near ridge colours
  var KEYS = { mountains: [
    ['#070b26', '#0f1a48', '#1d2f6e', '#2f4a8c', '#2a4180', '#080c20'],
    ['#141d58', '#3b3c8c', '#96599a', '#f0947f', '#5a5fa6', '#0e1330'],
    ['#1d3690', '#4a4eac', '#d56f8c', '#ffc583', '#7d78b8', '#101a30']
  ], west: [
    ['#0a0b28', '#171746', '#2c2a68', '#4a3f80', '#34336f', '#0a0b1e'],
    ['#1b1c58', '#4d3a88', '#b05a86', '#ff9a63', '#6a5596', '#15122e'],
    ['#27408f', '#7355a4', '#e3745f', '#ffc862', '#a0759f', '#1c1830']
  ], sydney: [
    ['#04122a', '#0a2550', '#14407a', '#23608f', '#1f4778', '#061224'],
    ['#10285e', '#2f5394', '#a2689f', '#ff9d8c', '#4d6499', '#0b1a34'],
    ['#144a92', '#3f73b8', '#e08aa0', '#ffd49c', '#7f8fc0', '#0f2340']
  ] }, PLACES = ['mountains', 'west', 'sydney'];
  PLACES.forEach(function (n) { KEYS[n] = KEYS[n].map(function (k) { return k.map(hex); }); });
  var place = 'mountains', from = 'mountains', swAt = -1e9, SW = 1700, morph = 1;
  function mix(i, t) { var b = mixIn(KEYS[place], i, t); return morph < 1 ? blend(mixIn(KEYS[from], i, t), b, morph) : b; }
  function mixIn(KEYS, i, t) {
    var s = t * 2, k = Math.min(1, Math.floor(s)), f = s - k, a = KEYS[k][i], b = KEYS[k + 1][i];
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
  }
  var rgb = function (c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; };
  var blend = function (a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };

  var shots = {}, city, plain, stars, ridges, houses, trees, sprigs, N = 6, mouse = { x: .5, y: .5, sx: 0, sy: 0, on: false };
  function noise(r) {
    var v = []; for (var i = 0; i < 512; i++) v.push(r());
    return function (x) { var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(v[i & 511], v[(i + 1) & 511], u); };
  }
  function build() {
    var r = rng(2027), i, x;
    var U = Math.max(W, H * .9);
    stars = [];
    for (i = 0; i < 230; i++) stars.push([r() * W, r() * H * .62, r() * 1.3 + .4, r() * 6.3]);
    ridges = []; houses = [];
    for (var l = 0; l < N; l++) {
      var n = noise(r), n2 = noise(r), base = H * (.63 + l * .066), amp = H * (.13 - l * .008), fr = (3.2 + l * .7) / U;
      var ys = [], step = 3, off = -60;
      for (x = off; x <= W + 60; x += step) {
        var v = n(x * fr + l * 40);
        // sandstone: flat plateaus that drop away as cliffs
        var pl = l < 4 ? lerp(v, Math.round(v * 3) / 3 + (v - .5) * .16, .58) : v;
        ys.push(base - pl * amp - n2(x * fr * 9) * amp * .11 - (l > 2 ? n2(x * .09) * 3.500 : 0));
      }
      if (l === 2) { // three rock stacks
        [.17, .205, .235].forEach(function (c, q) {
          var w = U * .0105, h = H * (.088 - q * .016), mid = W * c;
          for (var j = 0; j < ys.length; j++) {
            var d = Math.abs(off + j * step - mid) / w;
            if (d < 1.500) ys[j] -= h * clamp((1.500 - d) / .55) * (1 - d * .07);
          }
        });
      }
      var p = new Path2D(), top = new Path2D(), min = H;
      p.moveTo(off, H + 40);
      for (i = 0; i < ys.length; i++) {
        x = off + i * step; p.lineTo(x, ys[i]); i ? top.lineTo(x, ys[i]) : top.moveTo(x, ys[i]);
        if (ys[i] < min) min = ys[i];
      }
      p.lineTo(W + 60, H + 40); p.closePath();
      ridges.push({ p: p, top: top, min: min, base: base });
      if (l === 3 || l === 4) {
        var count = Math.round(W / (l === 3 ? 62 : 80));
        for (i = 0; i < count; i++) {
          x = (i + r() * .8) / count * W;
          var yy = ys[Math.round((x - off) / step)] + H * (.018 + r() * .05), s = (l === 3 ? 5 : 8) * Math.max(.8, Math.min(1.25, H / 800));
          houses.push({ l: l, x: x, y: yy, s: s * (.8 + r() * .5), at: r(), on: 0 });
        }
      }
    }
    trees = [];
    var tn = Math.max(5, Math.round(W / 150));
    for (i = 0; i < tn; i++) {
      var side = (i + r() * .7) / tn;
      if (side > .3 && side < .66 && W > 700) continue;
      trees.push(tree(r, side * W, H * 1.03, H * (.13 + r() * .13)));
    }
    city = plain = null; shots = {};
    sprigs = [sprig(r, -10, H * .985, -.62, H * .36), sprig(r, W + 10, H * .97, -Math.PI + .72, H * .4)];
    glow();
  }
  function tree(r, x, y, h) {
    var limbs = [], tufts = [];
    (function limb(x, y, a, len, w, d) {
      var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      limbs.push([x, y, x2, y2, w]);
      if (d === 0) { for (var i = 0; i < 6; i++) tufts.push([x2 + (r() - .5) * h * .17, y2 + (r() - .6) * h * .07, h * (.025 + r() * .04)]); return; }
      limb(x2, y2, a - .2 - r() * .35, len * .66, w * .62, d - 1);
      limb(x2, y2, a + .2 + r() * .35, len * .62, w * .6, d - 1);
    })(x, y, -Math.PI / 2 + (r() - .5) * .25, h * .46, h * .026, 3);
    return { limbs: limbs, tufts: tufts };
  }
  function sprig(r, x, y, a, len) { // golden wattle: stem, long leaves, puffball flowers
    var pts = [], leaves = [], puffs = [], n = 13;
    for (var i = 0; i <= n; i++) {
      var t = i / n, aa = a + Math.sin(t * 2.2) * .28 * (a < -1.5 ? -1 : 1);
      if (i) { x += Math.cos(aa) * len / n; y += Math.sin(aa) * len / n; }
      pts.push([x, y]);
      if (i > 1) {
        var sd = i % 2 ? 1 : -1;
        leaves.push([x, y, aa + sd * (.6 + r() * .3), len * (.2 - t * .08)]);
        for (var k = 0; k < 6; k++) puffs.push([x + (r() - .5) * len * .15 - sd * len * .035 * r(), y + (r() - .5) * len * .13, len * (.012 + r() * .013), t * .6 + r() * .4]);
      }
    }
    return { pts: pts, leaves: leaves, puffs: puffs };
  }
  var glowC, mistC;
  function glow() {
    if (glowC) return;
    glowC = document.createElement('canvas'); glowC.width = glowC.height = 64;
    var g = glowC.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,214,110,.95)'); q.addColorStop(.25, 'rgba(255,190,80,.4)'); q.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    mistC = document.createElement('canvas'); mistC.width = 256; mistC.height = 64;
    g = mistC.getContext('2d'); g.scale(4, 1); q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  }

  /* The 2D scene. Everything that only depends on the time of day is painted once into a cached
     canvas; each frame then copies that picture and adds a few moving lights and mist. */
  var STEPS = 40;
  function still(n, t) {
    var k = Math.round(t * STEPS), c = shots[n];
    if (c && c.k === k) return c.cv;
    if (!c) { c = shots[n] = { cv: document.createElement('canvas') }; c.cv.width = cv.width; c.cv.height = cv.height; c.cx = c.cv.getContext('2d'); }
    var keep = cx, p0 = place, m0 = morph; cx = c.cx; place = n; morph = 1; c.k = k;
    cx.setTransform(base[0], 0, 0, base[0], 0, 0); paintStill(k / STEPS); cx = keep; place = p0; morph = m0;
    return c.cv;
  }
  function draw(t, time) {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    if (morph < 1) { cx.drawImage(still(from, t), 0, 0); cx.globalAlpha = io3(morph); }
    cx.drawImage(still(place, t), 0, 0); cx.globalAlpha = 1;
    cx.setTransform(base[0], 0, 0, base[0], 0, 0);
    if (paused || calm || morph < 1) return;
    if (place === 'west') return liveWest(t, time);
    if (place === 'sydney') return liveSydney(t, time);
    cx.globalAlpha = .1 + .2 * t;
    for (var l = 0; l < 4; l++) { var mw = W * .85, mx = ((time * .006 * (1 + l * .3) + l * W * .47) % (W + mw)) - mw; cx.drawImage(mistC, mx, ridges[l].base - H * .055, mw, H * .1); }
    cx.globalAlpha = 1;
  }
  function paintStill(t) {
    var g = cx.createLinearGradient(0, 0, 0, H * .8), i;
    g.addColorStop(0, rgb(mix(0, t))); g.addColorStop(.38, rgb(mix(1, t))); g.addColorStop(.7, rgb(mix(2, t))); g.addColorStop(.92, rgb(mix(3, t)));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    var night = 1 - seg(t, .2, .62);
    if (night > 0) for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      cx.fillStyle = 'rgba(255,255,255,' + night * (.5 + .4 * Math.sin(s[3])) + ')';
      cx.fillRect(s[0], s[1], s[2], s[2]);
    }
    var up = seg(t, .5, 1), sA = sun(place), sx = sA[0] * W, R = Math.min(W, H) * .085, sy = lerp(H * .74, H * sA[1], out3(up));
    if (up > 0) {
      g = cx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * .55);
      g.addColorStop(0, 'rgba(255,226,150,' + .85 * up + ')'); g.addColorStop(.2, 'rgba(255,170,110,' + .42 * up + ')'); g.addColorStop(1, 'rgba(255,150,110,0)');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#fff3c9'; cx.beginPath(); cx.arc(sx, sy, R, 0, 7); cx.fill();
    }
    var far = mix(4, t), near = mix(5, t), haze = mix(3, t);
    var show = place;
    if (show === 'west') drawWest(t, up, far, near, haze);
    if (show === 'sydney') drawSydney(t, up, far, near, haze);
    for (var l = show === 'mountains' ? 0 : N - 1; l < N; l++) {
      var q = ridges[l], d = l / (N - 1), c = blend(far, near, Math.pow(d, .8));
      cx.save();
      g = cx.createLinearGradient(0, q.min, 0, q.min + H * .3);
      g.addColorStop(0, rgb(c)); g.addColorStop(1, rgb(blend(c, l === N - 1 ? [13, 15, 14] : haze, l === N - 1 ? 1 : .34 * (1 - d))));
      cx.fillStyle = g; cx.fill(q.p);
      if (up > 0 && l < 5) { cx.strokeStyle = 'rgba(255,206,140,' + up * (.42 - d * .34) + ')'; cx.lineWidth = 1.4; cx.stroke(q.top); }
      for (i = 0; i < houses.length; i++) {
        var h = houses[i]; if (h.l !== l) continue;
        var lit = t > .02 + h.at * .42 ? 1 : 0;
        h.on = lit;
        cx.fillStyle = rgb(blend(c, [0, 0, 10], .42));
        cx.beginPath(); cx.moveTo(h.x - h.s, h.y); cx.lineTo(h.x - h.s, h.y - h.s * .8); cx.lineTo(h.x, h.y - h.s * 1.5); cx.lineTo(h.x + h.s, h.y - h.s * .8); cx.lineTo(h.x + h.s, h.y); cx.fill();
        if (h.on > .02) {
          cx.globalAlpha = h.on * (1 - up * .55); var z = h.s * 7;
          cx.drawImage(glowC, h.x - z / 2, h.y - h.s * .4 - z / 2, z, z);
          cx.globalAlpha = h.on; cx.fillStyle = '#ffe39a'; cx.fillRect(h.x - h.s * .5, h.y - h.s * .68, h.s * .38, h.s * .42); cx.fillRect(h.x + h.s * .14, h.y - h.s * .68, h.s * .38, h.s * .42);
          cx.globalAlpha = 1;
        }
      }
      cx.restore();
    }
    cx.save();
    cx.strokeStyle = cx.fillStyle = '#0b0f14'; cx.lineCap = 'round';
    trees.forEach(function (tr) {
      tr.limbs.forEach(function (b) { cx.lineWidth = b[4]; cx.beginPath(); cx.moveTo(b[0], b[1]); cx.lineTo(b[2], b[3]); cx.stroke(); });
      cx.beginPath(); tr.tufts.forEach(function (b) { cx.moveTo(b[0] + b[2], b[1]); cx.ellipse(b[0], b[1], b[2] * 1.3, b[2] * .72, 0, 0, 7); }); cx.fill();
    });
    cx.restore();
    var bl = root.classList.contains('ny-live') ? seg(t, .62, 1) : 0;
    if (bl > 0) {
      cx.save(); cx.translate(0, (1 - out3(seg(t, .55, .85))) * H * .4);
      sprigs.forEach(function (sp) {
        cx.strokeStyle = '#2f4a2a'; cx.lineWidth = 4; cx.beginPath(); sp.pts.forEach(function (p, i) { i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); }); cx.stroke();
        cx.fillStyle = '#3f6b3a';
        sp.leaves.forEach(function (f) { cx.save(); cx.translate(f[0], f[1]); cx.rotate(f[2]); cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(f[3] * .5, -f[3] * .11, f[3], 0); cx.quadraticCurveTo(f[3] * .5, f[3] * .09, 0, 0); cx.fill(); cx.restore(); });
        sp.puffs.forEach(function (p, i) {
          var k = out3(seg(bl, p[3] * .7, p[3] * .7 + .3)) * p[2]; if (k <= .1) return;
          cx.fillStyle = i % 3 ? '#ffc531' : '#ffe07a'; cx.beginPath(); cx.arc(p[0], p[1], k, 0, 7); cx.fill();
        });
      });
      cx.restore();
    }
    g = cx.createLinearGradient(0, H * .9, 0, H); g.addColorStop(0, 'rgba(13,15,14,0)'); g.addColorStop(1, 'rgba(13,15,14,1)');
    cx.fillStyle = g; cx.fillRect(0, H * .9, W, H * .1 + 1);
  }

  var sun = function (n) { return n === 'sydney' ? [W > 700 ? .4 : .47, .585] : [W > 700 ? .93 : .8, W > 700 ? (n === 'west' ? .53 : .5) : (n === 'west' ? .56 : .535)]; };

  /* ---- shared city pieces ---- */
  // windows live in a few buckets so the lights come on in waves
  function lamps() { var a = []; for (var i = 0; i < 7; i++) a.push(new Path2D()); return a; }
  function lampsOn(a, t, up, col) {
    for (var i = 0; i < a.length; i++) { var k = seg(t, .01 + i * .055, .05 + i * .055) * (1 - up * .45); if (k > 0) { cx.fillStyle = 'rgba(' + (col || '255,222,150') + ',' + k + ')'; cx.fill(a[i]); } }
  }
  function tower(r, p, win, x, base, w, h, top, dens) {
    var y = base - h;
    if (top === 1) { p.rect(x + w * .18, y, w * .64, h); p.rect(x, y + h * .16, w, h); }
    else if (top === 2) { p.moveTo(x, base + 9); p.lineTo(x, y + w * .5); p.lineTo(x + w, y); p.lineTo(x + w, base + 9); p.closePath(); }
    else if (top === 3) { p.rect(x, y, w, h + 9); p.rect(x + w * .47, y - h * .16, Math.max(1.2, w * .06), h * .17); }
    else p.rect(x, y, w, h + 9);
    var gw = Math.max(3.2, Math.min(7, w / 6)), gh = gw * 1.25;
    for (var yy = y + (top === 2 ? w * .5 : top === 1 ? h * .16 : 0) + gh * .7; yy < base - gh; yy += gh)
      for (var xx = x + gw * .6; xx < x + w - gw * .8; xx += gw) if (r() < dens) win[r() * 7 | 0].rect(xx, yy, gw * .46, gh * .42);
  }
  function hills(r, y, amp, f) { // low rolling land with a tree-soft edge
    var n = noise(r), n2 = noise(r), p = new Path2D(), ys = function (x) { return y - n(x * f + 9) * amp - n2(x * .11) * 3; };
    p.moveTo(-60, H + 40); for (var x = -60; x <= W + 60; x += 4) p.lineTo(x, ys(x)); p.lineTo(W + 60, H + 40); p.closePath();
    return { p: p, y: ys };
  }
  function fillLand(p, top, c, haze, d) {
    var g = cx.createLinearGradient(0, top, 0, top + H * .22); g.addColorStop(0, rgb(c)); g.addColorStop(1, rgb(blend(c, haze, .32 * (1 - d)))); cx.fillStyle = g; cx.fill(p);
  }

  /* ---- Sydney: the bridge, the city, the harbour ---- */
  function sydney(r) {
    var big = W > 700, wy = H * .76, i, x, c = { wy: wy };
    c.north = hills(r, wy - H * .012, H * .035, 5 / W);
    c.back = new Path2D(); c.front = new Path2D(); c.wb = lamps(); c.wf = lamps(); c.ns = new Path2D(); c.wn = lamps();
    var x0 = big ? .67 : .5, k = big ? 1 : .62, uw = Math.max(16, Math.min(W, 1700) * .0235) * (big ? 1 : 1.5);
    for (x = W * x0; x < W + 30; x += uw * (.7 + r() * .5)) { var e = Math.sin(clamp((x / W - x0) / (1 - x0)) * Math.PI * .8 + .25); tower(r, c.back, c.wb, x, wy, uw * (.7 + r() * .5), H * (.07 + e * .13 * (.55 + r() * .6)) * k, r() * 4 | 0, .34); }
    for (x = W * (x0 + .015); x < W + 30; x += uw * (.95 + r() * .8)) { e = Math.sin(clamp((x / W - x0) / (1 - x0)) * Math.PI * .75 + .2); tower(r, c.front, c.wf, x, wy, uw * (.85 + r() * .6), H * (.04 + e * .1 * (.4 + r() * .75)) * k, r() * 4 | 0, .4); }
    for (x = W * .015; x < W * (big ? .125 : .1); x += uw * .85) tower(r, c.ns, c.wn, x, wy - H * .012, uw * (.55 + r() * .3), H * (.03 + r() * .06) * k, r() * 3 | 0, .4);
    // Sydney Tower
    var tx = W * (big ? .845 : .86), th = H * .285 * (big ? 1 : .72), s = th / 305, tp = c.tower = new Path2D(), cap = c.cap = new Path2D(), ty = wy - th;
    tp.rect(tx - 2.6 * s * 1.3, ty + 55 * s, 6.8 * s, th - 55 * s); tp.rect(tx - .7, ty, 1.4 + s * .8, 60 * s);
    cap.moveTo(tx - 15 * s, ty + 62 * s); cap.lineTo(tx + 15 * s, ty + 62 * s); cap.lineTo(tx + 17 * s, ty + 78 * s); cap.lineTo(tx + 8 * s, ty + 93 * s); cap.lineTo(tx - 8 * s, ty + 93 * s); cap.lineTo(tx - 17 * s, ty + 78 * s); cap.closePath(); cap.rect(tx - 8 * s, ty + 50 * s, 16 * s, 13 * s);
    // Harbour Bridge, to scale in metres: 503 span, 134 high, deck at 52, pylons 89
    var sp = big ? Math.min(W * .47, H * 1.02) : W * .8, u = sp / 503, bx = W * (big ? .4 : .47), dk = wy - 55 * u, N2 = 28;
    c.u = u; c.dk = dk; c.bx = bx; c.sp = sp;
    var bot = function (q) { return wy - (10 + 106 * (1 - q * q)) * u; }, topc = function (q) { return wy - (134 - 66 * Math.pow(Math.abs(q), 2.3)) * u; };
    var arch = c.arch = new Path2D(), web = c.web = new Path2D(), hang = c.hang = new Path2D(), deck = c.deck = new Path2D(), pyl = c.pyl = new Path2D(), stone = c.stone = new Path2D();
    for (i = 0; i <= N2; i++) {
      var q = i / N2 * 2 - 1, X = bx + q * sp / 2, q2 = (i + 1) / N2 * 2 - 1, X2 = bx + q2 * sp / 2;
      if (i) { arch.lineTo(X, topc(q)); } else arch.moveTo(X, topc(q));
      web.moveTo(X, topc(q)); web.lineTo(X, bot(q));
      if (i < N2) { if (q < 0) { web.moveTo(X, topc(q)); web.lineTo(X2, bot(q2)); } else { web.moveTo(X, bot(q)); web.lineTo(X2, topc(q2)); } }
      hang.moveTo(X, bot(q)); hang.lineTo(X, dk);
    }
    for (i = 0; i <= N2; i++) { q = i / N2 * 2 - 1; X = bx + q * sp / 2; i ? arch.lineTo(X, bot(q)) : arch.moveTo(X, bot(q)); }
    // the city-side approach runs in behind the front row of buildings
    var app = c.app = new Path2D(), endX = c.endX = bx + sp / 2 + 42 * u;
    deck.rect(-80, dk - 2.5 * u, endX + 80, Math.max(3, 7 * u)); app.rect(endX - 2, dk - 2.5 * u, W + 80 - endX, Math.max(3, 7 * u));
    [-1, 1].forEach(function (sd) {
      for (var j = 1; j < 9; j++) { var px = bx + sd * (sp / 2 + (24 + j * 46) * u); (sd > 0 ? app : pyl).rect(px - 3 * u, dk, 6 * u, wy - dk + 4); }
      [0, 1].forEach(function (b) {
        var pc = bx + sd * (sp / 2 + (6 + b * 25) * u), w1 = 10.5 * u, w0 = 8.5 * u, P = b ? pyl : stone;
        P.moveTo(pc - w1, wy + 4); P.lineTo(pc - w0, wy - 82 * u); P.lineTo(pc - w0 * .72, wy - 82 * u); P.lineTo(pc - w0 * .72, wy - 89 * u); P.lineTo(pc + w0 * .72, wy - 89 * u); P.lineTo(pc + w0 * .72, wy - 82 * u); P.lineTo(pc + w0, wy - 82 * u); P.lineTo(pc + w1, wy + 4); P.closePath();
      });
    });
    c.glit = []; for (i = 0; i < 170; i++) c.glit.push([r(), r(), r(), r() * 6.3]);
    return c;
  }
  function drawSydney(t, up, far, near, haze) {
    var c = city || (city = sydney(rng(88))), i, g, wy = c.wy, col = function (d) { return blend(far, near, d); };
    var at = function () {};
    cx.save();
    cx.beginPath(); cx.rect(-50, 0, W + 100, wy); cx.clip();
    at(0); fillLand(c.north.p, wy - H * .05, col(.22), haze, .2); cx.fillStyle = rgb(col(.3)); cx.fill(c.ns); lampsOn(c.wn, t, up);
    at(.6); cx.fillStyle = rgb(col(.24)); cx.fill(c.back); lampsOn(c.wb, t, up, '255,214,150');
    cx.fillStyle = rgb(col(.34)); cx.fill(c.tower); cx.fillStyle = rgb(blend(col(.4), [255, 190, 80], .35 + .3 * t)); cx.fill(c.cap);
    at(1.6); cx.fillStyle = rgb(col(.6)); cx.fill(c.app);
    at(1); g = cx.createLinearGradient(0, wy - H * .16, 0, wy); g.addColorStop(0, rgb(col(.42))); g.addColorStop(1, rgb(blend(col(.42), haze, .2))); cx.fillStyle = g; cx.fill(c.front); lampsOn(c.wf, t, up);
    cx.restore();
    // harbour
    cx.save();
    g = cx.createLinearGradient(0, wy, 0, H); g.addColorStop(0, rgb(blend(haze, far, .35))); g.addColorStop(.3, rgb(blend(mix(2, t), near, .4))); g.addColorStop(1, rgb(near));
    cx.fillStyle = g; cx.fillRect(-60, wy, W + 120, H);
    // reflections
    cx.save(); cx.beginPath(); cx.rect(-60, wy, W + 120, H); cx.clip(); cx.translate(0, wy * 2 - wy * .4); cx.scale(1, -.6 / 1); cx.translate(0, 0);
    cx.globalAlpha = .3; cx.fillStyle = rgb(near); cx.fill(c.front); cx.fill(c.stone); cx.fill(c.pyl);
    cx.globalAlpha = .4; lampsOn(c.wf, t, up); cx.restore();
    cx.restore();
    // bridge
    cx.save(); at(1.6); var steel = rgb(col(.72)), u = c.u;
    cx.fillStyle = rgb(col(.6)); cx.fill(c.pyl);
    cx.strokeStyle = steel; cx.lineCap = 'butt'; cx.lineWidth = Math.max(.7, 1.1 * u); cx.stroke(c.hang); cx.lineWidth = Math.max(.8, 1.7 * u); cx.stroke(c.web); cx.lineWidth = Math.max(1.8, 4.2 * u); cx.lineJoin = 'round'; cx.stroke(c.arch);
    if (up > 0) { cx.save(); cx.translate(0, -1.2 * u); cx.strokeStyle = 'rgba(255,214,150,' + up * .55 + ')'; cx.lineWidth = Math.max(.7, .9 * u); cx.stroke(c.arch); cx.restore(); }
    cx.fillStyle = steel; cx.fill(c.deck); cx.fillStyle = rgb(blend(col(.62), [236, 190, 140], .3 * up)); cx.fill(c.stone);
    cx.restore();
  }
  function liveSydney(t, time) {
    var c = city, i, wy = c.wy, u = c.u, near = mix(5, t), up = seg(t, .5, 1), sx = sun('sydney')[0] * W;
    for (i = 0; i < c.glit.length; i++) {
      var q = c.glit[i], d = q[1] * q[1], y = wy + 2 + d * H * .2, tw = .5 + .5 * Math.sin(time * .0016 + q[3]);
      if (up > .1 && i < 95) { cx.fillStyle = 'rgba(255,232,180,' + up * tw * .85 + ')'; var sp = R0() * (.55 + d * 1.6); cx.fillRect(sx + (q[0] - .5) * sp * 2 - 8, y, 8 + q[2] * 22 * (.5 + d), 1 + d * 2); }
      else { cx.fillStyle = 'rgba(255,255,255,' + tw * .13 + ')'; cx.fillRect(q[0] * W, y, 14 + q[2] * 46, 1); }
    }
    var on = seg(t, .03, .2);
    for (i = 0; i < 26; i++) { var dir = i % 2 ? 1 : -1, xx = ((time * .02 * dir * (1 + i % 3 * .15) + i * 137) % (W + 80) + W + 80) % (W + 80) - 40; if (xx > c.endX) continue; cx.fillStyle = dir > 0 ? 'rgba(255,240,200,' + on + ')' : 'rgba(255,96,70,' + on + ')'; cx.fillRect(xx, c.dk - 5 * u - (i % 2), Math.max(2, 2.4 * u), Math.max(1.4, 1.6 * u)); }
    // red light on the arch, and a ferry
    cx.fillStyle = 'rgba(255,70,60,' + on * (.5 + .5 * Math.sin(time * .003)) + ')'; cx.beginPath(); cx.arc(c.bx, wy - 138 * u, Math.max(1.5, 1.8 * u), 0, 7); cx.fill();
    cx.save();
    var fs = Math.max(.75, Math.min(1.35, W / 1200)), fx = W * 1.08 - (time * .011 + W * .42) % (W * 1.2), fy = wy + H * .062 + Math.sin(time * .0011) * 1.2;
    cx.translate(fx, fy); cx.scale(fs, fs);
    cx.fillStyle = 'rgba(255,255,255,.2)'; cx.fillRect(-44, 9, 150, 1.6); cx.fillRect(-30, 13, 96, 1.2);
    cx.fillStyle = rgb(blend(near, [16, 74, 54], .55)); cx.beginPath(); cx.moveTo(-46, 0); cx.lineTo(46, 0); cx.lineTo(40, 10); cx.lineTo(-40, 10); cx.fill();
    cx.fillStyle = rgb(blend(near, [255, 226, 160], .22 + .3 * up)); cx.fillRect(-38, -9, 76, 9); cx.fillRect(-24, -17, 48, 8); cx.fillStyle = rgb(blend(near, [16, 74, 54], .55)); cx.fillRect(-5, -25, 9, 8);
    cx.fillStyle = 'rgba(255,226,150,' + (.35 + .65 * on) + ')'; for (i = 0; i < 9; i++) cx.fillRect(-35 + i * 8, -7, 4.5, 4); for (i = 0; i < 5; i++) cx.fillRect(-20 + i * 8.5, -15, 4.5, 3.5);
    cx.restore();
  }

  /* ---- Western Sydney: from the escarpment, over the Nepean and Parramatta to the city ---- */
  function west(r) {
    var big = W > 700, c = {}, i, x, k = big ? 1 : .72;
    c.h0 = hills(r, H * .625, H * .012, 4 / W); c.h1 = hills(r, H * .655, H * .016, 5 / W); c.h2 = hills(r, H * .7, H * .02, 5 / W); c.h3 = hills(r, H * .86, H * .02, 4 / W);
    c.cbd = new Path2D(); var cc = W * (big ? .76 : .56), cw = W * (big ? .1 : .22);
    for (x = cc - cw / 2; x < cc + cw / 2; x += 5 + r() * 5) { var e = 1 - Math.pow((x - cc) / cw * 2, 2); c.cbd.rect(x, H * (.622 - (.006 + e * .036 * (.45 + r() * .7)) * k), 4 + r() * 6, H * .06); }
    c.cbd.rect(cc + cw * .1, H * (.622 - .062 * k), 1.6, H * .07); c.cbd.rect(cc + cw * .1 - 2.4, H * (.622 - .052 * k), 6.4, H * .008);
    c.para = new Path2D(); c.pb = new Path2D(); c.wp = lamps(); c.wpb = lamps();
    var pc = W * (big ? .44 : .25), pw = W * (big ? .22 : .42), uw = Math.max(13, Math.min(W, 1700) * .0165) * (big ? 1 : 1.3);
    for (x = pc - pw / 2; x < pc + pw / 2; x += uw * (.8 + r() * .7)) { e = 1 - Math.pow((x - pc) / pw * 2, 2); tower(r, c.pb, c.wpb, x, H * .65, uw * (.7 + r() * .5), H * (.025 + e * .1 * (.4 + r() * .7)) * k, r() * 4 | 0, .36); }
    for (x = pc - pw * .55; x < pc + pw * .55; x += uw * (1 + r() * .9)) { e = 1 - Math.pow((x - pc) / pw * 1.8, 2); tower(r, c.para, c.wp, x, H * .652, uw * (.8 + r() * .6), H * (.018 + Math.max(0, e) * .085 * (.3 + r() * .8)) * k, r() * 4 | 0, .42); }
    // suburbs
    c.pts = []; for (i = 0; i < (big ? 420 : 190); i++) { var d = Math.pow(r(), 1.4); c.pts.push([r() * W, H * (.662 + d * .15), .8 + d * 1.6, r(), r() * 6.3, r() < .2]); }
    c.rows = [];
    [[.735, 7.5], [.785, 12], [.862, 24]].forEach(function (row, n) {
      var R1 = { wall: new Path2D(), roof: new Path2D(), sol: new Path2D(), win: lamps(), tree: new Path2D(), y: row[0] }, s = row[1] * Math.max(.8, Math.min(1.25, H / 800)) * (big ? 1 : .85);
      for (x = -s * 2; x < W + s * 3; x += s * (3.3 + r() * 1.5)) {
        var y = H * row[0] + (n < 2 ? (r() - .5) * s * 2.6 : Math.sin(x * .004) * s * .35), w = s * (1.25 + r() * .5), h = s * .62, rf = s * (.6 + r() * .25), hip = r() < .55;
        R1.wall.rect(x - w, y - h, w * 2, h + s * (n < 2 ? .25 : 2));
        R1.roof.moveTo(x - w - s * .18, y - h); R1.roof.lineTo(x - (hip ? w * .5 : w * .0), y - h - rf); R1.roof.lineTo(x + (hip ? w * .5 : w * .0), y - h - rf); R1.roof.lineTo(x + w + s * .18, y - h); R1.roof.closePath();
        if (n && hip && r() < .5) { R1.sol.moveTo(x - w * .34, y - h - rf * .84); R1.sol.lineTo(x + w * .3, y - h - rf * .84); R1.sol.lineTo(x + w * .42, y - h - rf * .24); R1.sol.lineTo(x - w * .46, y - h - rf * .24); R1.sol.closePath(); }
        var wn = R1.win[r() * 7 | 0]; wn.rect(x - w * .68, y - h * .72, w * .4, h * .42); if (r() < .7) wn.rect(x + w * .22, y - h * .72, w * .44, h * .42);
        if (r() < .75) { var tx = x + w + s * (.5 + r() * .5), tr = s * (.42 + r() * .4); for (i = 0; i < 4; i++) { var ax = tx + (r() - .5) * tr * 1.5, ay = y - h * .7 - r() * tr * 1.3; R1.tree.moveTo(ax + tr * .8, ay); R1.tree.arc(ax, ay, tr * .8, 0, 7); } R1.tree.rect(tx - s * .06, y - h, s * .12, h + s); }
      }
      c.rows.push(R1);
    });
    // Nepean River, winding across the foot of the plain
    var ry = function (q) { return H * (.805 + Math.sin(q * 5.4 + .7) * .016); }, rv = c.riverP = new Path2D();
    for (i = 0; i <= 60; i++) { var q = i / 60; rv[i ? 'lineTo' : 'moveTo'](q * (W + 80) - 40, ry(q) - H * .009); } for (i = 60; i >= 0; i--) { q = i / 60; rv.lineTo(q * (W + 80) - 40, ry(q) + H * (.016 + .006 * Math.sin(q * 8))); } rv.closePath();
    c.ry = ry;
    // poles and wires on the nearest street
    c.poles = new Path2D(); c.wires = new Path2D(); var gap = Math.max(150, W * .17), ph = H * .098, prev = null;
    for (x = gap * .35; x < W + gap; x += gap) { var by = H * .87, py = by - ph; c.poles.rect(x - 1.5, py, 3.2, ph + 30); c.poles.rect(x - 13, py + 7, 26, 2.4); c.poles.rect(x - 10, py + 17, 20, 2);
      if (prev === null) prev = x - gap; [[-12, 7], [12, 7], [0, 17]].forEach(function (o) { c.wires.moveTo(prev + o[0], py + o[1]); c.wires.quadraticCurveTo((prev + x) / 2 + o[0], py + o[1] + 17, x + o[0], py + o[1]); }); prev = x; }
    return c;
  }
  function drawWest(t, up, far, near, haze) {
    var c = plain || (plain = west(rng(31))), i, col = function (d) { return blend(far, near, d); };
    var at = function () {};
    var row = function (n, d) { var R1 = c.rows[n]; cx.fillStyle = rgb(blend(col(d), [20, 60, 50], .2)); cx.fill(R1.tree); cx.fillStyle = rgb(col(d - .04)); cx.fill(R1.wall); cx.fillStyle = rgb(blend(col(d + .1), n % 2 ? [150, 70, 60] : [90, 90, 130], .22)); cx.fill(R1.roof); cx.fillStyle = rgb(blend(col(d), [90, 140, 230], .4)); cx.fill(R1.sol); lampsOn(R1.win, t, up * .5, '255,218,140'); };
    cx.save();
    at(0); cx.fillStyle = rgb(col(.05)); cx.fill(c.cbd); fillLand(c.h0.p, H * .61, col(.1), haze, 0);
    at(.6); cx.fillStyle = rgb(col(.2)); cx.fill(c.pb); lampsOn(c.wpb, t, up); cx.fillStyle = rgb(col(.32)); cx.fill(c.para); lampsOn(c.wp, t, up);
    at(1); fillLand(c.h1.p, H * .64, col(.26), haze, .1);
    at(1.4); fillLand(c.h2.p, H * .68, col(.4), haze, .2);
    for (i = 0; i < c.pts.length; i++) { var q = c.pts[i], a = seg(t, .01 + q[3] * .3, .05 + q[3] * .3) * (.6 + .4 * Math.sin(q[4])) * (1 - up * .5); if (a > 0) { cx.fillStyle = (q[5] ? 'rgba(210,232,255,' : 'rgba(255,206,120,') + a + ')'; cx.fillRect(q[0], q[1], q[2], q[2]); } }
    at(1.8); row(0, .5);
    at(2.2); row(1, .62);
    var g = cx.createLinearGradient(0, H * .79, 0, H * .83); g.addColorStop(0, rgb(blend(mix(3, t), far, .15))); g.addColorStop(1, rgb(blend(mix(2, t), near, .25))); cx.fillStyle = g; cx.fill(c.riverP);
    at(3); fillLand(c.h3.p, H * .84, col(.8), haze, .8); row(2, .82);
    cx.fillStyle = rgb(col(.97)); cx.fill(c.poles); cx.strokeStyle = rgb(col(.97)); cx.lineWidth = 1.1; cx.stroke(c.wires);
    cx.restore();
  }
  function liveWest(t, time) {
    var i, on = seg(t, .02, .16);
    // the M4, streaming towards the city
    for (i = 0; i < 64; i++) { var dir = i % 2, k = ((time * .000028 * (1 + i % 4 * .12) + i / 64) % 1); if (dir) k = 1 - k; var x = lerp(W * -.02, W * (W > 700 ? .7 : .6), k), y = H * lerp(.775, .665, Math.pow(k, .55)) + Math.sin(k * 5) * H * .006 + dir * 3 * (1 - k); cx.fillStyle = dir ? 'rgba(255,244,214,' + on + ')' : 'rgba(255,84,60,' + on + ')'; var z = lerp(3.4, 1, k); cx.fillRect(x, y, z * 1.2, z); }
  }
  var base = [1], R0 = function () { return Math.min(W, H) * .085; };

  // change the view; the sample headline follows
  function go(n, now) {
    if (n === place) return;
    from = place; place = n; swAt = now;
  }

  /* ---------------- scroll-built site ---------------- */
  var scene = $('scene'), stage = $('stage'), win = $('win'), view = $('view'), intro = $('intro'), fin = $('finale'), old = $('old'), hand = $('hand'), url = $('url');
  var bar = win.querySelector('.bar'), bp = win.querySelector('.bp'), nw = win.querySelector('.new');
  var nbs = [].slice.call(win.querySelectorAll('.nb')), words = [].slice.call(win.querySelectorAll('.n-head .w>span')), cards = [].slice.call(win.querySelectorAll('.n-card'));
  var lock = url.innerHTML, bits = [], urlState = 1, PRO = .13;
  var play = $('play'), more = $('more'), caps = [].slice.call($('cap').children), CAP = [[-.05, .1], [.12, .29], [.31, .455], [.475, .63]], auto = 0, M = {};
  var hole = $('hole'), pause = $('pause');

  function size() {
    var b = stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (Math.abs(b.width - W) < 1 && Math.abs(b.height - H) < 1) return false;
    W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); base[0] = dpr;
    build();
    // layout is read here only, never while scrolling
    var ss = scene.getBoundingClientRect(); M.y0 = ss.top + scrollY - (calm ? 0 : parseFloat(getComputedStyle(stage).top) || 0); M.len = Math.max(1, ss.height - H);
    M.ww = win.offsetWidth; M.wh = win.offsetHeight; M.top = win.offsetTop;
    return true;
  }

  function live() {
    var r = rng(77), cols = innerWidth < 760 ? 3 : 6, rows = innerWidth < 760 ? 5 : 4;
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var d = document.createElement('div'); d.className = 'tile-o';
      d.style.cssText = 'left:' + x * 100 / cols + '%;top:' + y * 100 / rows + '%;width:' + 100 / cols + '%;height:' + 100 / rows + '%';
      old.insertBefore(d, old.firstChild);
      bits.push({ e: d, a: .21 + r() * .06 + (rows - y) * .004, dx: (x / (cols - 1) - .5) * 1.1 + (r() - .5) * .3, rot: (r() - .5) * 220, rx: (r() - .5) * 300, s: 1 + r() * .7 });
    }
    [].forEach.call(old.querySelectorAll('.op'), function (e, i) {
      bits.push({ e: e, a: .115 + i * .012, dx: (r() - .5) * .8, rot: (r() - .5) * 130, rx: (r() - .5) * 120, s: 1 + r() * .5 });
    });
    /* The drone flight (new-year-3d.js) takes over from the 2D scene once it has loaded.
       At the top of the page it flies itself; during the rebuild the scroll flies it. */
    var fly = null, hold3d = /[?&]fly=hold\b/.test(location.search);
    var small = W < 760 || innerWidth < 760;
    function takeOff() {
      if (!window.NY3D) return;
      var c3 = document.createElement('canvas'); c3.id = 'sky3'; c3.setAttribute('aria-hidden', 'true');
      var g3 = null, t0 = performance.now(); try { g3 = window.NY3D(c3, small); } catch (e) { console.warn(e); }
      // if just building the world was a struggle, flying through it would be too
      if (!g3 || (performance.now() - t0 > 1400 && !hold3d)) return;
      cv.parentNode.insertBefore(c3, cv.nextSibling);
      var s = .008, v = 0, veil = 0, dark = 0, cut = false, was = 0, born = 0, scale = 1, slow = 0, n = -12, ms = 0, odd = false, first = true, clock = 0, step = 1 / 60, light = null;
      var quit = function () { fly = null; c3.remove(); };
      // critically damped glide with a speed limit: no snap when the scroll jumps
      var glide = function (goal, time, top, dt) {
        var o = 2 / time, x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), c = Math.max(-top * time, Math.min(top * time, s - goal)), g = s - c, k = (v + o * c) * dt;
        v = (v - o * k) * e; s = g + (c + k) * e;
      };
      fly = { frame: function (raw, t, now) {
        var gap = was ? now - was : 16; was = now; if (!born) born = now;
        // even out the frame times, so one late frame doesn't show as a jolt
        step += (Math.min(.05, gap / 1000) - step) * .12; var dt = step; clock += dt;
        // match sharpness to what the device can keep up with; give up gracefully if it can't
        // (checked every 24 frames, so a weak phone is back on the light 2D scene in about a second)
        if (gap < 1500 && ++n > 0) { ms += gap; if (n === 24 || ms > 1100) { var avg = ms / n; n = ms = 0; if (!hold3d) {
          if (avg > 55) { quit(); return false; }
          if (avg > 22) { if (scale > .6) scale = Math.max(.6, scale * (avg > 34 ? .66 : .82)); else if (avg > 34 && ++slow > 1) { quit(); return false; } }
        } } }
        var q = seg(raw, 0, PRO), p = clamp((raw - PRO) / (1 - PRO));
        // arriving part-way down (Back button, refresh): start where the scroll already is
        if (first) { first = false; if (q >= .6) { s = lerp(.4, .795, seg(p, .22, .96)); cut = true; } }
        if (paused && q < .6 && dark === 0) { dt = 0; clock -= step; }
        if (q < .6) {
          // cruising by itself; at the end it fades to dusk and wakes up back in the valley
          cut = false; dark = Math.max(0, dark - dt * 1.4);
          v += ((paused ? 0 : 1 / 66) - v) * (1 - Math.exp(-dt * .9)); s += v * dt;
          if (s >= 1) { s = 0; veil = 1; }
        } else {
          // the rebuild starts over the suburbs at night; move there in the dark, behind the old site
          if (!cut) { dark = Math.min(1, dark + dt * 3); if (dark >= 1 || Math.abs(s - .4) < .03) { if (dark >= 1) { s = .4; v = 0; } cut = true; } }
          else { dark = Math.max(0, dark - dt * .9); glide(lerp(.4, .795, seg(p, .22, .96)) + .005 * Math.sin(clock * .16) * seg(p, .9, 1) * (paused ? 0 : 1), 1.1, .085, dt); }
        }
        veil = s > .93 ? Math.max(veil, io3(seg(s, .93, .995))) : Math.max(0, veil - dt * .36);
        light = light === null ? t : light + (t - light) * (1 - Math.exp(-step * 2.6)); if (paused && Math.abs(t - light) < .002) light = t; t = light;
        var a = seg(s, .26, .37), b = seg(s, .64, .78), pal = [];
        for (var i = 0; i < 6; i++) pal.push(blend(blend(mixIn(KEYS.mountains, i, t), mixIn(KEYS.west, i, t), a), mixIn(KEYS.sydney, i, t), b));
        if (paused) { if (q >= .6) clock -= step; }
        // while the old site hides most of the view, every second frame is plenty
        if (p > 0 && p < .19 && dark === 0 && (odd = !odd)) return true;
        var d = Math.min(devicePixelRatio || 1, small ? 1.2 : 1.5, Math.sqrt((small ? .75e6 : 1.9e6) / (W * H))) * scale;
        if (!g3.render({ s: s, t: t, time: clock, mx: mouse.sx, my: mouse.sy, pal: pal, w: Math.round(W * d), h: Math.round(H * d), veil: veil * veil * (3 - 2 * veil), dark: dark })) { quit(); return false; }
        c3.style.opacity = 1; return now - born > 1300;
      } };
    }
    // Worth fetching the 3D world? Only with a real GPU behind WebGL2, and not on weak or data-saving devices.
    function strong() {
      var nv = navigator, net = nv.connection || {};
      if (hold3d) return true;
      if (net.saveData || /2g|3g/.test(net.effectiveType || '') || (nv.deviceMemory && nv.deviceMemory < 4) || (nv.deviceMemory && nv.hardwareConcurrency && nv.hardwareConcurrency < 4)) return false;
      try {
        var gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) return false;
        var x = gl.getExtension('WEBGL_debug_renderer_info'), nm = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        return !/swiftshader|llvmpipe|software|basic render/i.test(nm);
      } catch (e) { return false; }
    }
    var asked = false;
    function fetch3() {
      if (asked || !seen || document.readyState !== 'complete') return; asked = true;
      (window.requestIdleCallback || function (f) { setTimeout(f, 250); })(function () {
        if (!strong()) return;
        var e = document.createElement('script'); e.src = '/new-year-3d.js'; e.onload = function () { setTimeout(takeOff, 60); }; document.body.appendChild(e);
      }, { timeout: 1500 });
    }
    addEventListener('load', function () { setTimeout(fetch3, 200); });
    var cur = -1, dirty = true, seen = true, last = 0;
    if (document.readyState === 'complete') setTimeout(fetch3, 200);
    function target() {
      return clamp((scrollY - M.y0) / M.len);
    }
    function paint(raw) {
      // opening shot (sunrise and headline) for the first PRO of the scroll, then the rebuild
      var q = seg(raw, 0, PRO), p = clamp((raw - PRO) / (1 - PRO));
      var gone = seg(q, .12, .5); root.classList.toggle('ny-top', gone < .5); root.classList.toggle('ny-hint', gone < 1);
      [intro, play].forEach(function (e) { e.style.opacity = 1 - gone; e.style.visibility = gone >= 1 ? 'hidden' : ''; });
      intro.style.transform = 'translateY(' + -gone * 90 + 'px)';
      caps.forEach(function (e, i) { var a = CAP[i][0], b = CAP[i][1]; e.style.opacity = (i ? seg(p, a, a + .02) : seg(q, .75, 1)) * (1 - seg(p, b, b + .02)); });
      more.style.opacity = auto ? 0 : seg(q, .8, 1) * (1 - seg(p, .6, .64));
      // window: rises from below, sits centred, then grows until its frame has left the screen.
      // Only transform and opacity change, so nothing on the page is ever laid out again.
      var a = out3(seg(q, .35, 1)), z = io3(seg(p, .64, .78)), room = H - 92, vh = M.wh - 44;
      var k1 = Math.max(1, Math.min(W / M.ww, room / vh)), k0 = lerp(1, k1, z), ty = lerp(0, Math.max(0, (room - vh * k1) / 2) - M.top - 44 * k1, z) + (1 - a) * (H + 30 - M.top);
      win.style.visibility = hole.style.visibility = a > 0 ? 'visible' : 'hidden';
      win.style.opacity = seg(q, .35, .56).toFixed(3); // fades in as it rises past the chat bubble
      win.style.transform = 'translateY(' + ty.toFixed(2) + 'px)' + (k0 > 1 ? ' scale(' + k0.toFixed(4) + ')' : '');
      hole.style.transform = 'translateY(' + ((1 - a) * (H + 30 - M.top)).toFixed(2) + 'px) scale(' + (1 + z * .5).toFixed(3) + ')'; hole.style.opacity = (a * (1 - z)).toFixed(3);
      bar.style.opacity = 1 - seg(z, 0, .5);
      old.classList.toggle('falling', p > .08 && p < .42); old.style.visibility = p > .42 ? 'hidden' : '';
      for (var i = 0; i < bits.length; i++) {
        var b = bits[i], k = seg(p, b.a, b.a + .13), e = b.e.style;
        if (k >= 1) { e.visibility = 'hidden'; continue; }
        e.visibility = 'inherit';
        e.transform = k ? 'perspective(1100px) translate(' + b.dx * k * W * .5 + 'px,' + (-H * .16 * Math.sin(Math.min(1, k * 2.4) * Math.PI) * .5 + k * k * H * 1.45) + 'px) rotateX(' + b.rx * k + 'deg) rotate(' + b.rot * k + 'deg) scale(' + lerp(1, b.s, k) + ')' : '';
      }
      var st = p < .3 ? 0 : 1;
      if (st !== urlState) { urlState = st; url.innerHTML = st ? lock : '<span class="bad">Not secure</span><b>wattlebright.example/index2_FINAL.htm</b>'; }
      bp.style.opacity = seg(p, .2, .27) * (1 - seg(p, .52, .64));
      // plan first, then fill
      nbs.forEach(function (e, i) {
        e.style.setProperty('--d', out3(seg(p, .325 + i * .035, .365 + i * .035)).toFixed(3));
        e.style.setProperty('--o', (1 - seg(p, .47 + i * .025, .52 + i * .025)).toFixed(3));
        e.style.setProperty('--f', out3(seg(p, .465 + i * .028, .505 + i * .028)).toFixed(3));
      });
      words.forEach(function (e, i) { e.style.transform = 'translateY(' + (1 - out3(seg(p, .485 + i * .011, .525 + i * .011))) * 115 + '%)'; });
      cards.forEach(function (e, i) { var k = out3(seg(p, .55 + i * .016, .6 + i * .016)); e.style.opacity = k; e.style.transform = 'translateY(' + (1 - k) * 50 + 'px) rotateX(' + (1 - k) * -70 + 'deg)'; });
      cards[0].parentNode.style.backgroundColor = 'rgba(10,14,44,' + .62 * seg(p, .54, .6) + ')';
      // pointer follows the corner being drawn
      var hk = seg(p, .29, .32) * (1 - seg(p, .47, .5)); hand.style.opacity = hk;
      if (hk > 0) {
        var i2 = Math.min(3, Math.max(0, Math.floor((p - .325) / .035))), vb = view.getBoundingClientRect(), nb = nbs[i2].getBoundingClientRect(), dd = out3(seg(p, .325 + i2 * .035, .365 + i2 * .035));
        hand.style.transform = 'translate(' + (nb.left - vb.left - 7 + (nb.width + 14) * dd) + 'px,' + (nb.top - vb.top - 7 + (nb.height + 14) * dd) + 'px)';
      }
      var go = seg(p, .855, .9); nw.style.opacity = 1 - go; nw.style.transform = 'translateY(' + -go * 60 + 'px)';
      var f = out3(seg(p, .89, .945)); fin.style.opacity = f; fin.style.pointerEvents = f > .5 ? 'auto' : 'none'; fin.style.transform = 'translateY(' + (1 - f) * 50 + 'px)';
    }
    // sunrise at the top, back to midnight for the old site, then sunrise again
    function tOf(raw) { var p = clamp((raw - PRO) / (1 - PRO)); if (raw < PRO) return 1 - io3(seg(raw, .012, PRO * .92)); return lerp(0, .4, seg(p, .3, .62)) + .6 * io3(seg(p, .62, .9)); }
    var lastStill = 0, idle = 0;
    function frame(now) {
      if (!seen) return;
      requestAnimationFrame(frame);
      if (now - last < 11) return; var dt = Math.min(.05, (now - last) / 1000); last = now; // 60 a second is enough, even on 120 Hz screens
      var tg = target();
      if (cur < 0) cur = tg;
      var was = cur; cur += (tg - cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(tg - cur) < .0002) cur = tg;
      var ease = 1 - Math.exp(-dt * 1.7), on = mouse.on && !paused; mouse.sx += ((on ? mouse.x - .5 : 0) - mouse.sx) * ease; mouse.sy += ((on ? mouse.y - .5 : 0) - mouse.sy) * ease;
      var moved = dirty || was !== cur;
      if (moved) { paint(cur); dirty = false; idle = now; }
      if (paused && now - idle > 6000) return; // everything has settled: stop drawing until something changes
      if (fly && fly.frame(cur, tOf(cur), now)) return;
      // the 2D scene: 30 frames a second, drifting between the three views at the top of the page
      if (!moved && now - lastStill < 32) return; lastStill = now;
      if (!fly && !paused && cur < .015 && now - swAt > 7500) { if (swAt < 0) swAt = now; else { go(PLACES[(PLACES.indexOf(place) + 1) % 3], now); swAt = now; } }
      morph = clamp((now - swAt) / SW); if (from === place) morph = 1;
      draw(tOf(cur), now);
    }
    new ResizeObserver(function () { size(); dirty = true; }).observe(stage);
    new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !seen) { seen = true; requestAnimationFrame(frame); } seen = v; if (v) fetch3(); }).observe(stage);
    if (matchMedia('(hover:hover)').matches) stage.addEventListener('pointermove', function (e) { mouse.on = true; mouse.x = e.clientX / W; mouse.y = clamp((e.clientY - 68) / H); });
    stage.addEventListener('pointerleave', function () { mouse.on = false; });
    // keyboard users tabbing to the finale button get taken to it
    fin.addEventListener('focusin', function () { if (cur < .9) scrollTo({ top: M.y0 + M.len, behavior: 'instant' }); });
    // tapping the button plays the whole scene; any scroll, tap or key hands control back
    play.addEventListener('click', function () {
      var y0 = scrollY, y1 = M.y0 + M.len, t0 = performance.now(), id = ++auto;
      var stop = function () { auto = 0; dirty = true; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { removeEventListener(n, stop); }); };
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { addEventListener(n, stop, { passive: true }); });
      (function step(now) {
        if (auto !== id) return;
        var k = clamp((now - t0) / 13000);
        scrollTo({ top: lerp(y0, y1, k), behavior: 'instant' });
        if (k < 1) requestAnimationFrame(step); else stop();
      })(t0);
    });
    pause.addEventListener('click', function () {
      paused = !paused; label(); dirty = true;
      try { sessionStorage.setItem('ny-paused', paused ? '1' : '0'); } catch (e) {}
    });
    function label() { root.classList.toggle('ny-paused', paused); pause.lastElementChild.textContent = paused ? 'Play motion' : 'Pause motion'; }
    label();
    // "Book your free call" in the finale leaves the site: coming Back lands on the finale again
    fin.addEventListener('click', function (e) { if (e.target.closest('a[href="/book"]')) try { sessionStorage.setItem('ny-back', '1'); } catch (x) {} });
    addEventListener('pageshow', function (e) {
      var back; try { back = sessionStorage.getItem('ny-back'); sessionStorage.removeItem('ny-back'); } catch (x) {}
      var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (!back || !(e.persisted || (nav && nav.type === 'back_forward'))) return;
      var land = function () { size(); scrollTo({ top: M.y0 + M.len, behavior: 'instant' }); cur = 1; dirty = true; fin.querySelector('a[href="/book"]').focus({ preventScroll: true }); };
      land(); requestAnimationFrame(function () { requestAnimationFrame(land); });
    });
    size(); cur = target(); paint(cur); dirty = false; requestAnimationFrame(frame);
  }
  if (calm) {
    size(); draw(1, 0);
    new ResizeObserver(function () { if (size()) draw(1, 0); }).observe(stage);
  } else live();

  /* ---------------- try your name ---------------- */
  var ART = {
    plumb: '<svg class="art" viewBox="0 0 1000 600" preserveAspectRatio="xMaxYMid slice"><g fill="none" stroke-linejoin="round"><path id="P" d="M620-20V110a40 40 0 0040 40H850a40 40 0 0140 40V330a40 40 0 01-40 40H790a40 40 0 00-40 40V640" stroke="#0c1f9c" stroke-width="66"/><path d="M620-20V110a40 40 0 0040 40H850a40 40 0 0140 40V330a40 40 0 01-40 40H790a40 40 0 00-40 40V640" stroke="#fff" stroke-width="50"/><path class="flow" d="M620-20V110a40 40 0 0040 40H850a40 40 0 0140 40V330a40 40 0 01-40 40H790a40 40 0 00-40 40V640" stroke="#38c6ff" stroke-width="24" stroke-linecap="round"/></g><g fill="#ff5a1f"><rect x="582" y="60" width="76" height="26" rx="5"/><rect x="852" y="240" width="76" height="26" rx="5"/><rect x="712" y="470" width="76" height="26" rx="5"/></g></svg>',
    cafe: '<svg class="art" viewBox="0 0 1000 600" preserveAspectRatio="xMaxYMax slice"><circle cx="775" cy="360" r="255" fill="#ff7a45"/><ellipse cx="770" cy="505" rx="235" ry="34" fill="#6b0f1a"/><ellipse cx="770" cy="492" rx="235" ry="34" fill="#fff4e6"/><path d="M905 330c95-20 100 110-25 105" fill="none" stroke="#fff4e6" stroke-width="28"/><path d="M620 290h300c0 120-50 200-150 200S620 410 620 290z" fill="#fff4e6"/><ellipse cx="770" cy="290" rx="150" ry="34" fill="#6b0f1a"/><ellipse cx="770" cy="294" rx="126" ry="23" fill="#c98a5b"/><path d="M770 308c-30-10-46-24-18-26 10-1 18 5 18 5s8-6 18-5c28 2 12 16-18 26z" fill="#fff4e6"/><g fill="none" stroke="#fff4e6" stroke-width="13" stroke-linecap="round"><path class="steam" d="M730 235c-26-34 26-52 0-92"/><path class="steam" d="M800 225c-26-34 26-52 0-92"/></g></svg>',
    salon: '', gard: ''
  };
  (function () {
    var i, s = '', r = rng(9);
    for (i = 0; i < 46; i++) { var k = i / 45, y = 60 + k * 430; s += '<path d="M1040 ' + (y - 170) + 'C' + (820 + k * 60) + ' ' + (y - 220 + k * 60) + ' ' + (900 - k * 150) + ' ' + (y + 130) + ' ' + (640 - k * 90) + ' ' + (y + 60 + Math.sin(k * 5) * 40) + 'S' + (430 + k * 80) + ' ' + (560 + k * 90) + ' ' + (300 + k * 60) + ' 660" stroke="' + (i % 7 === 3 ? '#ff8f6b' : i % 3 ? '#6d3f96' : '#b79be0') + '" stroke-width="' + (3 + r() * 6).toFixed(1) + '"/>'; }
    ART.salon = '<svg class="art" viewBox="0 0 1000 600" preserveAspectRatio="xMaxYMax slice"><g class="hair" fill="none" stroke-linecap="round" opacity=".92">' + s + '</g></svg>';
    var lf = function (x, y, a, l, c) { var ribs = ''; for (var j = 2; j < 8; j++) { var yy = -l * j / 9, w = l * .26 * Math.sin(j / 9 * 3.1); ribs += 'M0 ' + yy + 'L' + w * .8 + ' ' + (yy - l * .07) + 'M0 ' + yy + 'L' + -w * .8 + ' ' + (yy - l * .07); } return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"><g class="sway"><path d="M0 0C' + l * .4 + ' ' + -l * .3 + ' ' + l * .28 + ' ' + -l * .8 + ' 0 ' + -l + 'C' + -l * .28 + ' ' + -l * .8 + ' ' + -l * .4 + ' ' + -l * .3 + ' 0 0" fill="' + c + '"/><path d="M0 0V' + -l * .94 + ribs + '" stroke="#0f3d2c" stroke-width="3" fill="none" opacity=".55"/></g></g>'; };
    ART.gard = '<svg class="art" viewBox="0 0 1000 600" preserveAspectRatio="xMaxYMax slice"><circle cx="800" cy="210" r="120" fill="#ffd9c2"/>' + lf(900, 640, 28, 420, '#2f7d4f') + lf(760, 640, -30, 400, '#256b43') + lf(960, 640, -6, 520, '#56a65a') + lf(830, 650, 2, 450, '#8cc751') + lf(690, 650, -48, 300, '#56a65a') + lf(900, 660, -24, 300, '#d8f26a') + lf(1000, 650, 10, 300, '#ff9b73') + '</svg>';
  })();
  var LOOK = {
    plumb: { n: 'Tapworks', nav: ['Repairs', 'Hot water', 'Areas'], p: 'Blocked, leaking or no hot water? Tell us what happened and get a quote.', b: 'Get a quote' },
    cafe: { n: 'Second Cup', nav: ['Menu', 'Hours', 'Find us'], p: 'Breakfast all day, cake by ten, and a table in the sun.', b: 'See the menu' },
    salon: { n: 'Loose Ends', nav: ['Colour', 'Cuts', 'Team'], p: 'Cuts and colour that still look good three weeks later.', b: 'Book a chair' },
    gard: { n: 'Fern & Co', nav: ['Design', 'Care', 'Projects'], p: 'Gardens planned for your soil, your shade and your weekends.', b: 'Plan my garden' }
  };
  var biz = $('biz'), look = 'plumb';
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function render(box) {
    var L = LOOK[look], v = el('div', 'pv t-' + look), nav = el('div', 'pv-nav'), ft = el('div', 'pv-ft'), em = el('em');
    v.innerHTML = ART[look];
    nav.appendChild(el('span', 'nm')); L.nav.forEach(function (n) { em.appendChild(el('span', '', n)); }); nav.appendChild(em);
    v.appendChild(nav); v.appendChild(el('div', 'pv-nm nm'));
    ft.appendChild(el('p', '', L.p)); ft.appendChild(el('b', '', L.b)); v.appendChild(ft);
    while (box.children.length > 1) box.removeChild(box.firstChild);
    var prev = box.firstChild; box.appendChild(v);
    if (prev) setTimeout(function () { if (prev.parentNode) prev.remove(); }, 800);
  }
  function name() {
    var t = biz.value.trim(), n = t || LOOK[look].n, lw = Math.max.apply(null, n.split(/\s+/).map(function (w) { return w.length; }));
    ['pc', 'ph'].forEach(function (id) {
      var v = $(id).lastChild; [].forEach.call(v.querySelectorAll('.nm'), function (e) { e.textContent = n; });
      v.querySelector('.pv-nm').classList.toggle('acc', /[\u0300-\u036f]/.test(n.normalize('NFD'))); v.style.setProperty('--lw', Math.max(4, lw)); v.style.setProperty('--ln', Math.max(8, n.length));
    });
    [].forEach.call(document.querySelectorAll('[data-biz]'), function (e) { e.textContent = t || 'Your business'; });
    $('countn').textContent = biz.value.length; $('count').classList.toggle('full', biz.value.length >= biz.maxLength);
    fit();
  }
  // Shrink the big name until its longest word fits the width, and all its lines fit above the text
  // below and clear of the picture. EDGE is where each picture starts, in its own 1000 x 600 units:
  // its left edge on the wide layout, its top edge on the phone layout.
  // Only a word that still can't fit at a small size is allowed to break.
  var EDGE = { plumb: [555, 0], cafe: [535, 100], salon: [530, 0], gard: [540, 85] };
  function fit() {
    ['pc', 'ph'].forEach(function (id) {
      var box = $(id), v = box.lastChild; if (!v || !box.offsetWidth) return;
      var e = v.querySelector('.pv-nm'), nav = v.querySelector('.pv-nav'), ft = v.querySelector('.pv-ft'), w = v.offsetWidth, h = v.offsetHeight, tall = h >= w;
      e.classList.remove('brk', 'tight'); e.style.fontSize = e.style.maxWidth = '';
      var ah = parseFloat(getComputedStyle(v.querySelector('.art')).height), k = Math.max(w / 1000, ah / 600), gap = w * .025;
      var floor = tall ? h - 600 * k + EDGE[look][1] * k - gap : h - parseFloat(getComputedStyle(v).paddingBottom) - ft.offsetHeight - h * .04;
      if (!tall) e.style.maxWidth = Math.min(parseFloat(getComputedStyle(e).maxWidth) / 100 * (nav.offsetWidth), w - (1000 - EDGE[look][0]) * k - e.offsetLeft - gap) + 'px';
      var px = parseFloat(getComputedStyle(e).fontSize), min = Math.max(13, w * .055);
      var over = function () { return e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > floor - (nav.offsetTop + nav.offsetHeight + (tall ? parseFloat(getComputedStyle(e).marginTop) : h * .03)); };
      if (tall && over()) e.classList.add('tight');
      for (var i = 0; i < 50 && over(); i++) { if (px <= min) e.classList.add('brk'); px *= .96; e.style.fontSize = px + 'px'; }
    });
  }
  function show(k) { look = k; render($('pc')); render($('ph')); name(); }
  biz.addEventListener('input', name);
  $('pick').addEventListener('change', function (e) { show(e.target.value); });
  show('plumb');
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe($('pc'));
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit);
  var once = function (e, fn, o) { new IntersectionObserver(function (es, ob) { if (es.some(function (x) { return x.isIntersecting; })) { ob.disconnect(); fn(); } }, o).observe(e); };
  once($('try'), function () {
    var l = el('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@900&family=Bodoni+Moda:opsz,wght@6..96,500&family=Caprasimo&family=Young+Serif&display=swap';
    document.head.appendChild(l);
  }, { rootMargin: '1200px' });

  /* ---------------- chat bubble ---------------- */
  // phones: once the scene is gone, the bubble gets its own bar (#dock) so it can't cover text
  function dock() { root.classList.toggle('ny-dock', scrollY > M.y0 + M.len + 6); }
  addEventListener('scroll', dock, { passive: true }); dock();
  // the widget only fades its closed panel out, so keep Tab and screen readers out of it here
  (function guard() {
    var p = document.getElementById('xw-panel');
    if (!p) { if ('MutationObserver' in window) { var w = new MutationObserver(function () { if (document.getElementById('xw-panel')) { w.disconnect(); guard(); } }); w.observe(document.body, { childList: true }); } return; }
    var sync = function () { var open = p.classList.contains('xw-open'); if (p.inert === open) p.inert = !open; p.style.visibility = open ? '' : 'hidden'; };
    new MutationObserver(sync).observe(p, { attributes: true, attributeFilter: ['class'] }); sync();
  })();

  /* ---------------- offer ---------------- */
  [].forEach.call(document.querySelectorAll('[data-see]'), function (e) { once(e, function () { e.classList.add('in'); }, { threshold: .45 }); });
  // Offer window: 28 Dec 2026 to 18 Feb 2027, counted in Sydney dates
  var day = 864e5, start = Date.UTC(2026, 11, 28), end = Date.UTC(2027, 1, 18), today;
  try { var f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date()).split('-'); today = Date.UTC(+f[0], f[1] - 1, +f[2]); } catch (e) { today = Date.now(); }
  var html = '';
  for (var d = start; d <= end; d += day) html += '<i class="' + (d < today ? 'past' : d - today < day ? 'now' : '') + '"></i>';
  $('strip').innerHTML = html;
  var left = Math.round((end - today) / day);
  if (left > 1) $('left').textContent = left + ' days left to enquire. Both bonuses end 18 February 2027.';
  else if (left === 1) $('left').textContent = 'One day left to enquire. Both bonuses end tomorrow.';
  else if (left === 0) $('left').textContent = 'Last day to enquire. Both bonuses end today.';
  else $('left').textContent = 'The bonuses ended on 18 February 2027.';
})();
