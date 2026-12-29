/* /new-year: the drone flight. One continuous 3D world, west to east, drawn with
   plain WebGL2 (no library): Blue Mountains valley, Nepean and suburbs, Parramatta,
   Parramatta River, Harbour Bridge, sunrise. Loaded by new-year.js once the page is
   up; if it can't run, the page keeps its 2D scene.
   World units are roughly 1.4 m. "d" is distance flown, which is -z. */
(function () {
  'use strict';
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ss = function (a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* ---------- the land ---------- */
  var tab = (function () { var r = rng(4242), a = new Float32Array(65536); for (var i = 0; i < a.length; i++) a[i] = r(); return a; })();
  function vn(x, y) {
    var i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    var A = tab[(i & 255) + (j & 255) * 256], B = tab[(i + 1 & 255) + (j & 255) * 256], C = tab[(i & 255) + (j + 1 & 255) * 256], D = tab[(i + 1 & 255) + (j + 1 & 255) * 256];
    return lerp(lerp(A, B, f), lerp(C, D, f), g);
  }
  function fbm(x, y) { return vn(x, y) * .55 + vn(x * 2.1 + 7, y * 2.1 + 3) * .28 + vn(x * 4.3 + 1, y * 4.3 + 9) * .17; }
  function curve(pts, v) { // smooth interpolation through [d, value] points
    if (v <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (v < pts[i][0]) {
      var p0 = pts[Math.max(0, i - 2)], p1 = pts[i - 1], p2 = pts[i], p3 = pts[Math.min(pts.length - 1, i + 1)], h = p2[0] - p1[0], t = (v - p1[0]) / h;
      var m1 = (p2[1] - p0[1]) / Math.max(1, p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / Math.max(1, p3[0] - p1[0]) * h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
    }
    return pts[pts.length - 1][1];
  }
  var PX = [[-300, 0], [100, 0], [420, 34], [700, -62], [960, 58], [1240, 0], [1560, -34], [1840, 26], [2080, 0], [2330, -20], [2700, 14], [3000, 0], [5000, 0]];
  var PY = [[-300, 128], [60, 122], [430, 104], [760, 84], [1000, 98], [1210, 128], [1480, 96], [1800, 74], [2060, 80], [2300, 88], [2640, 62], [3020, 46], [3330, 34], [3500, 21], [3680, 34], [4000, 60]];
  var TIP = [[0, -.065], [500, -.05], [1150, -.01], [1500, .02], [2000, -.02], [2700, -.045], [3050, -.115], [3500, -.05], [4000, -.02]];
  // The camera follows heavily blurred versions of those curves, so there is never a kink
  // in position, heading or bank for the eye to catch.
  function soft(pts, sigma) {
    var n = 700, st = 8, d0 = -400, raw = new Float64Array(n), i, k; for (i = 0; i < n; i++) raw[i] = curve(pts, d0 + i * st);
    for (var pass = 0; pass < 3; pass++) { var w = Math.max(1, Math.round(sigma / st)), out = new Float64Array(n); for (i = 0; i < n; i++) { var a = 0, c = 0; for (k = -w; k <= w; k++) { a += raw[clamp(i + k, 0, n - 1)]; c++; } out[i] = a / c; } raw = out; }
    return function (d) { var u = clamp((d - d0) / st, 1, n - 3), j = Math.floor(u), t = u - j, A = raw[j - 1], B = raw[j], C = raw[j + 1], D = raw[j + 2]; return ((1 - t) * (1 - t) * (1 - t) * A + (3 * t * t * t - 6 * t * t + 4) * B + (-3 * t * t * t + 3 * t * t + 3 * t + 1) * C + t * t * t * D) / 6; };
  }
  var pathX = soft(PX, 125), pathY = soft(PY, 120), tipAt = soft(TIP, 150);
  var BR = 3500, HALF = 180; // bridge position and half span
  function water(d) { return curve([[2230, -30], [2420, 14], [2750, 52], [3050, 118], [3300, 168], [3560, 176], [3700, 250], [4000, 420], [4400, 620], [5000, 900]], d); }
  function land(x, d) {
    var m = 1 - ss(1130, 1360, d), y = 3 + fbm(x * .008, d * .008) * 7;
    if (d > 1360) y *= 1 - .4 * ss(1360, 1500, d);
    if (m > 0) {
      var r = Math.abs(x - pathX(d) * .8), wob = (fbm(x * .0062 + 20, d * .0062) - .5) * 190;
      var e = r + wob * ss(40, 130, r), pl = 158 + 58 * fbm(x * .004 + 5, d * .004 + 2);
      var h = 6 + 5 * fbm(x * .03, d * .03);
      h += 58 * ss(48, 150, e);                       // forested talus
      h += (pl * .46) * ss(150, 163, e);              // lower cliff
      h += 12 * ss(163, 205, e);
      h += (pl * .5) * ss(205, 217, e);               // upper cliff
      h += (fbm(x * .02, d * .02) - .5) * 26 * ss(217, 300, e);
      y = lerp(y, h, m);
      y += 34 * Math.exp(-Math.pow((d - 1190) / 90, 2)) * (1 - ss(150, 220, r)) * .9; // last ridge before the plain
    }
    var rv = 1470 + 34 * Math.sin(x * .0072) + 14 * Math.sin(x * .021); // Nepean
    y -= 16 * (1 - ss(16, 34, Math.abs(d - rv)));
    if (d > 2200) {
      var w = water(d) + 26 * (fbm(x > 0 ? 3 : 8, d * .012) - .5) * ss(2400, 2700, d) * (1 - ss(3330, 3400, d) + ss(3620, 3700, d)), a = Math.abs(x - pathX(d) * (d < 3000 ? 1 : 0));
      if (x < 0 || d > 3950) y += 26 * ss(w, w + 170, a) * ss(2700, 3200, d) * fbm(x * .01, d * .01) * 1.6;
      y = lerp(-14, y, ss(w - 9, w + 7, a));
      if (d > 4000) y = lerp(y, 4 + 40 * fbm(x * .006, d * .006), ss(w + 10, w + 200, a));
    }
    return y;
  }

  /* ---------- geometry helpers ---------- */
  function Geo() { this.p = []; this.n = []; this.c = []; }
  Geo.prototype.tri = function (a, b, c, col) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    for (var i = 0; i < 3; i++) { this.p.push.apply(this.p, [a, b, c][i]); this.n.push(nx / l, ny / l, nz / l); this.c.push(col[0], col[1], col[2], col[3] || 0); }
  };
  Geo.prototype.quad = function (a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); };
  Geo.prototype.box = function (x0, y0, z0, x1, y1, z1, col, topScale) {
    var k = topScale == null ? 1 : topScale, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, f = function (x, c) { return c + (x - c) * k; };
    var A = [x0, y0, z1], B = [x1, y0, z1], C = [x1, y0, z0], D = [x0, y0, z0], E = [f(x0, cx), y1, f(z1, cz)], F = [f(x1, cx), y1, f(z1, cz)], G = [f(x1, cx), y1, f(z0, cz)], I = [f(x0, cx), y1, f(z0, cz)];
    this.quad(A, B, F, E, col); this.quad(B, C, G, F, col); this.quad(C, D, I, G, col); this.quad(D, A, E, I, col); this.quad(E, F, G, I, col); this.quad(D, C, B, A, col);
  };
  Geo.prototype.beam = function (a, b, w, col) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    var ux, uy, uz; if (Math.abs(dz) > .9) { ux = 1; uy = 0; uz = 0; } else { ux = -dy; uy = dx; uz = 0; var m = Math.hypot(ux, uy); ux /= m; uy /= m; }
    var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, h = w / 2;
    var P = function (o, s, t) { return [o[0] + (ux * s + vx * t) * h, o[1] + (uy * s + vy * t) * h, o[2] + (uz * s + vz * t) * h]; };
    var c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (var i = 0; i < 4; i++) { var j = (i + 1) % 4; this.quad(P(a, c[i][0], c[i][1]), P(a, c[j][0], c[j][1]), P(b, c[j][0], c[j][1]), P(b, c[i][0], c[i][1]), col); }
  };
  Geo.prototype.lathe = function (cx, cz, prof, seg, col, jit) {
    var ring = function (q, i) { var a = (i % seg) / seg * Math.PI * 2, r = q[1] * (jit ? 1 + jit * (tab[((i % seg) * 37 + Math.floor(q[0]) * 11) & 65535] - .5) : 1); return [cx + Math.cos(a) * r, q[0], cz - Math.sin(a) * r]; };
    for (var k = 1; k < prof.length; k++) for (var i = 0; i < seg; i++) this.quad(ring(prof[k - 1], i), ring(prof[k - 1], i + 1), ring(prof[k], i + 1), ring(prof[k], i), prof[k][2] || col);
  };

  /* ---------- shaders ---------- */
  var COMMON = 'precision highp float;uniform vec3 cam,sun,cTop,cUp,cLow,cHor,cFar,cNear;uniform float T,day,time;' +
    'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}' +
    'vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(cHor,cLow,smoothstep(0.,.11,y));c=mix(c,cUp,smoothstep(.09,.31,y));c=mix(c,cTop,smoothstep(.28,.72,y));' +
    'float s=max(dot(d,sun),0.);return c+day*(vec3(.75,.32,.12)*pow(s,7.)*.17+vec3(1.,.74,.46)*pow(s,60.)*.20);}' +
    'vec3 air(vec3 c,vec3 w){vec3 v=w-cam;float r=length(v);vec3 d=v/r;vec3 hz=sky(normalize(vec3(d.x,.012,d.z)));' +
    'float f=1.-exp(-pow(r*.00098,1.35));float m=.5*exp(-max(w.y-2.,0.)/26.)*(1.-exp(-r*.0032));' +
    'c=mix(c,mix(cFar,hz,mix(.22,.95,pow(max(dot(d,sun),0.),9.))),clamp(1.-(1.-f)*(1.-m),0.,1.));return c;}' +
    'vec3 lit(vec3 a,vec3 n,vec3 w){vec3 v=normalize(cam-w);vec3 am=mix(vec3(.085,.11,.27),vec3(.40,.40,.66),day)*(.72+.34*n.y);' +
    'float l=max(dot(n,normalize(sun+vec3(0,.22,0))),0.);vec3 c=a*(am+vec3(1.55,.86,.46)*day*l);' +
    'c+=day*vec3(1.,.55,.28)*pow(1.-max(dot(n,v),0.),3.)*max(dot(-v,sun),0.)*.34;return c;}';
  var FS = function (body, decl) { return '#version 300 es\n' + COMMON + 'in vec3 vW;out vec4 o;' + (decl || '') + 'void main(){' + body + '}'; };
  var VS = function (body, decl) { return '#version 300 es\nprecision highp float;uniform mat4 VP;uniform vec3 cam;uniform float time,T,day;out vec3 vW;' + (decl || '') + 'void main(){' + body + '}'; };

  var SRC = {
    sky: ['#version 300 es\nprecision highp float;in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,1.,1.);}',
      '#version 300 es\n' + COMMON + 'in vec2 q;out vec4 o;uniform vec3 R,U,F;uniform vec2 tn;' +
      'void main(){vec3 d=normalize(F+R*q.x*tn.x+U*q.y*tn.y);vec3 c=sky(d);float e=max(d.y,0.);' +
      // long flat dawn clouds
      'vec2 p=vec2(atan(d.x,-d.z)*2.6,e*17.);float k=vn(p*vec2(1.,1.)+vec2(time*.012,0.))*.6+vn(p*vec2(2.6,1.7)+4.)*.4;' +
      'float b=smoothstep(.56,.72,k)*smoothstep(.02,.07,e)*(1.-smoothstep(.2,.42,e));float s=max(dot(d,sun),0.);' +
      'c=mix(c,mix(cUp*1.12,vec3(1.,.70,.52),day*(.25+.6*pow(s,5.))),b*.55);' +
      'vec2 g=floor(d.xy/max(-d.z,.2)*170.);float st=step(.9925,h1(g+3.))*(1.-day)*smoothstep(.05,.3,e);c+=st*(.55+.45*sin(time*2.+h1(g)*40.))*.85;' +
      'float an=acos(clamp(dot(d,sun),-1.,1.));c+=day*vec3(.5,.36,.2)*exp(-an*13.)*.4;c=mix(c,vec3(1.,.985,.90),(1.-smoothstep(.0385,.0405,an))*smoothstep(-.012,.0,d.y)*step(.01,day));' +
      'o=vec4(c,1.);}'],
    land: [VS('vW=p;gl_Position=VP*vec4(p,1.);', 'in vec3 p;'),
      FS('vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float d=-vW.z,r=length(vW-cam);float nz=vn(vW.xz*.06),fz=vn(vW.xz*.4);' +
        'float mt=1.-smoothstep(1180.,1380.,d);' +
        // sandstone cliffs with bedding, blue gum forest on the slopes
        'float bed=vn(vec2(vW.y*.22+vn(vW.xz*.02)*2.,3.));vec3 rock=mix(vec3(.62,.38,.25),vec3(.93,.68,.45),bed);rock=mix(rock,vec3(.42,.33,.34),smoothstep(.62,.8,vn(vec2(vW.x*.09+vW.z*.09,vW.y*.03))));' +
        'vec3 bush=mix(vec3(.10,.24,.22),vec3(.19,.36,.25),nz)*(.78+.4*fz);float cl=smoothstep(.74,.52,n.y);' +
        'vec3 a=mix(bush,rock,cl*mt);' +
        // suburbs: blocks, streets, parks
        'float sb=smoothstep(1500.,1560.,d)*(1.-smoothstep(3050.,3200.,d))*(1.-mt);float park=smoothstep(.66,.71,vn(vW.xz*.0085+7.));' +
        'vec3 gr=mix(vec3(.30,.36,.24),vec3(.40,.40,.27),fz);gr=mix(gr,vec3(.17,.33,.22),park);' +
        'float aa=clamp(r*.0016,.15,3.);float sx=abs(mod(vW.x+31.,62.)-31.),sz=abs(mod(d+42.,84.)-42.);' +
        'float rd=max(1.-smoothstep(3.6-aa,3.6+aa,sx),1.-smoothstep(3.2-aa,3.2+aa,sz))*(1.-park);float mw=1.-smoothstep(11.,12.5,abs(vW.x-94.));' +
        'gr=mix(gr,vec3(.27,.27,.32),max(rd,mw));a=mix(a,gr,sb);' +
        'float ct=smoothstep(3180.,3230.,d)*step(0.,vW.x);a=mix(a,vec3(.33,.34,.38),ct*(1.-smoothstep(3900.,4000.,d)));' +
        'if(vW.y<1.2&&d>1360.)a=mix(a,vec3(.72,.60,.45),.75);' +
        'vec3 c=lit(a,n,vW);' +
        // pools of streetlight
        'float lg=(1.-day*.75)*smoothstep(.02,.22,T);vec2 lp=vec2(mod(vW.x+31.,62.)-31.,mod(d,28.)-14.);c+=vec3(1.,.62,.26)*exp(-dot(lp,lp)*.011)*lg*sb*(1.-park)*.62;' +
        'o=vec4(air(c,vW),1.);')],
    water: [VS('vW=p;gl_Position=VP*vec4(p,1.);', 'in vec3 p;'),
      FS('vec3 v=vW-cam;float r=length(v);v/=r;float k=1./(1.+r*.004);vec2 q=vW.xz;' +
        'float a=vn(q*vec2(.09,.22)+vec2(time*.35,time*.6)),b=vn(q*vec2(.31,.7)-vec2(time*.7,time*.5)),e=vn(q*.03+time*.1);' +
        'vec3 n=normalize(vec3((a-.5)*.14+(b-.5)*.10*k,1.,(b-.5)*.20*k+(a-.5)*.16+(e-.5)*.05));vec3 f=reflect(v,n);f.y=abs(f.y);' +
        'float fr=pow(1.-max(dot(-v,n),0.),4.);vec3 c=mix(mix(cNear*1.15,cUp*.42,.35+.3*day),sky(f)*.93,.22+.74*fr);' +
        'float g=pow(max(dot(f,normalize(vec3(sun.x,max(sun.y,.03),sun.z))),0.),170.);c+=vec3(1.,.78,.48)*g*day*1.5;' +
        'c+=vec3(1.,.70,.36)*(1.-day)*smoothstep(.02,.2,T)*pow(b,6.)*smoothstep(90.,330.,abs(vW.x))*.5;' +
        'o=vec4(air(c,vW+vec3(0,14.,0)),1.);')],
    tree: [VS('float s=i.w*(1.-smoothstep(lod*.72,lod*.98,length(i.xyz-cam)));float sd=fract(i.x*.137+i.z*.071);vec3 q=p;q.xz*=.9+.35*sd;vec3 w=i.xyz+vec3(q.x*s,(q.y+.72)*s*(.8+.5*sd),q.z*s);w.x+=sin(time*.9+i.x)*.02*s*(q.y+1.);vW=w;vS=sd;vY=q.y;gl_Position=VP*vec4(w,1.);', 'uniform float lod;in vec3 p;in vec4 i;flat out float vS;out float vY;'),
      FS('vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));vec3 a=mix(vec3(.09,.23,.21),vec3(.24,.42,.26),vS);a=mix(a,vec3(.90,.66,.13),step(.972,vS)*.85);a*=.72+.4*(vY*.5+.5);o=vec4(air(lit(a,n,vW),vW),1.);', 'flat in float vS;in float vY;')],
    house: [VS('float c=cos(i.w),s=sin(i.w);vec3 q=p.xyz*(1.-smoothstep(1080.,1330.,length(i.xyz-cam)));float sd=fract(i.x*.731+i.z*.417);q.x*=.85+.4*sd;q.xz=mat2(c,s,-s,c)*q.xz;vec3 w=q+i.xyz;vW=w;vL=p;vK=k;vS=sd;gl_Position=VP*vec4(w,1.);', 'in vec3 p;in float k;in vec4 i;out vec3 vL;out float vK;flat out float vS;'),
      FS('vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float h=fract(vS*17.3);' +
        'vec3 roof=h<.34?vec3(.62,.30,.22):h<.6?vec3(.36,.37,.44):h<.82?vec3(.50,.40,.36):vec3(.68,.66,.66);vec3 wall=mix(vec3(.72,.58,.48),vec3(.86,.83,.80),fract(vS*7.7));vec3 a=vK>.5?roof:wall;' +
        'if(vK>.5&&fract(vS*31.)<.42&&abs(vL.x)<2.6&&abs(vL.z)>1.1&&abs(vL.z)<3.4&&vL.z>0.)a=vec3(.09,.14,.32);' +
        'vec3 c=lit(a,n,vW);if(vK<.5){vec2 u=abs(vec2(abs(abs(vL.x)>4.3?vL.z:vL.x)-2.2,vL.y-2.5));float on=step(fract(vS*53.),.8)*smoothstep(.0,.05,T-fract(vS*11.)*.3);' +
        'float w=step(u.x,.95)*step(u.y,.8);c=mix(c,mix(vec3(.12,.14,.22),vec3(1.,.77,.40)*1.15,on*(1.-day*.35)),w);}' +
        'o=vec4(air(c,vW),1.);', 'in vec3 vL;in float vK;flat in float vS;')],
    tower: [VS('vec3 w=i.xyz+p*j.xyz;vW=w;vP=p*j.xyz;vN=n;vS=j.w;gl_Position=VP*vec4(w,1.);', 'in vec3 p;in vec3 n;in vec4 i;in vec4 j;out vec3 vP;flat out vec3 vN;flat out float vS;'),
      FS('vec3 v=normalize(vW-cam);vec3 n=vN;float sd=vS;vec3 glass=mix(vec3(.17,.24,.40),vec3(.36,.33,.44),fract(sd*5.));vec3 a=mix(glass,vec3(.60,.50,.46),step(.66,sd));' +
        'vec3 c=lit(a,n,vW);if(abs(n.y)<.5){vec3 rf=reflect(v,n);rf.y=abs(rf.y);c=mix(c,sky(normalize(rf)),step(sd,.66)*.34);' +
        'vec2 g=vec2(abs(n.x)>.5?vP.z:vP.x,vP.y)/vec2(2.7+1.3*fract(sd*9.),3.5);vec2 id=floor(g),f=fract(g);vec2 fw=fwidth(g);float bl=clamp(max(fw.x,fw.y)*1.6-.35,0.,1.);' +
        'float w=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.80);float r=h1(id+sd*71.+floor(n.xz*9.+.5));float on=step(r,.46)*smoothstep(0.,.05,T-fract(r*37.)*.34);' +
        'vec3 win=mix(c*.72,vec3(1.,.80,.47)*(.75+.5*fract(r*91.)),on*(1.-day*.52));c=mix(mix(c,win,w),mix(c,vec3(.95,.72,.42),.26*(1.-day*.6)*smoothstep(.0,.3,T)),bl);}' +
        'else c*=.9;o=vec4(air(c,vW),1.);', 'in vec3 vP;flat in vec3 vN;flat in float vS;')],
    mesh: [VS('vec3 q=p;q.xz=mat2(mv.w,sqrt(1.-mv.w*mv.w),-sqrt(1.-mv.w*mv.w),mv.w)*q.xz;vW=q+mv.xyz;vN=n;vC=c;gl_Position=VP*vec4(vW,1.);', 'uniform vec4 mv;in vec3 p;in vec3 n;in vec4 c;out vec3 vN;out vec4 vC;'),
      FS('vec3 a=vC.rgb;if(vC.a<-.5){float b=vn(vec2(vW.y*.26,vW.x*.02));a=mix(vec3(.60,.37,.25),vec3(.95,.70,.47),b)*(.86+.28*vn(vW.xy*vec2(.5,.09)));}vec3 c=lit(a,normalize(vN),vW);c=mix(c,vC.rgb*1.2,clamp(vC.a,0.,1.)*(1.-day*.35)*smoothstep(0.,.1,T));o=vec4(air(c,vW),1.);', 'in vec3 vN;in vec4 vC;')],
    lamp: ['#version 300 es\nprecision highp float;uniform mat4 VP;uniform vec3 cam;uniform float time,T,day,px;in vec3 a;in vec3 b;in vec4 k;in vec4 c;out vec4 vC;' +
      'void main(){vec3 w=mix(a,b,fract(k.x+time*k.y));float r=length(w-cam);gl_Position=VP*vec4(w,1.);float s=k.z*px/r;gl_PointSize=clamp(s,1.6,46.);' +
      'float on=smoothstep(0.,.05,T-k.w*.3)*(1.-day*c.a);vC=vec4(c.rgb,on*exp(-r*.0009)*min(1.,.35+s*.4));}',
      '#version 300 es\nprecision highp float;in vec4 vC;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;float g=exp(-d*d*4.5)+smoothstep(.42,.2,d);o=vec4(vC.rgb*g*vC.a*(1.-smoothstep(.8,1.,d)),1.);}'],
    mist: ['#version 300 es\nprecision highp float;uniform mat4 VP;uniform vec3 cam,R,U;uniform float time;in vec2 p;in vec4 i;in vec2 j;out vec2 q;out vec3 vW;out float vA;' +
      'void main(){vec3 c=i.xyz+vec3(sin(time*.05+i.z)*14.,0,0);vec3 w=c+R*p.x*i.w+vec3(0,1,0)*p.y*i.w*j.x;q=p;vW=w;float r=length(c-cam);vA=j.y*smoothstep(30.,150.,r)*(1.-smoothstep(900.,1500.,r));gl_Position=VP*vec4(w,1.);}',
      '#version 300 es\n' + COMMON + 'in vec2 q;in vec3 vW;in float vA;out vec4 o;void main(){float d=dot(q,q);float a=pow(max(1.-d,0.),2.)*(.55+.6*vn(q*2.4+vW.xz*.01+time*.03));vec3 e=normalize(vW-cam);vec3 c=mix(cFar*1.25+.05,sky(normalize(vec3(e.x,.03,e.z))),.62);o=vec4(c,a*vA);}'],
    bird: [VS('float f=sin(time*9.+i.w*6.);vec3 q=p;q.y+=abs(p.x)*f*.55;vec3 w=i.xyz+q*1.9;vW=w;gl_Position=VP*vec4(w,1.);', 'in vec3 p;in vec4 i;'),
      FS('vec3 c=mix(vec3(.55,.58,.75),vec3(1.,.93,.84),.35+.65*day);o=vec4(air(c,vW),1.);')],
    veil: ['#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', '#version 300 es\nprecision highp float;uniform vec4 v;out vec4 o;void main(){o=v;}']
  };

  /* ---------- engine ---------- */
  function create(canvas, small) {
    var gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var P = {}, bad = false;
    Object.keys(SRC).forEach(function (n) {
      var p = gl.createProgram();
      SRC[n].forEach(function (s, i) { var h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { bad = true; console.warn('new-year-3d', n, gl.getShaderInfoLog(h)); } gl.attachShader(p, h); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) bad = true;
      var u = {}; for (var i = 0, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < c; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      P[n] = { p: p, u: u };
    });
    if (bad) return null;
    // attrs: name -> [array, size, perInstance]
    function vao(prog, attrs, index, count, inst) {
      var v = gl.createVertexArray(), per = []; gl.bindVertexArray(v);
      Object.keys(attrs).forEach(function (n) {
        var a = attrs[n], l = gl.getAttribLocation(P[prog].p, n); if (l < 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a[0] instanceof Float32Array ? a[0] : new Float32Array(a[0]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 0, 0); if (a[2]) { gl.vertexAttribDivisor(l, 1); per.push([gl.getParameter(gl.ARRAY_BUFFER_BINDING), l, a[1]]); }
      });
      if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
      gl.bindVertexArray(null);
      return { prog: prog, v: v, n: index ? index.length : count, ix: !!index, inst: inst || 0, per: per };
    }
    var r = rng(77), M = {}, i, j, x, d;
    // sort [x, y, z, w] instances by distance flown, so each frame can draw just the stretch in view
    function along(I) { var n = I.length / 4, o = [], out = new Float32Array(I.length), ds = new Float32Array(n), q; for (q = 0; q < n; q++) o.push(q); o.sort(function (a, b) { return I[b * 4 + 2] - I[a * 4 + 2]; }); o.forEach(function (k, q) { for (var c = 0; c < 4; c++) out[q * 4 + c] = I[k * 4 + c]; ds[q] = -I[k * 4 + 2]; }); return { I: out, ds: ds }; }
    function first(ds, v) { var a = 0, b = ds.length; while (a < b) { var m = a + b >> 1; ds[m] < v ? a = m + 1 : b = m; } return a; }

    // terrain strip: fine rows in the mountains, coarser on the plain
    (function () {
      var rows = [], cols = [], step = small ? 15 : 10;
      for (d = -160; d < 1390; d += step) rows.push(d);
      for (; d < 5000; d += small ? 30 : 20) rows.push(d);
      var half = small ? 50 : 84; for (i = -half; i <= half; i++) { var u = i / half; cols.push((u * .42 + u * u * u * .58) * 1050); }
      var C = cols.length, v = new Float32Array(rows.length * C * 3), ix = new Uint32Array((rows.length - 1) * (C - 1) * 6), k = 0;
      rows.forEach(function (dd, a) { for (var b = 0; b < C; b++) { var xx = cols[b] + (dd < 1300 ? pathX(dd) * .8 : 0); v[k++] = xx; v[k++] = land(xx, dd); v[k++] = -dd; } });
      k = 0; for (var a = 0; a < rows.length - 1; a++) for (var b = 0; b < C - 1; b++) { var q = a * C + b; ix[k++] = q; ix[k++] = q + 1; ix[k++] = q + C; ix[k++] = q + 1; ix[k++] = q + C + 1; ix[k++] = q + C; }
      M.land = vao('land', { p: [v, 3] }, ix); M.land.rows = Float32Array.from(rows); M.land.per6 = (C - 1) * 6;
    })();
    M.water = vao('water', { p: [[-4000, 0, -1330, 4000, 0, -1330, 4000, 0, -9000, -4000, 0, -1330, 4000, 0, -9000, -4000, 0, -9000], 3] }, null, 6);
    M.sky = vao('sky', { a: [[-1, -1, 3, -1, -1, 3], 2] }, null, 3); M.veil = vao('veil', { a: [[-1, -1, 3, -1, -1, 3], 2] }, null, 3);

    // trees
    (function () {
      var t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1], p = [], T = [];
      F.forEach(function (f, q) { var l = 1.9 * (.85 + .3 * tab[f * 91]); p.push(V[f][0] / l, V[f][1] / l, V[f][2] / l); });
      var add = function (x, d, s) { var y = land(x, d); if (y > 1.4) T.push(x, y, -d, s); };
      for (i = 0; i < (small ? 2300 : 6400); i++) { d = -100 + r() * 1420; x = pathX(d) * .8 + (r() - .5) * (r() < .7 ? 330 : 700); var y = land(x, d); if (Math.abs(land(x + 5, d) - y) + Math.abs(land(x, d + 5) - y) < 9) add(x, d, 2.6 + r() * 3.6); }
      for (i = 0; i < (small ? 750 : 2000); i++) { d = 1400 + r() * 1650; x = (r() - .5) * (small ? 620 : 960); if (Math.abs(x - 94) > 16) add(x, d, 2.4 + r() * 2.8); }
      for (i = 0; i < 520; i++) { d = 2700 + r() * 1700; x = (r() < .62 ? -1 : 1) * (water(d) + 8 + Math.pow(r(), 1.6) * 260); if (x < 0 || d < 3200 || d > 3980) add(x, d, 3 + r() * 4); }
      var A = along(T); M.tree = vao('tree', { p: [p, 3], i: [A.I, 4, 1] }, null, 60, T.length / 4); M.tree.ds = A.ds;
    })();

    // houses along the streets
    (function () {
      var g = [], k = [], Q = function (a, b, c, e, t) { [a, b, c, a, c, e].forEach(function (v) { g.push(v[0], v[1], v[2]); k.push(t); }); }, X = 4.6, Z = 4.1, H = 4.2, e = .7;
      Q([-X, -3, Z], [X, -3, Z], [X, H, Z], [-X, H, Z], 0); Q([X, -3, -Z], [-X, -3, -Z], [-X, H, -Z], [X, H, -Z], 0); Q([X, -3, Z], [X, -3, -Z], [X, H, -Z], [X, H, Z], 0); Q([-X, -3, -Z], [-X, -3, Z], [-X, H, Z], [-X, H, -Z], 0);
      var a = [-X - e, H, Z + e], b = [X + e, H, Z + e], c = [X + e, H, -Z - e], f = [-X - e, H, -Z - e], u = [-1.9, H + 2.9, 0], w = [1.9, H + 2.9, 0];
      Q(a, b, w, u, 1); Q(c, f, u, w, 1); Q(b, c, w, w, 1); Q(f, a, u, u, 1);
      var I = [], lim = small ? 5 : 10;
      for (var s = -lim; s <= lim; s++) for (var side = -1; side <= 1; side += 2) for (d = 1540; d < 3040; d += 13.4) {
        if (Math.abs(((d + 42) % 84) - 42) < 9 || r() < .1) continue;
        x = s * 62 + side * (14 + r() * 1.6); var y = land(x, d);
        if (y < 1.6 || Math.abs(x - 94) < 21) continue; if (d > 1950 && d < 2215 && Math.abs(x) < 215) continue;
        if (vnG(x * .0085 + 7, -d * .0085 + 7) > .65) continue;
        I.push(x, y, -d + (r() - .5) * 2, Math.PI / 2 * side + (r() < .4 ? Math.PI / 2 : 0));
      }
      var A = along(I); M.house = vao('house', { p: [g, 3], k: [k, 1], i: [A.I, 4, 1] }, null, k.length, I.length / 4); M.house.ds = A.ds;
    })();
    // same noise as the shader's vn(), so houses keep out of the parks it paints
    function vnG(px, py) { var fr = function (v) { return v - Math.floor(v); }, h = function (a, b) { a = fr(a * 123.34); b = fr(b * 456.21); var q = a * (a + 45.32) + b * (b + 45.32); return fr((a + q) * (b + q)); }; var i = Math.floor(px), j = Math.floor(py), f = px - i, g = py - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(h(i, j), h(i + 1, j), f), lerp(h(i, j + 1), h(i + 1, j + 1), f), g); }

    // towers: Parramatta, the city, North Sydney
    (function () {
      var g = new Geo(); g.box(-.5, 0, -.5, .5, 1, .5, [0, 0, 0]); var I = [], J = [];
      var put = function (x, d, w, h, l) { var y = Math.max(2, land(x, d)) - 3, s = r(); I.push(x, y, -d, 0); J.push(w, h, l, s); if (r() < .42) { I.push(x, y + h, -d, 0); J.push(w * .62, h * (.08 + r() * .12), l * .62, s); } if (r() < .24) { I.push(x + w * .1, y + h, -d, 0); J.push(1.1, h * .24, 1.1, .9); } };
      var taken = [], free = function (x, d, m) { for (var q = 0; q < taken.length; q++) if (Math.abs(taken[q][0] - x) < m && Math.abs(taken[q][1] - d) < m) return false; taken.push([x, d]); return true; };
      for (i = 0; i < 260 && taken.length < 52; i++) { d = 1960 + r() * 250; x = (r() < .5 ? -1 : 1) * (36 + r() * 170); var c = 1 - Math.hypot(x / 230, (d - 2085) / 170); if (c > 0 && Math.abs(x - 94) > 24 && free(x, d, 25)) put(x, d, 14 + r() * 10, 26 + c * 105 * (.45 + r() * .7), 14 + r() * 10); }
      taken = [];
      for (i = 0; i < 900 && taken.length < 104; i++) { d = 3215 + r() * 720; x = 205 + r() * 400; if (land(x, d) < 2) continue; if (Math.abs(d - BR) < 26 && x < 420) continue; c = 1 - Math.hypot((x - 350) / 300, (d - 3600) / 430); if (free(x, d, 27)) put(x, d, 17 + r() * 13, 32 + Math.max(0, c) * 160 * (.5 + r() * .6), 17 + r() * 13); }
      taken = [];
      for (i = 0; i < 400 && taken.length < 40; i++) { d = 3260 + r() * 420; x = -(225 + r() * 300); if (land(x, d) < 2 || (Math.abs(d - BR) < 26 && x > -420)) continue; if (free(x, d, 27)) put(x, d, 15 + r() * 10, 22 + r() * r() * 95, 15 + r() * 10); }
      for (i = 0; i < 70; i++) { d = 2560 + r() * 640; x = (r() < .5 ? -1 : 1) * (water(d) + 24 + r() * 190); if (land(x, d) > 2) put(x, d, 12 + r() * 9, 14 + r() * 26, 12 + r() * 9); }
      M.tower = vao('tower', { p: [g.p, 3], n: [g.n, 3], i: [I, 4, 1], j: [J, 4, 1] }, null, 36, I.length / 4);
    })();

    // solid landmarks
    (function () {
      var g = new Geo(), K = [.5, .5, .5, -1];
      // the Three Sisters, stepping down into the valley
      var sx = pathX(470) * .8 - 138;
      [[0, 0, 168, 19], [27, 9, 154, 17], [52, 21, 138, 15.5]].forEach(function (q, n) {
        var X = sx + q[0], D = 470 + q[1], b = Math.min(land(X, D), 60) - 26, h = q[2], R = q[3], pf = [[b, R * 1.75]];
        for (var s = 1; s <= 11; s++) { var t = s / 12; pf.push([lerp(b, h, t), R * (1.32 - t * .62 + .13 * Math.sin(s * 2.3 + n * 2))]); } pf.push([h, R * .42]); pf.push([h + 2, .1]);
        g.lathe(X, -D, pf, 11, K, .3);
      });
      // Harbour Bridge: two trusses, hangers, deck, approaches, pylons
      var U = HALF * 2 / 503, steel = [.34, .39, .46], stone = [.98, .84, .68], N = 28, dk = 54 * U, z0 = -BR, q, q2, X;
      var bot = function (q) { return (11 + 105 * (1 - q * q)) * U; }, top = function (q) { return (134 - 66 * Math.pow(Math.abs(q), 2.3)) * U; };
      [-13, 13].forEach(function (o) {
        for (i = 0; i <= N; i++) {
          var q = i / N * 2 - 1, X = q * HALF, z = z0 + o; g.beam([X, bot(q), z], [X, top(q), z], 1.5, steel); if (Math.abs(bot(q) - dk) > 2) g.beam([X, bot(q), z], [X, dk, z], .7, steel);
          if (i < N) { var q2 = (i + 1) / N * 2 - 1, X2 = q2 * HALF; g.beam([X, top(q), z], [X2, top(q2), z], 3.1, steel); g.beam([X, bot(q), z], [X2, bot(q2), z], 3.1, steel); q < 0 ? g.beam([X, top(q), z], [X2, bot(q2), z], 1.3, steel) : g.beam([X, bot(q), z], [X2, top(q2), z], 1.3, steel); }
        }
      });
      for (i = 0; i <= N; i += 1) { q = i / N * 2 - 1; g.beam([q * HALF, top(q), z0 - 13], [q * HALF, top(q), z0 + 13], 1.1, steel); if (i < N) { q2 = (i + 1) / N * 2 - 1; g.beam([q * HALF, top(q), z0 - 13], [q2 * HALF, top(q2), z0 + 13], .8, steel); } }
      g.box(-620, dk - 2.4, z0 - 17, 620, dk + 1.6, z0 + 17, [.30, .33, .40]);
      [-1, 1].forEach(function (s) {
        for (j = 1; j < 9; j++) { X = s * (HALF + 22 + j * 40); g.box(X - 3, -8, z0 - 13, X + 3, dk - 2, z0 + 13, stone); }
        [-25, 25].forEach(function (o) { X = s * (HALF + 14); g.box(X - 13, -8, z0 + o - 10, X + 13, 82 * U, z0 + o + 10, stone, .8); g.box(X - 7.6, 82 * U, z0 + o - 6, X + 7.6, 89 * U, z0 + o + 6, stone, .9); });
        g.box(s * (HALF + 14) - 14, -8, z0 - 30, s * (HALF + 14) + 14, 12 * U, z0 + 30, stone);
      });
      g.beam([0, top(0), z0], [0, top(0) + 13, z0], .8, [.9, .9, .9]);
      // Sydney Tower
      var tx = 318, tz = -3560, gold = [.98, .72, .28, .35];
      g.lathe(tx, tz, [[0, 4], [150, 3.2], [158, 3.4]], 8, [.75, .70, .66]); g.lathe(tx, tz, [[158, 5], [163, 11.5, gold], [171, 12.5, gold], [177, 10, gold], [180, 5, gold], [187, 4.4, gold], [190, 1.2, gold], [219, .5]], 12, [.8, .75, .7]);
      M.solid = vao('mesh', { p: [g.p, 3], n: [g.n, 3], c: [g.c, 4] }, null, g.p.length / 3);
      // ferry, green and cream
      var f = new Geo(), gr = [.10, .36, .26], cr = [.95, .87, .68], wn = [1, .82, .5, .9];
      f.box(-4.6, .2, -17, 4.6, 3.2, 17, gr); f.box(-3, .2, -20, 3, 3.2, 20, gr); f.box(-4, 3.2, -14, 4, 6.4, 14, cr); f.box(-4.15, 4.2, -13, 4.15, 5.5, 13, wn); f.box(-3.3, 6.4, -9, 3.3, 9.2, 9, cr); f.box(-3.45, 7.2, -8, 3.45, 8.3, 8, wn); f.box(-1.3, 9.2, -2, 1.3, 13, 1.4, gr);
      M.ferry = vao('mesh', { p: [f.p, 3], n: [f.n, 3], c: [f.c, 4] }, null, f.p.length / 3);
    })();

    // lights: street lamps, traffic on the M4 and the bridge, mountain towns
    (function () {
      var a = [], b = [], k = [], c = [], L = function (A, B, ph, sp, sz, on, col, fade) { a.push.apply(a, A); b.push.apply(b, B); k.push(ph, sp, sz, on); c.push(col[0], col[1], col[2], fade); };
      var warm = [1, .66, .30], cool = [.80, .90, 1], hd = [1, .93, .78], tl = [1, .16, .10], nn = small ? 420 : 900;
      for (i = 0; i < nn; i++) { d = 1520 + r() * 1560; x = Math.round((r() - .5) * (small ? 14 : 24)) * 62 + (r() < .5 ? -4 : 4); var y = land(x, d); if (y > 1.4) L([x, y + 7, -d], [x, y + 7, -d], 0, 0, 3.4, r(), r() < .8 ? warm : cool, .82); }
      for (i = 0; i < 190; i++) { var w = i % 2; L([94 + (w ? 5 : -5), 7, w ? -3000 : -1500], [94 + (w ? 5 : -5), 7, w ? -1500 : -3000], r(), .022 + r() * .010, 3.6, 0, w ? hd : tl, .45); }
      for (i = 0; i < 60; i++) { w = i % 2; L([w ? -600 : 600, 54 * HALF * 2 / 503 + 3, -BR + (w ? 6 : -6)], [w ? 600 : -600, 54 * HALF * 2 / 503 + 3, -BR + (w ? 6 : -6)], r(), .03 + r() * .012, 3, 0, w ? hd : tl, .4); }
      for (i = 0; i < 130; i++) { d = 40 + r() * 1150; x = pathX(d) * .8 + (r() < .5 ? -1 : 1) * (225 + r() * 180); y = land(x, d); if (y > 130) L([x, y + 5, -d], [x, y + 5, -d], 0, 0, 5, r(), warm, .6); }
      for (i = 0; i < 120; i++) { d = 2700 + r() * 1100; x = (r() < .5 ? -1 : 1) * (water(d) + 6); L([x, 5, -d], [x, 5, -d], 0, 0, 4.4, r(), warm, .7); }
      L([0, 134 * HALF * 2 / 503 + 13, -BR], [0, 134 * HALF * 2 / 503 + 13, -BR], 0, 0, 9, 0, [1, .15, .1], .2); L([318, 220, -3560], [318, 220, -3560], 0, 0, 9, 0, [1, .15, .1], .2);
      M.lamp = vao('lamp', { a: [a, 3], b: [b, 3], k: [k, 4], c: [c, 4] }, null, k.length / 4);
    })();

    // valley mist, far to near so it blends in order
    (function () {
      var I = [], J = [], L = [];
      for (i = 0; i < (small ? 18 : 40); i++) { d = 120 + r() * 1230; L.push([d, pathX(d) * .8 + (r() - .5) * 340, 16 + r() * 34, 75 + r() * 105, .22 + r() * .12, .20 + r() * .2]); }
      for (i = 0; i < 16; i++) { d = 1330 + r() * 240; L.push([d, (r() - .5) * 700, 8 + r() * 12, 110 + r() * 110, .12, .26]); }
      L.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (q) { I.push(q[1], q[2], -q[0], q[3]); J.push(q[4], q[5]); });
      M.mist = vao('mist', { p: [[-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], 2], i: [I, 4, 1], j: [J, 2, 1] }, null, 6, J.length / 2);
    })();
    // cockatoos
    var birdN = 15, birdA = new Float32Array(birdN * 4), birdS = []; for (i = 0; i < birdN; i++) birdS.push([(i % 2 ? 1 : -1) * Math.ceil(i / 2) * 4.2 + r() * 3, r() * 5, -Math.ceil(i / 2) * 3.4 + r() * 3, r()]);
    M.bird = vao('bird', { p: [[0, 0, -.9, 0, 0, .7, 1.7, 0, .15, 0, 0, -.9, -1.7, 0, .15, 0, 0, .7], 3], i: [birdA, 4, 1] }, null, 6, birdN);
    var birdB = gl.createBuffer(); gl.bindVertexArray(M.bird.v); gl.bindBuffer(gl.ARRAY_BUFFER, birdB); gl.bufferData(gl.ARRAY_BUFFER, birdA, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(gl.getAttribLocation(P.bird.p, 'i'), 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

    var TREES = small ? 850 : 1100;
    var S0 = 70, S1 = 3790; // distance at the start and end of the flight
    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

    /* f: { s: 0..1 along the flight, t: midnight..sunrise, time: seconds, mx, my: pointer -.5...5,
            pal: six sky colours 0..255, w, h: pixels, veil: 0..1 dusk, dark: 0..1 night } */
    function render(f) {
      if (gl.isContextLost()) return false;
      if (canvas.width !== f.w || canvas.height !== f.h) { canvas.width = f.w; canvas.height = f.h; }
      gl.viewport(0, 0, f.w, f.h);
      var asp = f.w / f.h, tall = clamp((1.15 - asp) / .6, 0, 1), d = lerp(S0, S1, f.s), tm = f.time;
      var fov = lerp(54, 66, tall) * Math.PI / 180, ty = Math.tan(fov / 2), tx = ty * asp;
      var bob = Math.sin(tm * .42) * 1.3, pos = [pathX(d) + Math.sin(tm * .27) * 1.8, pathY(d) + bob, -d];
      // look well ahead, averaged over a stretch of the route, so the nose swings slowly
      var ah = 170, X2 = (pathX(d + 110) + pathX(d + 170) + pathX(d + 230)) / 3, turn = (pathX(d + 150) - 2 * pathX(d) + pathX(d - 150)) / 22500;
      // how far the nose tips down, by place; phones get more sky for the headline
      var tip = tipAt(d) - tall * .085;
      var F = norm([X2 - pathX(d) + f.mx * 20, -tip * ah - f.my * 10, -ah]);
      var roll = turn * 34 + f.mx * -.02 + Math.sin(tm * .31) * .005;
      var R = norm(cross(F, [Math.sin(roll), Math.cos(roll), 0])), U = cross(R, F);
      var n = 1.2, fr = 6500, a = (fr + n) / (n - fr), b = 2 * fr * n / (n - fr);
      var dot = function (v) { return v[0] * pos[0] + v[1] * pos[1] + v[2] * pos[2]; };
      var VP = new Float32Array([R[0] / tx, U[0] / ty, -F[0] * a, F[0], R[1] / tx, U[1] / ty, -F[1] * a, F[1], R[2] / tx, U[2] / ty, -F[2] * a, F[2], -dot(R) / tx, -dot(U) / ty, dot(F) * a + b, -dot(F)]);
      var day = ss(.42, .98, f.t), sun = norm([0, lerp(-.10, .078, day), -1]);
      var U1 = { cTop: 0, cUp: 1, cLow: 2, cHor: 3, cFar: 4, cNear: 5 };
      function use(m) {
        var p = P[m.prog], u = p.u; gl.useProgram(p.p);
        if (u.VP) gl.uniformMatrix4fv(u.VP, false, VP);
        if (u.cam) gl.uniform3fv(u.cam, pos); if (u.sun) gl.uniform3fv(u.sun, sun);
        for (var q in U1) if (u[q]) gl.uniform3f(u[q], f.pal[U1[q]][0] / 255, f.pal[U1[q]][1] / 255, f.pal[U1[q]][2] / 255);
        if (u.T) gl.uniform1f(u.T, f.t); if (u.day) gl.uniform1f(u.day, day); if (u.time) gl.uniform1f(u.time, tm % 5000);
        if (u.lod) gl.uniform1f(u.lod, TREES); if (u.R) gl.uniform3fv(u.R, R); if (u.U) gl.uniform3fv(u.U, U); if (u.F) gl.uniform3fv(u.F, F); if (u.tn) gl.uniform2f(u.tn, tx, ty); if (u.px) gl.uniform1f(u.px, f.h / ty);
        return u;
      }
      function go(m, mode) { gl.bindVertexArray(m.v); if (m.ix) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); else if (m.inst) gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.inst); else gl.drawArrays(mode == null ? gl.TRIANGLES : mode, 0, m.n); }
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
      // only the stretch ahead: past these distances everything has faded into the haze anyway
      var near = d - 40, sees = function (m, far) { var a = first(m.ds, near), n = first(m.ds, d + far) - a; if (n <= 0) return; use(m); gl.bindVertexArray(m.v); m.per.forEach(function (b) { gl.bindBuffer(gl.ARRAY_BUFFER, b[0]); gl.vertexAttribPointer(b[1], b[2], gl.FLOAT, false, 0, a * b[2] * 4); }); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, n); };
      if (d > 700) { sees(M.house, 1350); use(M.tower); go(M.tower); }
      sees(M.tree, TREES);
      use(M.land); gl.bindVertexArray(M.land.v); var r0 = Math.max(0, first(M.land.rows, near) - 1), r1 = Math.min(M.land.rows.length - 1, first(M.land.rows, d + 2700));
      if (r1 > r0) gl.drawElements(gl.TRIANGLES, (r1 - r0) * M.land.per6, gl.UNSIGNED_INT, r0 * M.land.per6 * 4);
      var u = use(M.solid); gl.uniform4f(u.mv, 0, 0, 0, 1); go(M.solid);
      if (d > 1900) { gl.uniform4f(u.mv, 62 + Math.sin(tm * .05) * 30, Math.sin(tm) * .25, -3330 + ((tm * 3.2) % 260) - 130, .94); go(M.ferry); }
      if (d > 500) { use(M.water); go(M.water); }
      if (d < 1300) {
        for (var i = 0; i < birdN; i++) { var q = birdS[i]; birdA[i * 4] = pos[0] + 16 + q[0] + Math.sin(tm * .3) * 26; birdA[i * 4 + 1] = pos[1] - 6 + q[1] + Math.sin(tm * .8 + i) * 1.4; birdA[i * 4 + 2] = pos[2] - 118 - q[2] * 1.4 - Math.sin(tm * .21) * 26 - ss(850, 1300, d) * 500; birdA[i * 4 + 3] = q[3]; }
        gl.bindBuffer(gl.ARRAY_BUFFER, birdB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, birdA); use(M.bird); go(M.bird);
      }
      use(M.sky); go(M.sky);
      gl.depthMask(false); gl.enable(gl.BLEND);
      if (d < 1700) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(M.mist); go(M.mist); }
      gl.blendFunc(gl.ONE, gl.ONE); use(M.lamp); go(M.lamp, gl.POINTS);
      var vl = f.dark > 0 ? [.03, .04, .13, f.dark] : [.17, .13, .36, f.veil];
      if (vl[3] > 0) { gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); u = use(M.veil); gl.uniform4fv(u.v, vl); go(M.veil); }
      gl.depthMask(true); gl.bindVertexArray(null);
      return true;
    }
    return { render: render };
  }
  window.NY3D = create;
})();
