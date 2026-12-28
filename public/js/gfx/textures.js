// All surface textures are generated at load time. Heights are painted first, then turned into normal maps.
import * as THREE from 'three';

function lattice(n, seed) { let a = seed | 0; const v = new Float32Array(n * n); for (let i = 0; i < v.length; i++) { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; v[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296; } return v; }
// Tileable fractal noise in 0..1
export function noise(size, cells, oct, seed) {
  const out = new Float32Array(size * size); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, amp *= .5) {
    const n = cells << o, L = lattice(n, seed + o * 101), k = n / size; sum += amp;
    for (let y = 0; y < size; y++) {
      const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % n) * n, r1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) { const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), c0 = x0 % n, c1 = (x0 + 1) % n;
        const a = L[r0 + c0] + (L[r0 + c1] - L[r0 + c0]) * sx, b = L[r1 + c0] + (L[r1 + c1] - L[r1 + c0]) * sx; out[y * size + x] += (a + (b - a) * sy) * amp; }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function tex(c, { srgb = false, repeat = true, aniso = 8 } = {}) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; }
export function fromHeight(h, size, strength) {
  const c = canvas(size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data, m = size - 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h[y * size + ((x - 1) & m)] - h[y * size + ((x + 1) & m)]) * strength, dy = (h[((y + 1) & m) * size + x] - h[((y - 1) & m) * size + x]) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (dx * l * .5 + .5) * 255; d[i + 1] = (-dy * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
  } g.putImageData(im, 0, 0); return c;
}
const read = (c, n) => { const d = c.getContext('2d').getImageData(0, 0, n, n).data, h = new Float32Array(n * n); for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255; return h; };
function toCanvas(n, fn) { const c = canvas(n), g = c.getContext('2d'), im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const [r, gg, b, a = 255] = fn(i, i % n, i / n | 0); im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = a; } g.putImageData(im, 0, 0); return c; }

let armor;
// Armour plate: fine panel seams, bolts and brushed grime. Shared by every machine and most props.
export function armorMaps() {
  if (armor) return armor; const N = 1024, c = canvas(N), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cells = []; (function split(x, y, w, h, d) { if (d > 0 && (w > 260 || h > 260 || R() < .55)) { if (w > h) { const k = Math.round(w * (.35 + R() * .3)); split(x, y, k, h, d - 1); split(x + k, y, w - k, h, d - 1); } else { const k = Math.round(h * (.35 + R() * .3)); split(x, y, w, k, d - 1); split(x, y + k, w, h - k, d - 1); } } else cells.push([x, y, w, h]); })(0, 0, N, N, 5);
  for (const [x, y, w, h] of cells) {
    const v = 118 + R() * 22 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h); g.strokeStyle = '#2c2c2c'; g.lineWidth = 7; g.strokeRect(x, y, w, h);
    if (w > 110 && h > 110) { for (const [a, b] of [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, 9); q.addColorStop(0, '#d8d8d8'); q.addColorStop(.7, '#c0c0c0'); q.addColorStop(1, '#707070'); g.fillStyle = q; g.beginPath(); g.arc(x + a, y + b, 9, 0, 7); g.fill(); } }
    if (R() < .3 && w > 150 && h > 150) { g.fillStyle = '#3a3a3a'; const n = 4; for (let i = 0; i < n; i++) g.fillRect(x + w * .28, y + h * (.32 + i * .1), w * .44, h * .045); }
    else if (R() < .3 && w > 130 && h > 130) { g.strokeStyle = '#4a4a4a'; g.lineWidth = 5; g.strokeRect(x + w * .25, y + h * .25, w * .5, h * .5); }
  }
  const h = read(c, N), n1 = noise(N, 6, 6, 3), n2 = noise(N, 32, 4, 9); const hh = h.map((v, i) => v + (n2[i] - .5) * .05);
  armor = { normal: tex(fromHeight(hh, N, 2.4)),
    rough: tex(toCanvas(N, i => { const seam = Math.max(0, .42 - h[i]) * 2, v = 150 + (n1[i] - .5) * 190 + seam * 120; return [255, v, 255]; })),
    map: tex(toCanvas(N, i => { const seam = Math.max(0, .42 - h[i]) * 2.1, grime = Math.max(0, n1[i] - .5) * 1.1, v = 255 * (1 - seam * .55 - grime * .55); return [v, v * (1 - grime * .06), v * (1 - grime * .14)]; }), { srgb: true }) };
  return armor;
}

