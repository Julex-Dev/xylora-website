/* /new-year: the scroll-built sample site, the "try your name" previews and the
   offer visuals. Without this file (or with reduced motion) the page is static. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  var KEYS = [
    ['#070b26', '#0f1a48', '#1d2f6e', '#2f4a8c', '#2a4180', '#080c20'],
    ['#141d58', '#3b3c8c', '#96599a', '#f0947f', '#5a5fa6', '#0e1330'],
    ['#1d3690', '#4a4eac', '#d56f8c', '#ffc583', '#7d78b8', '#101a30']
  ].map(function (k) { return k.map(hex); });
  function mix(i, t) {
    var s = t * 2, k = Math.min(1, Math.floor(s)), f = s - k, a = KEYS[k][i], b = KEYS[k + 1][i];
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
  }
  var rgb = function (c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; };
  var blend = function (a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };

  var stars, ridges, houses, trees, sprigs, N = 6, mouse = { x: .5, y: .5, sx: 0, on: false };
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

  function draw(t, time) {
    var g = cx.createLinearGradient(0, 0, 0, H * .8), i;
    g.addColorStop(0, rgb(mix(0, t))); g.addColorStop(.38, rgb(mix(1, t))); g.addColorStop(.7, rgb(mix(2, t))); g.addColorStop(.92, rgb(mix(3, t)));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    var night = 1 - seg(t, .2, .62);
    if (night > 0) for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      cx.fillStyle = 'rgba(255,255,255,' + night * (.5 + .4 * Math.sin(time * .0012 + s[3])) + ')';
      cx.fillRect(s[0] - mouse.sx * 6, s[1], s[2], s[2]);
    }
    var up = seg(t, .5, 1), sx = W * (W > 700 ? .93 : .8), R = Math.min(W, H) * .085, sy = lerp(H * .72, H * (W > 700 ? .5 : .535), out3(up));
    if (up > 0) {
      g = cx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * .55);
      g.addColorStop(0, 'rgba(255,226,150,' + .85 * up + ')'); g.addColorStop(.2, 'rgba(255,170,110,' + .42 * up + ')'); g.addColorStop(1, 'rgba(255,150,110,0)');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#fff3c9'; cx.beginPath(); cx.arc(sx, sy, R, 0, 7); cx.fill();
    }
    var far = mix(4, t), near = mix(5, t), haze = mix(3, t);
    for (var l = 0; l < N; l++) {
      var q = ridges[l], d = l / (N - 1), c = blend(far, near, Math.pow(d, .8));
      cx.save(); cx.translate(-mouse.sx * (4 + l * 6), 0);
      g = cx.createLinearGradient(0, q.min, 0, q.min + H * .3);
      g.addColorStop(0, rgb(c)); g.addColorStop(1, rgb(blend(c, l === N - 1 ? [13, 15, 14] : haze, l === N - 1 ? 1 : .34 * (1 - d))));
      cx.fillStyle = g; cx.fill(q.p);
      if (up > 0 && l < 5) { cx.strokeStyle = 'rgba(255,206,140,' + up * (.42 - d * .34) + ')'; cx.lineWidth = 1.4; cx.stroke(q.top); }
      for (i = 0; i < houses.length; i++) {
        var h = houses[i]; if (h.l !== l) continue;
        var lit = t > .02 + h.at * .42 ? 1 : 0;
        if (mouse.on && Math.abs(h.x - mouse.x * W) < 90 && Math.abs(h.y - mouse.y * H) < 90) h.hit = 1;
        h.on += ((lit || h.hit ? 1 : 0) - h.on) * .12;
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
      if (l < 4) {
        cx.globalAlpha = .1 + .2 * t;
        for (i = 0; i < 3; i++) {
          var mw = W * .85, mx = ((time * .006 * (1 + l * .3) + i * W * .6 + l * 170) % (W + mw)) - mw;
          cx.drawImage(mistC, mx, q.base - H * .055, mw, H * .1);
        }
        cx.globalAlpha = 1;
      }
    }
    cx.save(); cx.translate(-mouse.sx * 46, 0);
    cx.strokeStyle = cx.fillStyle = '#0b0f14'; cx.lineCap = 'round';
    trees.forEach(function (tr) {
      tr.limbs.forEach(function (b) { cx.lineWidth = b[4]; cx.beginPath(); cx.moveTo(b[0], b[1]); cx.lineTo(b[2], b[3]); cx.stroke(); });
      cx.beginPath(); tr.tufts.forEach(function (b) { cx.moveTo(b[0] + b[2], b[1]); cx.ellipse(b[0], b[1], b[2] * 1.3, b[2] * .72, 0, 0, 7); }); cx.fill();
    });
    cx.restore();
    var bl = root.classList.contains('ny-live') ? seg(t, .62, 1) : 0;
    if (bl > 0) {
      cx.save(); cx.translate(-mouse.sx * 70, (1 - out3(seg(t, .55, .85))) * H * .4);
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

  /* ---------------- scroll-built site ---------------- */
  var scene = $('scene'), stage = $('stage'), win = $('win'), view = $('view'), intro = $('intro'), fin = $('finale'), old = $('old'), hand = $('hand'), url = $('url');
  var bar = win.querySelector('.bar'), bp = win.querySelector('.bp'), nw = win.querySelector('.new');
  var nbs = [].slice.call(win.querySelectorAll('.nb')), words = [].slice.call(win.querySelectorAll('.n-head .w>span')), cards = [].slice.call(win.querySelectorAll('.n-card'));
  var lock = url.innerHTML, bits = [], urlState = 1, PRO = .13;
  var play = $('play'), more = $('more'), caps = [].slice.call($('cap').children), CAP = [[-.05, .1], [.12, .29], [.31, .455], [.475, .63]], auto = 0;

  function size() {
    var b = stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, b.width < 800 ? 2 : 1.6);
    if (Math.abs(b.width - W) < 1 && Math.abs(b.height - H) < 1) return false;
    W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build(); return true;
  }

  function live() {
    root.classList.add('ny-live');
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
    var cur = -1, dirty = true, seen = true, last = 0;
    function target() {
      var b = scene.getBoundingClientRect(), t = parseFloat(getComputedStyle(stage).top) || 0;
      return clamp((t - b.top) / (b.height - H));
    }
    function paint(raw) {
      // opening shot (sunrise and headline) for the first PRO of the scroll, then the rebuild
      var q = seg(raw, 0, PRO), p = clamp((raw - PRO) / (1 - PRO));
      var gone = seg(q, .12, .5);
      [intro, play].forEach(function (e) { e.style.opacity = 1 - gone; e.style.visibility = gone >= 1 ? 'hidden' : ''; });
      intro.style.transform = 'translateY(' + -gone * 90 + 'px)';
      caps.forEach(function (e, i) { var a = CAP[i][0], b = CAP[i][1]; e.style.opacity = (i ? seg(p, a, a + .02) : seg(q, .75, 1)) * (1 - seg(p, b, b + .02)); });
      more.style.opacity = auto ? 0 : seg(q, .8, 1) * (1 - seg(p, .6, .64));
      // window: rises from below, sits centred, then becomes the whole screen
      var a = out3(seg(q, .35, 1)), z = io3(seg(p, .64, .78)), m = W < 760;
      var mx = m ? 12 : Math.max(24, (W - 1240) / 2);
      var L = lerp(mx, 0, z), T = lerp(lerp(H + 30, 76, a), 0, z);
      var B = lerp(lerp(54 - H, 54, a), 0, z), bh = lerp(44, 0, z);
      win.style.left = win.style.right = L + 'px'; win.style.top = T + 'px'; win.style.bottom = B + 'px';
      win.style.setProperty('--dim', (.74 * a * (1 - z)).toFixed(3));
      win.style.borderRadius = lerp(14, 0, z) + 'px';
      bar.style.height = bh + 'px'; view.style.top = bh + 'px'; bar.style.opacity = 1 - z;
      for (var i = 0; i < bits.length; i++) {
        var b = bits[i], k = seg(p, b.a, b.a + .13), e = b.e.style;
        if (k >= 1) { e.visibility = 'hidden'; continue; }
        e.visibility = '';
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
      var f = out3(seg(p, .89, .945)); fin.style.opacity = f; fin.style.visibility = f > .01 ? 'visible' : 'hidden'; fin.style.transform = 'translateY(' + (1 - f) * 50 + 'px)';
    }
    // sunrise at the top, back to midnight for the old site, then sunrise again
    function tOf(raw) { var p = clamp((raw - PRO) / (1 - PRO)); if (raw < PRO) return 1 - io3(seg(raw, .012, PRO * .92)); return lerp(0, .4, seg(p, .3, .62)) + .6 * io3(seg(p, .62, .9)); }
    function frame(now) {
      if (!seen) return;
      requestAnimationFrame(frame);
      if (now - last < 15) return; last = now;
      var tg = target();
      if (cur < 0) cur = tg;
      var was = cur; cur += (tg - cur) * .16; if (Math.abs(tg - cur) < .0002) cur = tg;
      mouse.sx += ((mouse.on ? mouse.x - .5 : 0) - mouse.sx) * .06;
      if (dirty || was !== cur) { paint(cur); dirty = false; }
      draw(tOf(cur), now);
    }
    new ResizeObserver(function () { size(); dirty = true; }).observe(stage);
    new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !seen) { seen = true; requestAnimationFrame(frame); } seen = v; }).observe(stage);
    if (matchMedia('(hover:hover)').matches) stage.addEventListener('pointermove', function (e) { var b = stage.getBoundingClientRect(); mouse.on = true; mouse.x = (e.clientX - b.left) / W; mouse.y = (e.clientY - b.top) / H; });
    // keyboard users tabbing to the finale button get taken to it
    fin.addEventListener('focusin', function () { if (cur < .9) scrollTo(0, scene.offsetTop + scene.offsetHeight); });
    // tapping the button plays the whole scene; any scroll, tap or key hands control back
    play.addEventListener('click', function () {
      var y0 = scrollY, y1 = scene.getBoundingClientRect().top + scrollY + scene.offsetHeight - H - (parseFloat(getComputedStyle(stage).top) || 0), t0 = performance.now(), id = ++auto;
      var stop = function () { auto = 0; dirty = true; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { removeEventListener(n, stop); }); };
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { addEventListener(n, stop, { passive: true }); });
      (function step(now) {
        if (auto !== id) return;
        var k = clamp((now - t0) / 13000);
        scrollTo({ top: lerp(y0, y1, k), behavior: 'instant' });
        if (k < 1) requestAnimationFrame(step); else stop();
      })(t0);
    });
    size(); requestAnimationFrame(frame);
  }
  if (calm || !('ResizeObserver' in window)) {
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
      v.style.setProperty('--lw', Math.max(4, lw)); v.style.setProperty('--ln', Math.max(8, n.length));
    });
    document.querySelector('[data-biz]').textContent = t || 'Your business';
  }
  function show(k) { look = k; render($('pc')); render($('ph')); name(); }
  biz.addEventListener('input', name);
  $('pick').addEventListener('change', function (e) { show(e.target.value); });
  show('plumb');
  var once = function (e, fn, o) { new IntersectionObserver(function (es, ob) { if (es.some(function (x) { return x.isIntersecting; })) { ob.disconnect(); fn(); } }, o).observe(e); };
  once($('try'), function () {
    var l = el('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@900&family=Bodoni+Moda:opsz,wght@6..96,500&family=Caprasimo&family=Young+Serif&display=swap';
    document.head.appendChild(l);
  }, { rootMargin: '1200px' });

  /* ---------------- offer ---------------- */
  [].forEach.call(document.querySelectorAll('[data-see]'), function (e) { once(e, function () { e.classList.add('in'); }, { threshold: .45 }); });
  var ticks = '';
  for (var i = 0; i < 60; i++) ticks += '<path d="M170 ' + (i % 5 ? 18 : 8) + 'V44" transform="rotate(' + i * 6 + ' 170 170)" stroke="#fff" stroke-opacity=".2" stroke-width="' + (i % 5 ? 4 : 7) + '" stroke-linecap="round"/>';
  $('ticks').innerHTML = ticks;
  var tk = $('ticks').children, dial = $('dial'), wait = false;
  function wind() {
    wait = false;
    var b = dial.getBoundingClientRect(), k = calm ? .7 : clamp((innerHeight - b.top) / (innerHeight + b.height)), m = -k * 900 + 60;
    if (b.bottom < -50 || b.top > innerHeight + 50) return;
    $('mh').setAttribute('transform', 'rotate(' + m + ' 170 170)'); $('hh').setAttribute('transform', 'rotate(' + (m / 12 - 50) + ' 170 170)');
    for (var i = 0; i < 60; i++) { var on = 60 - i <= k * 66; tk[i].setAttribute('stroke', on ? '#00B37E' : '#fff'); tk[i].setAttribute('stroke-opacity', on ? 1 : .2); }
  }
  addEventListener('scroll', function () { if (!wait) { wait = true; requestAnimationFrame(wind); } }, { passive: true }); wind();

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
