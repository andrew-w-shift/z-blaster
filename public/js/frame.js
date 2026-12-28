// The metal console round the screen, painted on a canvas: worn plates, bolts, pipes and sunk green displays.
import { noise, canvas } from './gfx/textures.js';

let tile; // brushed, stained metal
function metal() {
  if (tile) return tile; const N = 512, c = canvas(N), g = c.getContext('2d'), im = g.createImageData(N, N), a = noise(N, 6, 6, 3), b = noise(N, 48, 3, 9), r = noise(N, 9, 5, 27); let q = 77; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; const row = Float32Array.from({ length: N }, () => R());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, v = 148 + (a[i] - .5) * 90 + (b[i] - .5) * 34 + (row[y] - .5) * 9, rust = Math.max(0, r[i] - .57) * 3.4, k = 1 - rust * .55; im.data[i * 4] = v * 1.02 * (1 - rust * .28); im.data[i * 4 + 1] = v * .975 * k; im.data[i * 4 + 2] = v * .88 * (1 - rust * .85); im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
  for (let i = 0; i < 90; i++) { g.strokeStyle = R() < .6 ? 'rgba(235,228,210,.28)' : 'rgba(30,26,20,.3)'; g.lineWidth = .5 + R() * .9; const x = R() * N, y = R() * N, t = (R() - .5) * 1.2, l = 8 + R() * 60; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); } return tile = c;
}
export const metalURL = () => metal().toDataURL('image/jpeg', .88);