// Floors. Each is drawn as a height map first; colour, bumps and shine all come from it.
export function groundMaps(kind) {
  const N = 1024, c = canvas(N), g = c.getContext('2d'), T = kind.type; g.fillStyle = '#909090'; g.fillRect(0, 0, N, N); const big = noise(N, 5, 6, kind.seed), fine = noise(N, 64, 3, kind.seed + 5), mid = noise(N, 14, 5, kind.seed + 9); let q = kind.seed * 7 + 3; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; R(); R();
  const wrapRect = (x, y, w, h, fn) => { for (const ox of [0, -N]) for (const oy of [0, -N]) fn(x + ox, y + oy, w, h); };
  if (T === 'plate') for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 256, y = j * 256, v = 132 + R() * 24 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 256, 256); g.strokeStyle = '#262626'; g.lineWidth = 7; g.strokeRect(x, y, 256, 256); if (R() < .5) { g.lineWidth = 5; g.beginPath(); R() < .5 ? (g.moveTo(x + 128, y), g.lineTo(x + 128, y + 256)) : (g.moveTo(x, y + 128), g.lineTo(x + 256, y + 128)); g.stroke(); } if (R() < .3) { g.fillStyle = '#3c3c3c'; for (let k = 0; k < 6; k++) g.fillRect(x + 60, y + 70 + k * 20, 136, 9); } g.fillStyle = '#d6d6d6'; for (const [u, w] of [[20, 20], [236, 20], [20, 236], [236, 236]]) { g.beginPath(); g.arc(x + u, y + w, 7, 0, 7); g.fill(); } }
  if (T === 'grate') { g.fillStyle = '#707070'; g.fillRect(0, 0, N, N); for (let i = 0; i < 90; i++) { let x = Math.floor(R() * 32) * 32, y = Math.floor(R() * 32) * 32; const p = [[x, y]]; for (let k = 0; k < 5; k++) { const l = (1 + Math.floor(R() * 4)) * 32 * (R() < .5 ? 1 : -1); if (k & 1) x += l; else y += l; p.push([x, y]); } for (const [col, w] of [['#2c2c2c', 20], ['#a8a8a8', 9]]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'miter'; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); p.forEach(([a, b], k) => k ? g.lineTo(a + ox, b + oy) : g.moveTo(a + ox, b + oy)); g.stroke(); } } } for (let i = 0; i < 26; i++) { const w = 48 + Math.floor(R() * 3) * 32, h = 48 + Math.floor(R() * 2) * 32, v = 110 + R() * 60 | 0; wrapRect(Math.floor(R() * 32) * 32, Math.floor(R() * 32) * 32, w, h, (x, y) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h); g.strokeStyle = '#242424'; g.lineWidth = 6; g.strokeRect(x, y, w, h); }); } }
  if (T === 'stone') for (let j = 0; j < 6; j++) { const y = j * N / 6, h = N / 6; let x = (j & 1 ? -100 : 0); const cut = [x]; while ((x += 130 + R() * 110) < N - 100 + (j & 1 ? -100 : 0)) cut.push(x); cut.push(N + (j & 1 ? -100 : 0)); for (let i = 0; i + 1 < cut.length; i++) { const v = 122 + R() * 46 | 0; for (const o of [0, N]) { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(cut[i] + o, y, cut[i + 1] - cut[i], h); g.strokeStyle = '#202020'; g.lineWidth = 9; g.strokeRect(cut[i] + o, y, cut[i + 1] - cut[i], h); } } }
  let vor = null; if (T === 'lava' || T === 'ice') { const n = T === 'lava' ? 26 : 16, P = Array.from({ length: n }, () => [R() * N, R() * N]); vor = new Float32Array(N * N); const S = 2; for (let y = 0; y < N; y += S) for (let x = 0; x < N; x += S) { const i = y * N + x, X = x + (mid[i] - .5) * 150, Y = y + (big[i] - .5) * 150; let a = 1e9, b = 1e9; for (const p of P) { let dx = Math.abs(X - p[0]), dy = Math.abs(Y - p[1]); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const v = b - a; vor[i] = vor[i + 1] = vor[i + N] = vor[i + N + 1] = v; } }
  const base = read(c, N), sand = T === 'sand', crack = i => vor ? Math.max(0, 1 - vor[i] / (T === 'lava' ? 15 : 7)) : 0, amp = sand ? .55 : T === 'lava' ? .9 : T === 'ice' ? .25 : T === 'stone' ? .4 : .2;
  const h = base.map((v, i) => v * (sand || vor ? .2 : 1) + (mid[i] - .5) * amp + (fine[i] - .5) * (sand ? .2 : .14) - crack(i) * .5);
  const [a, b] = kind.cols, out = {
    normal: tex(fromHeight(h, N, sand ? 3.4 : 3)),
    map: tex(toCanvas(N, i => { const t = Math.min(1, Math.max(0, (big[i] - .3) * 2)), k = crack(i), s = .86 + (fine[i] - .5) * .34 + (mid[i] - .5) * .5 + (vor || sand ? 0 : (base[i] - .55) * .45 - (base[i] < .3 ? .3 : 0)) - (T === 'lava' ? k * .7 : 0) + (T === 'ice' ? k * .4 : 0); return [0, 1, 2].map(n => Math.min(255, (a[n] + (b[n] - a[n]) * t) * s)); }), { srgb: true }),
    rough: tex(toCanvas(N, i => [255, Math.min(255, kind.rough * 255 + (mid[i] - .5) * 120 - (!sand && !vor && base[i] > .7 ? 30 : 0)), 255])) };
  if (T === 'lava') out.glow = tex(toCanvas(N, i => { const k = Math.max(0, crack(i) - .25) * Math.min(1, Math.max(0, (big[i] - .4) * 5)) * 1.3; return [255 * k, 190 * k * k, 80 * k * k * k]; }), { srgb: true }); return out;
}

