// Billboards for Compare The Man And Van, drawn here in the colours of comparethemanandvan.co.uk.
import * as THREE from 'three';
import { Build, mesh } from './kit.js';
import { canvas, tex } from './textures.js';

const ORANGE = '#f24f13', PALE = '#ffb597', INK = '#14110f', FACE = '"Archivo", "Libre Franklin", "Helvetica Neue", Arial, sans-serif', PW = 1536, PH = 256, SITE = 'comparethemanandvan.co.uk';
export const LINES = ['Compare quotes instantly', 'Vetted & insured drivers', 'Book online in minutes'];
// Text squeezed or stretched to an exact width, so it looks the same with any of the fonts above.
function fit(g, s, x, y, size, w, col) { g.font = `700 ${size}px ${FACE}`; g.textAlign = 'left'; g.fillStyle = col; g.save(); g.translate(x, y); g.scale(w / g.measureText(s).width, 1); g.fillText(s, 0, 0); if (col === INK) { g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeText(s, 0, 0); } g.restore(); }
// The name on two lines of the same width, with the pale "&".
function name(g, x, y, h, main, amp) { const w = h * 3.2, k = h / 50; fit(g, 'COMPARE THE', x, y + 16.5 * k, 21.5 * k, w, main); g.font = `700 ${34 * k}px ${FACE}`; const p = ['MAN', '&', 'VAN'].map(s => g.measureText(s).width), t = p[0] + p[1] + p[2]; let X = x; ['MAN', '&', 'VAN'].forEach((s, i) => { const q = p[i] / t * w; fit(g, s, X, y + 49 * k, 34 * k, q, i === 1 ? amp : main); X += q; }); }
function van(g, x, y, k) { // a plain panel van, seen from the side
  g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = 'rgba(20,17,15,.35)'; g.beginPath(); g.ellipse(150, 142, 158, 9, 0, 0, 7); g.fill();
  g.fillStyle = '#e9e5df'; g.beginPath(); g.moveTo(8, 12); g.quadraticCurveTo(8, 4, 18, 4); g.lineTo(196, 4); g.quadraticCurveTo(214, 5, 226, 20); g.lineTo(254, 62); g.quadraticCurveTo(290, 68, 294, 88); g.lineTo(296, 122); g.lineTo(8, 122); g.closePath(); g.fill();
  g.fillStyle = INK; g.beginPath(); g.moveTo(190, 20); g.lineTo(207, 20); g.quadraticCurveTo(213, 21, 217, 28); g.lineTo(237, 60); g.lineTo(190, 60); g.closePath(); g.fill(); g.fillRect(8, 114, 288, 9); g.fillStyle = ORANGE; g.fillRect(8, 76, 168, 16); g.fillStyle = '#d9d3cc'; g.fillRect(177, 14, 2.5, 100); g.fillRect(92, 14, 2.5, 60); g.fillRect(192, 72, 14, 4); g.fillStyle = '#ffd98a'; g.fillRect(284, 84, 10, 12);
  for (const q of [62, 240]) { g.fillStyle = INK; g.beginPath(); g.arc(q, 120, 25, 0, 7); g.fill(); g.fillStyle = '#b9b4ae'; g.beginPath(); g.arc(q, 120, 12, 0, 7); g.fill(); } g.restore();
}
// kind 0: the name and a van on orange. kind 1 to 3: one of the lines above and the web address on white.
function art(kind) {
  const c = canvas(PW, PH), g = c.getContext('2d'); g.fillStyle = kind ? '#efebe4' : ORANGE; g.fillRect(0, 0, PW, PH);
  if (!kind) { name(g, 70, 26, 204, '#fff', PALE); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 5; i++) g.fillRect(800 + i * 26 + (i % 2) * 34, 66 + i * 30, 210 - i * 22, 9); van(g, 1030, 20, 1.45); }
  else { g.font = `700 118px ${FACE}`; const w = Math.min(PW - 110, g.measureText(LINES[kind - 1]).width); fit(g, LINES[kind - 1], (PW - w) / 2, 116, 118, w, INK); g.fillStyle = ORANGE; g.fillRect(0, 154, PW, 102); g.font = `700 84px ${FACE}`; const v = Math.min(PW - 110, g.measureText(SITE).width * 1.04); fit(g, SITE, (PW - v) / 2, 230, 84, v, '#fff'); }
  // Dust in the corners and a few runs of rust, so it belongs on these walls. The lettering stays clean.
  let s = kind * 77 + 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = r() * PW, h = 14 + r() * 46, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(92,48,24,.5)'); q.addColorStop(1, 'rgba(92,48,24,0)'); g.fillStyle = q; g.fillRect(x, 0, 2 + r() * 7, h); }
  for (const [x, y] of [[0, 0], [PW, 0], [0, PH], [PW, PH]]) { const q = g.createRadialGradient(x, y, 0, x, y, 170); q.addColorStop(0, 'rgba(40,30,22,.5)'); q.addColorStop(1, 'rgba(40,30,22,0)'); g.fillStyle = q; g.fillRect(0, 0, PW, PH); } return c;
}
const kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
const face = kind => once('f' + kind, () => { const t = tex(art(kind), { srgb: true, repeat: false }); t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .95, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .22 }); });
// The steel frame: 6 wide by 1 high, on legs, with lamps along the bottom edge.
const frame = (w, h) => once('b' + w, () => { const b = new Build({ a: '#6c6a65', b: '#4e4c48' }), x = w / 2 + 3, y = h / 2 + 3; b.box(w + 12, 5, 7, 'steel', [0, y, 0], null, 1).box(w + 12, 5, 7, 'steel', [0, -y, 0], null, 1).box(w + 4, h + 4, 3, 'gun', [0, 0, -3], null, .6); for (const s of [-1, 1]) b.box(5, h + 11, 7, 'steel', [s * x, 0, 0], null, 1); for (let i = 0; i < 4; i++) { const q = (i - 1.5) * w / 4; b.rod(1, 9, 'gun', [q, -y - 1, 6], 'z', 8).box(13, 3, 4, 'dark', [q, -y, 11], null, .6).box(10, 1.4, 2.6, 'lamp', [q, -y + 1.9, 10.4], null, .2); } return b.bake(1 / 90); });
export function billboard(kind, mat, w = 330) { const h = w / 6, g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face(kind)); p.position.z = 1.4; p.receiveShadow = true; g.add(mesh(frame(w, h), mat), p); return g; }