function pen(w, h, S = 2) {
  const c = canvas(w * S, h * S), g = c.getContext('2d'); g.scale(S, S); const pat = g.createPattern(metal(), 'repeat'); pat.setTransform(new DOMMatrix([.5, 0, 0, .5, 0, 0]));
  const path = (p, close = true) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); }, box = (x, y, w, h, k = 6) => [[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]];
  const G = {
    c, g, box,
    plate(p, tone = 0, thick = 3) { g.save(); path(p); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 12 * S; g.shadowOffsetY = 3 * S; g.fillStyle = pat; g.fill(); g.restore(); g.save(); path(p); g.clip(); if (tone) { g.fillStyle = tone < 0 ? `rgba(18,16,12,${-tone})` : `rgba(255,250,235,${tone})`; g.fill(); } g.lineJoin = 'round'; for (const [dx, dy, col] of [[-1, -1, 'rgba(10,8,5,.72)'], [1, 1, 'rgba(255,248,226,.62)']]) { g.strokeStyle = col; g.lineWidth = thick; g.save(); g.translate(dx * thick * .4, dy * thick * .4); path(p); g.stroke(); g.restore(); } g.restore(); g.strokeStyle = '#0d0b08'; g.lineWidth = 1.2; path(p); g.stroke(); },
    bolt(x, y, r = 4) { let q = g.createRadialGradient(x, y, r * .6, x, y, r * 1.7); q.addColorStop(0, 'rgba(0,0,0,.65)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); q = g.createRadialGradient(x - r * .35, y - r * .4, 0, x, y, r); q.addColorStop(0, '#e6dfcd'); q.addColorStop(.6, '#928a79'); q.addColorStop(1, '#4a443a'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(20,17,12,.85)'; g.lineWidth = r * .32; const a = x * 1.7 + y; g.beginPath(); g.moveTo(x - Math.cos(a) * r * .7, y - Math.sin(a) * r * .7); g.lineTo(x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7); g.stroke(); },
    lcd(x, y, w, h, k = 5) { const o = box(x - 5, y - 5, w + 10, h + 10, k + 3), p = box(x, y, w, h, k); let q = g.createLinearGradient(0, y - 5, 0, y + h + 5); q.addColorStop(0, '#15120d'); q.addColorStop(1, '#b0a792'); path(o); g.fillStyle = q; g.fill(); q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#07140a'); q.addColorStop(1, '#12301a'); path(p); g.fillStyle = q; g.fill(); g.save(); path(p); g.clip(); g.fillStyle = 'rgba(0,0,0,.26)'; for (let i = 0; i < h; i += 3) g.fillRect(x, y + i, w, 1.2); g.shadowColor = '#000'; g.shadowBlur = 10 * S; g.lineWidth = 4; g.strokeStyle = '#000'; path(p); g.stroke(); g.shadowBlur = 0; q = g.createLinearGradient(x, y, x + w * .5, y + h); q.addColorStop(0, 'rgba(190,255,200,.13)'); q.addColorStop(.5, 'rgba(190,255,200,.02)'); q.addColorStop(.51, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); g.restore(); },
    pipe(x0, x1, y, r) { const q = g.createLinearGradient(0, y - r, 0, y + r); q.addColorStop(0, '#2b2720'); q.addColorStop(.28, '#c4bba6'); q.addColorStop(.45, '#8b8371'); q.addColorStop(1, '#1d1a15'); g.fillStyle = q; g.fillRect(x0, y - r, x1 - x0, r * 2); for (const x of [x0, x1 - 9]) { g.save(); g.translate(0, y); g.scale(1, 1.32); g.translate(0, -y); g.fillStyle = q; g.fillRect(x, y - r, 9, r * 2); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(x, y - r, 9, r * 2); g.restore(); } },
    vents(x, y, w, n, gap = 5) { for (let i = 0; i < n; i++) { g.fillStyle = '#0f0d0a'; g.fillRect(x, y + i * gap, w, 2.4); g.fillStyle = 'rgba(255,248,226,.4)'; g.fillRect(x, y + i * gap + 2.4, w, .8); } },
    hazard(x, y, w, h) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#b98d22'; g.fillRect(x, y, w, h); g.fillStyle = '#1a1813'; for (let i = -h; i < w + h; i += h * 1.6) { path([[x + i, y + h], [x + i + h * .8, y + h], [x + i + h * 1.8, y], [x + i + h, y]]); g.fill(); } g.globalAlpha = .35; g.fillStyle = pat; g.fillRect(x, y, w, h); g.restore(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1; g.strokeRect(x, y, w, h); },
    stamp(t, x, y, size, col = 'rgba(28,24,18,.8)') { g.font = size + 'px Michroma, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,248,226,.4)'; g.fillText(t, x, y + 1); g.fillStyle = col; g.fillText(t, x, y); },
    dial(x, y, r) { for (const [k, a, b] of [[r + 9, '#c9c0aa', '#2b2720'], [r + 5, '#2b2720', '#8d8573'], [r + 1.5, '#000', '#000']]) { const q = g.createLinearGradient(0, y - k, 0, y + k); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, k, 0, 7); g.fill(); } const q = g.createRadialGradient(x, y - r * .4, 0, x, y, r); q.addColorStop(0, '#1b4024'); q.addColorStop(1, '#06120a'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }; return G;
}
export function arenaFrame(cv) {
  const f = pen(1280, 800), { box } = f;
  f.plate([[0, 0], [14, 0], [14, 730], [0, 730]], -.12); f.plate([[1266, 0], [1280, 0], [1280, 730], [1266, 730]], -.12); f.plate([[0, 0], [1280, 0], [1280, 13], [0, 13]], -.08);
  f.plate([[0, 0], [292, 0], [268, 34], [246, 74], [70, 74], [52, 94], [52, 436], [36, 456], [0, 456]]); f.plate([[1280, 0], [1000, 0], [1022, 30], [1106, 36], [1136, 92], [1190, 128], [1280, 128]]);
  f.lcd(18, 14, 218, 46); for (const p of [[258, 14], [9, 88], [9, 444], [42, 444]]) f.bolt(...p, 3.6); for (const p of [[1012, 12], [1270, 118], [1200, 118], [1270, 12]]) f.bolt(...p, 3.6); f.dial(1212, 62, 46); f.vents(1118, 40, 24, 5);
  f.plate([[0, 728], [500, 728], [512, 738], [560, 738], [572, 728], [1280, 728], [1280, 800], [0, 800]], 0, 4); f.pipe(488, 584, 766, 13); f.pipe(912, 966, 766, 13); f.lcd(22, 742, 456, 44); f.lcd(594, 742, 308, 44); f.lcd(976, 742, 132, 44); for (const p of [[10, 738], [10, 790], [1270, 738], [1270, 790], [948, 740], [948, 792], [534, 746], [534, 788]]) f.bolt(...p, 4); f.hazard(1118, 738, 142, 7); return f.c;
}
export function hangarFrame() {
  const f = pen(1280, 800);
  f.plate([[0, 100], [15, 100], [15, 800], [0, 800]], -.12); f.plate([[1265, 100], [1280, 100], [1280, 800], [1265, 800]], -.12); f.plate([[0, 752], [1280, 752], [1280, 800], [0, 800]], 0, 4);
  f.plate([[0, 0], [1280, 0], [1280, 112], [900, 112], [872, 96], [408, 96], [380, 112], [0, 112]], 0, 4); f.pipe(330, 436, 56, 12); f.pipe(844, 950, 56, 12); f.plate(f.box(428, 6, 424, 86, 16), -.22, 3); f.hazard(446, 80, 388, 6); f.lcd(34, 18, 288, 76); f.lcd(958, 18, 288, 76); for (const p of [[14, 14], [14, 100], [342, 14], [342, 100], [938, 14], [938, 100], [1266, 14], [1266, 100], [440, 18], [840, 18]]) f.bolt(...p, 4.4);
  f.plate([[0, 108], [1280, 108], [1280, 152], [0, 152]], -.1, 3); for (const p of [[14, 130], [1266, 130]]) f.bolt(...p, 5); f.lcd(24, 763, 860, 26, 3); f.lcd(902, 763, 354, 26, 3); for (const p of [[10, 776], [893, 776], [1270, 776]]) f.bolt(...p, 3.6); return f.c;
}
// The counter that comes down when you bring something home: a steel box with two displays and a slot the slugs fall out of.
let pay; export function payPanel() {
  if (pay) return pay; const f = pen(520, 236), { g, box } = f; for (const x of [118, 402]) { g.save(); g.translate(x, 0); g.rotate(Math.PI / 2); f.pipe(-4, 40, 0, 9); g.restore(); }
  f.plate(box(14, 24, 492, 196, 16), 0, 4); f.hazard(34, 34, 452, 7); f.lcd(40, 76, 440, 72); f.lcd(40, 162, 300, 26, 3); for (const p of [[28, 58], [492, 58], [28, 206], [492, 206]]) f.bolt(...p, 4.4); f.vents(364, 166, 112, 4, 6);
  g.fillStyle = '#0b0907'; g.fillRect(110, 204, 300, 10); g.fillStyle = 'rgba(255,248,226,.45)'; g.fillRect(110, 214, 300, 1.2); return pay = f.c;
}
// The game's name, cut from plate and lit from above.
export function logo(w = 400, h = 70) {
  const c = canvas(w * 2, h * 2), g = c.getContext('2d'); g.scale(2, 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(w / 2, h / 2 + 2); g.transform(1, 0, -.12, 1, 0, 0); let s = Math.round(h * .92); do { g.font = --s + 'px Michroma, sans-serif'; } while (g.measureText('Z-BLASTER').width > w - 26); g.lineJoin = 'round';
  g.shadowColor = '#000'; g.shadowBlur = 14; g.strokeStyle = '#100d0a'; g.lineWidth = 9; g.strokeText('Z-BLASTER', 0, 0); g.shadowBlur = 0; let q = g.createLinearGradient(0, -s / 2, 0, s / 2); q.addColorStop(0, '#fffaf0'); q.addColorStop(.46, '#a9a294'); q.addColorStop(.5, '#4c473e'); q.addColorStop(.56, '#8d2a1a'); q.addColorStop(1, '#e2603a'); g.fillStyle = q; g.fillText('Z-BLASTER', 0, 0); g.strokeStyle = 'rgba(255,250,235,.55)'; g.lineWidth = .8; g.strokeText('Z-BLASTER', 0, 0); g.restore(); return c;
}