// Sprite sheet for effects, 4 x 4: smoke puffs, spark, soft glow, ring, flash, flame, debris, scorch, track
let sheet;
export function fxSheet() {
  if (sheet) return sheet; const C = 256, n = noise(C * 4, 10, 6, 41), n2 = noise(C * 4, 26, 4, 77);
  const cell = (k, x, y) => { const u = (x + .5) / C * 2 - 1, v = (y + .5) / C * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), i = ((k >> 2) * C + y) * C * 4 + (k & 3) * C + x, q = n[i], w = n2[i]; let al = 0, l = 1;
    const sm = (e0, e1, t) => { t = Math.min(1, Math.max(0, (t - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    if (k < 4) { const d = r + (q - .5) * 1.1; al = sm(.92, .25, d) * sm(1, .8, r); l = .55 + .45 * sm(.7, -.7, v + (q - .5) * 1.6) + (w - .5) * .35; }
    else if (k === 4) al = Math.pow(Math.max(0, 1 - Math.abs(v)), 5) * Math.pow(Math.max(0, 1 - Math.abs(u)), .8);
    else if (k === 5) al = Math.pow(Math.max(0, 1 - r), 2.2);
    else if (k === 6) al = Math.exp(-Math.pow((r - .82) / .055, 2)) + .35 * sm(.3, .82, r) * (r < .82 ? 1 : 0);
    else if (k === 7) { const p = Math.pow(Math.abs(Math.cos(a * 3 + .4)), 10) * .75 + Math.pow(Math.abs(Math.cos(a * 2.5 + 1.9)), 18) * .5; al = Math.pow(Math.max(0, 1 - r / (.35 + p * .62)), 1.4); }
    else if (k < 10) { const d = r * 1.05 + (q - .5) * 1.5; al = sm(.8, .1, d) * sm(1, .75, r); l = .35 + .9 * sm(.75, .15, d) + (w - .5) * .6; }
    else if (k === 10) { const e = Math.max(Math.abs(u) * 1.25, Math.abs(v + u * .3) * 1.7); al = sm(.9, .82, e); l = .6 + (w - .5); }
    else if (k === 11) { const d = r + (q - .5) * .75; al = sm(.95, .15, d) * sm(1, .8, r) * .9; l = .1; }
    else if (k === 12) { al = Math.max(0, 1 - Math.abs(u) * 1.7) > .2 && Math.abs(((v * 3.5) % 1 + 1) % 1 - .5) < .3 ? .7 + (w - .5) : 0; al *= sm(1, .85, Math.abs(v)); l = .15; }
    else if (k === 13) al = sm(1, .97, r) * (sm(.9, .93, r) + .1);
    else if (k === 14) { al = Math.abs(u) < .16 && Math.abs(v) < .16 ? 1 : 0; }
    else al = sm(1, .2, r) * (.4 + q * .6);
    l = Math.min(1, Math.max(0, l)) * 255; return [l, l, l, Math.min(1, Math.max(0, al)) * 255]; };
  sheet = tex(toCanvas(C * 4, (i, x, y) => cell((y / C | 0) * 4 + (x / C | 0), x % C, y % C)), { repeat: false }); sheet.premultiplyAlpha = false; return sheet;
}

// Stencils sprayed onto armour: hazard stripes, numbers, arrows, warning plates. 4 x 4 cells.
let decals;
export function decalSheet() {
  if (decals) return decals; const C = 256, c = canvas(C * 4), g = c.getContext('2d'); const at = (k, fn) => { g.save(); g.beginPath(); g.rect((k & 3) * C, (k >> 2) * C, C, C); g.clip(); g.translate((k & 3) * C, (k >> 2) * C); fn(); g.restore(); };
  const F = 'Michroma, sans-serif';
  at(0, () => { g.fillStyle = '#e9b11c'; g.fillRect(0, 0, C, C); g.fillStyle = '#17171a'; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + 256, 256); g.lineTo(i * 64 + 256, 256); g.fill(); } });
  ['07', '19', '42', '88'].forEach((t, i) => at(1 + i, () => { g.fillStyle = '#f3eee2'; g.font = '118px ' + F; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 138); }));
  at(5, () => { g.fillStyle = '#f3eee2'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(24, 40 + i * 62); g.lineTo(128, 100 + i * 62); g.lineTo(232, 40 + i * 62); g.lineTo(232, 72 + i * 62); g.lineTo(128, 132 + i * 62); g.lineTo(24, 72 + i * 62); g.fill(); } });
  at(6, () => { g.strokeStyle = '#f3eee2'; g.lineWidth = 18; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.stroke(); g.beginPath(); g.moveTo(128, 60); g.lineTo(176, 160); g.lineTo(80, 160); g.closePath(); g.fillStyle = '#f3eee2'; g.fill(); g.fillRect(70, 176, 116, 14); });
  at(7, () => { g.fillStyle = '#d9d3c4'; g.fillRect(8, 60, 240, 136); g.fillStyle = '#1b1b1f'; g.font = '30px ' + F; g.fillText('NO STEP', 34, 118); g.fillRect(34, 134, 180, 8); g.fillRect(34, 152, 130, 8); g.fillRect(34, 170, 156, 8); });
  at(8, () => { g.fillStyle = '#c93a22'; g.fillRect(0, 90, C, 76); }); at(9, () => { g.fillStyle = '#f3eee2'; g.fillRect(0, 40, C, 60); g.fillRect(0, 130, C, 24); });
  g.globalCompositeOperation = 'destination-out'; const w = noise(C * 4, 40, 4, 12), im = g.getImageData(0, 0, C * 4, C * 4); for (let i = 0; i < w.length; i++) im.data[i * 4 + 3] *= w[i] > .62 ? Math.max(0, 1 - (w[i] - .62) * 14) : 1; g.globalCompositeOperation = 'source-over'; g.putImageData(im, 0, 0);
  return decals = tex(c, { srgb: true, repeat: false });
}
