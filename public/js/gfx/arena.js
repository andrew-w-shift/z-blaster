// Builds one arena: floor, hazard kerb, machinery round the outside, walls, barrels, gates and the turret.
import * as THREE from 'three';
import { W, H, sector } from '../../shared/defs.js';
import { GATES, rng } from '../../shared/sim.js';
import { Build, makeMaterial, mesh } from './kit.js';
import { groundMaps, canvas, tex, noise } from './textures.js';
import { MINE } from './models.js';

import { billboard, LINES } from './ads.js';
const PI = Math.PI, Y = { axis: 'y' }, oct = (w, d, c) => [[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]];
const GREY = ['#ffe6c4', 3.3, [-.5, .8, .42]], SKY = ['#8a93a0', '#d9cdb8', '#57504a'];
export const FLOOR = {
  plate: { ground: { type: 'plate', seed: 11, cols: [[106, 104, 98], [84, 82, 78]], rough: .55, metal: .45 }, rep: 340, sun: GREY, hemi: ['#a9b1ba', '#5c5248', 1], wall: '#77756f', smoke: '#8f8a82' },
  grate: { ground: { type: 'grate', seed: 5, cols: [[74, 76, 78], [58, 60, 60]], rough: .5, metal: .5 }, rep: 300, sun: ['#e6ecf0', 3.4, [.45, .8, .45]], hemi: ['#9fb0bc', '#4a4640', 1.05], wall: '#6d716f', smoke: '#7d8286' },
  dust: { ground: { type: 'sand', seed: 37, cols: [[136, 76, 50], [112, 58, 40]], rough: .95, metal: 0 }, rep: 560, sun: ['#ffd9b4', 3.6, [-.5, .74, .4]], hemi: ['#b9a79c', '#6e4434', 1], wall: '#7d6d62', smoke: '#a77a60' },
  sand: { ground: { type: 'sand', seed: 58, cols: [[176, 150, 108], [154, 126, 88]], rough: .95, metal: 0 }, rep: 560, sun: ['#ffeccb', 3.5, [.5, .76, .42]], hemi: ['#bcc2c8', '#80684a', 1], wall: '#7b7a74', smoke: '#c2a884' },
  lava: { ground: { type: 'lava', seed: 71, cols: [[58, 52, 50], [42, 38, 38]], rough: .8, metal: 0 }, rep: 420, sun: ['#ffc9a0', 3.1, [-.45, .8, .42]], hemi: ['#8e8c94', '#6e3a24', 1.15], wall: '#6b625c', smoke: '#6e625c' },
  ice: { ground: { type: 'ice', seed: 19, cols: [[150, 178, 194], [108, 142, 164]], rough: .34, metal: 0 }, rep: 460, sun: ['#eef6ff', 3, [.5, .8, .4]], hemi: ['#b9d2e6', '#64727c', 1], wall: '#808a90', smoke: '#c3d2dc' },
  stone: { ground: { type: 'stone', seed: 83, cols: [[158, 152, 138], [134, 128, 116]], rough: .85, metal: 0 }, rep: 380, sun: ['#fff0d8', 3.3, [-.5, .78, .45]], hemi: ['#b6bec6', '#746a5c', 1], wall: '#82807a', smoke: '#b8b0a2' }
};
export const skyFor = f => ({ sky: SKY, sun: FLOOR[f].sun, hemi: FLOOR[f].hemi });
const gc = new Map(); export const groundOf = f => { if (!gc.has(f)) gc.set(f, groundMaps(FLOOR[f].ground)); return gc.get(f); };

/* ---------- small shared textures ---------- */
const wear = (g, w, h, seed, amt) => { const n = noise(256, 12, 5, seed), im = g.getImageData(0, 0, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = n[(y & 255) * 256 + (x & 255)], i = (y * w + x) * 4, k = 1 - Math.max(0, v - .5) * amt; im.data[i] *= k; im.data[i + 1] *= k; im.data[i + 2] *= k; } g.putImageData(im, 0, 0); };
let sm, dm; const stripes = () => { if (sm) return sm; const c = canvas(256, 64), g = c.getContext('2d'); g.fillStyle = '#c99a26'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1b1a18'; for (let i = -2; i < 5; i++) { g.beginPath(); g.moveTo(i * 64, 64); g.lineTo(i * 64 + 32, 64); g.lineTo(i * 64 + 96, 0); g.lineTo(i * 64 + 64, 0); g.fill(); } wear(g, 256, 64, 4, 2.4); return sm = tex(c, { srgb: true }); };
const dashes = () => { if (dm) return dm; const c = canvas(64, 32), g = c.getContext('2d'); g.fillStyle = '#d9d6cc'; g.fillRect(4, 0, 34, 32); return dm = tex(c, { srgb: true }); };
function strip(t, x, z, len, wide, along, y, unit = 74) { const g = new THREE.PlaneGeometry(len, wide), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * Math.round(len / unit)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .8, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.set(-PI / 2, 0, along ? PI / 2 : 0); m.position.set(x, y, z); m.receiveShadow = true; return m; }

/* ---------- pieces ---------- */
// Credits are thick stamped brass slugs. Salvage is what is left of a mech: a gear, a bolt, bent plate and copper coil.
const BRASS = ['#a87c30', .9, .42, 0], OLD = ['#6b4c1c', .85, .6, 0], RUST = ['#8a4a26', .35, .8, 0], IRON = ['#7e8286', .9, .42, 0], sq = r => [[-r, -r], [-r, r], [r, r], [r, -r]];
const toothed = (n, r, R) => Array.from({ length: n * 4 }, (_, i) => { const a = (i + .5) / (n * 4) * Math.PI * 2, q = i % 4 < 2 ? R : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const slug = (b, p, r) => b.at(p, r, 1, () => b.plate(oct(14, 14, 4.2), 3.4, BRASS, [0, 0, 0], null, { axis: 'y', bevel: .8, hole: sq(2.1) }).plate(oct(9.4, 9.4, 2.8), 3.9, OLD, [0, 0, 0], null, { axis: 'y', bevel: .3, hole: sq(2.1) }));
export const BITS = [
  b => slug(b, [0, 0, 0]),
  b => b.plate(toothed(9, 6.2, 8.4), 3.4, IRON, [0, 0, 0], null, { bevel: .5, hole: sq(1.9) }).cyl(3.9, 3.9, 5.2, 'gun', [0, 0, 0], [Math.PI / 2, 0, 0], 18, .5),
  b => b.cyl(4.8, 4.8, 4, IRON, [0, 6, 0], null, 6, .5).cyl(2.5, 2.5, 13, RUST, [0, -2.4, 0], null, 14, .4).ring(2.6, .5, IRON, [0, -4, 0], [Math.PI / 2, 0, 0], 14).ring(2.6, .5, IRON, [0, -6.5, 0], [Math.PI / 2, 0, 0], 14),
  b => b.box(15, 1.8, 10, IRON, [-2, -1, 0], [0, 0, .16], .5).box(8, 1.8, 10, RUST, [7, 2.4, 0], [0, 0, .85], .5).cyl(1.3, 1.3, 1.4, 'chrome', [-5, .2, 2.6], [0, 0, .16], 10, .2).cyl(1.3, 1.3, 1.4, 'chrome', [-5, .2, -2.6], [0, 0, .16], 10, .2),
  b => { for (let i = 0; i < 5; i++) b.ring(4.6, 1.1, 'copper', [0, (i - 2) * 2.5, 0], [Math.PI / 2 + .12, 0, 0], 18); b.cyl(2.6, 2.6, 15, 'gun', [0, 0, 0], null, 14, .4); }
];
const PIECE = {
  wall(b, o) { const L = Math.max(o.w, o.h), n = Math.max(2, Math.round(L * 2 / 24)), s = L * 2 / n; b.at([o.x, 0, o.y], [0, o.w >= o.h ? 0 : PI / 2, 0], 1, () => { b.box(L * 2, 24, 22, 'A', [0, 12, 0], null, 2).box(L * 2 + 1, 6, 25, 'gun', [0, 3, 0], null, 1); for (let i = 0; i < n; i++) b.box(s - 5, 3, 17, 'A', [-L + s * (i + .5), 25, 0], null, .9).box(s - 9, 11, 23.6, 'gun', [-L + s * (i + .5), 14, 0], null, .8); }); },
  tanks(b, o) { const h = o.w >= o.h, L = Math.max(o.w, o.h) * 2, n = Math.round(L / 30); b.box(o.w * 2 + 2, 5, o.h * 2 + 2, 'gun', [o.x, 2.5, o.y], null, 1); for (let i = 0; i < n; i++) { const p = -L / 2 + L / n * (i + .5), x = o.x + (h ? p : 0), z = o.y + (h ? 0 : p); b.lathe([[0, 40], [5, 39.4], [11, 36], [13.4, 31], [13.4, 7], [12, 4], [0, 4]], 'A', [x, 0, z], null, 26).ring(13.6, 1, 'gun', [x, 13, z], [PI / 2, 0, 0], 26).ring(13.6, 1, 'gun', [x, 27, z], [PI / 2, 0, 0], 26).cyl(3.4, 3.4, 4, 'steel', [x, 41, z], null, 12); } },
  block(b, o) { b.plate(oct(68, 68, 10), 26, 'conc', [o.x, 13, o.y], null, { ...Y, bevel: 3 }).plate(oct(54, 54, 9), 4, 'gun', [o.x, 28, o.y], null, { ...Y, bevel: 1 }).ring(20, 1.4, 'hazard', [o.x, 30, o.y], [PI / 2, 0, 0], 40); for (const [x, z] of [[22, 22], [-22, 22], [22, -22], [-22, -22]]) b.cyl(2.6, 2.6, 2, 'steel', [o.x + x, 30.6, o.y + z], null, 12); },
  barrels(b) { for (const [x, z, r] of [[-12, -12, 0], [12, -12.4, .6], [-12.4, 12, 1.2], [12, 12, 2]]) { b.cyl(11.2, 11.2, 28, ['#8d7d34', .35, .5, 0], [x, 14, z], [0, r, 0], 26, 1.2); for (const y of [9, 19]) b.ring(11.3, .9, ['#6f6228', .4, .5, 0], [x, y, z], [PI / 2, 0, 0], 26); b.ring(10, .9, ['#a5944a', .5, .4, 0], [x, 28, z], [PI / 2, 0, 0], 26).cyl(2, 2, 1.4, 'steel', [x + 5 * Math.cos(r), 28.4, z + 5 * Math.sin(r)], null, 10); } },
  crate(b) { b.box(25, 23, 25, 'wood', [0, 12, 0], null, .8); for (const s of [-1, 1]) { for (const k of [-1, 1]) b.box(4, 24.6, 4, ['#6d4f30', 0, .8, 0], [s * 11.4, 12, k * 11.4], null, .5); b.box(27, 4, 3, ['#7a5a38', 0, .8, 0], [0, 21.8, s * 12], null, .4).box(3, 4, 27, ['#7a5a38', 0, .8, 0], [s * 12, 21.8, 0], null, .4).box(27, 4, 3, ['#7a5a38', 0, .8, 0], [0, 2.6, s * 12], null, .4).box(30, 3.4, 1.4, ['#7a5a38', 0, .8, 0], [0, 12, s * 12.9], [0, 0, .68], .3).box(1.4, 3.4, 30, ['#7a5a38', 0, .8, 0], [s * 12.9, 12, 0], [.68, 0, 0], .3); } for (let i = -2; i <= 2; i++) b.box(4.2, 1, 23, ['#94734c', 0, .8, 0], [i * 4.7, 23.8, 0], null, .3); },
  strong(b) { b.box(34, 28, 34, 'gun', [0, 15, 0], null, 1.4); for (const s of [-1, 1]) { for (const k of [-1, 1]) b.box(6, 31, 6, 'steel', [s * 15.6, 15.5, k * 15.6], null, .8); b.box(26, 5, 1.6, 'hazard', [0, 15, s * 17.4], null, .3).box(1.6, 5, 26, 'hazard', [s * 17.4, 15, 0], null, .3); } b.box(30, 3, 30, 'steel', [0, 29.6, 0], null, .8).box(10, 2.4, 10, 'dark', [0, 31.4, 0], null, .5).ring(6, 1, 'hazard', [0, 32.8, 0], [PI / 2, 0, 0], 20); },
  cash(b) { for (const [x, z, n] of [[-7.5, -4, 3], [7.5, -5, 2], [0, 8, 4]]) for (let i = 0; i < n; i++) slug(b, [x + (i % 2) * .9, 2 + i * 3.7, z - (i % 3) * .5], [0, i * .7 + x, 0]); },
  repair(b) { b.box(24, 14, 18, ['#d8d6cc', .2, .5, 0], [0, 8, 0], null, 1.4).box(13, 1.6, 4.4, ['#1f9a3a', 0, .6, .5], [0, 15.6, 0], null, .3).box(4.4, 1.6, 13, ['#1f9a3a', 0, .6, .5], [0, 15.6, 0], null, .3).box(12, 3, 3, 'gun', [0, 8, 10], null, .5); },
  ammo(b) { b.box(26, 14, 15, 'olive', [0, 8, 0], null, 1).box(27, 3, 16, 'gun', [0, 15, 0], null, .6); for (let i = -2; i <= 2; i++) b.cyl(1.8, 1.8, 9, 'brass', [i * 4.6, 20, 0], null, 12, .3).cyl(.4, 1.8, 4, 'copper', [i * 4.6, 26, 0], null, 12); },
  salvage(b) { b.box(17, 3, 12, 'steel', [-3, 2, 2], [0, .4, .1], .6).box(13, 3, 9, 'gun', [4, 5, -4], [.2, -.7, .15], .6).box(9, 2.4, 14, 'A', [1, 8, 3], [.1, 1.1, -.2], .5).cyl(5, 5, 3, 'copper', [-6, 6.5, -5], [.5, 0, .3], 6, .4).ring(5, 1.8, 'chrome', [6, 9.5, 5], [1.1, .3, 0], 18).cyl(1.6, 1.6, 17, 'steel', [-2, 10, -1], [0, .5, 1.3], 10); },
  special(b) { b.cyl(8, 8, 20, 'steel', [0, 11, 0], null, 24, 1).cyl(8.4, 8.4, 9, ['#2f8fe0', .1, .3, .9], [0, 11, 0], null, 24, .4).ring(8.6, 1, 'gun', [0, 6, 0], [PI / 2, 0, 0], 24).ring(8.6, 1, 'gun', [0, 16, 0], [PI / 2, 0, 0], 24).cyl(3, 4, 4, 'dark', [0, 22.5, 0], null, 14); },
  head(b) { b.cyl(13, 15, 8, 'gun', [0, 4, 0], null, 26, 1.2).plate([[14, 0], [16, 6], [8, 14], [-10, 14], [-15, 6], [-13, 0]], 19, 'A', [0, 8, 0], null, { bevel: 1.8 }).box(8, 3, 10, 'hazard', [-3, 22.6, 0], null, .6).ball(2.2, 'hot', [13, 16, 0], [.6, 1, 1], 12); b.mirror(() => b.box(12, 8, 7, 'gun', [4, 14, 12.6], null, 1).rod(2.4, 24, 'steel', [21, 14, 12.6]).rod(3.4, 6, 'dark', [31, 14, 12.6])); },
  gate(b) { b.plate(oct(70, 70, 15), 4, 'gun', [0, 1.4, 0], null, { ...Y, bevel: 1 }).plate(oct(60, 60, 13), 2, 'steel', [0, 3.6, 0], null, { ...Y, bevel: .6 }).plate(oct(46, 46, 11), 1.6, 'dark', [0, 4.6, 0], null, { ...Y, bevel: .4 }); for (let i = 0; i < 4; i++) b.at([0, 0, 0], [0, i * PI / 2 + PI / 4, 0], 1, () => b.box(9, 2.4, 16, 'steel', [32, 4.4, 0], null, .7).cyl(2.2, 2.2, 2, 'chrome', [32, 6, 0], null, 12)); for (let i = 0; i < 3; i++) b.at([i * 11 - 13, 5.6, 0], null, 1, () => b.mirror(() => b.box(4, 1, 15, 'glow', [0, 0, 5.4], [0, -.7, 0], .2))); }
};
const cache = new Map(), piece = (k, a = '#77756f') => { if (!cache.has(k + a)) { const b = new Build({ a, b: '#5c5a55' }); PIECE[k](b); cache.set(k + a, b.bake(1 / 90)); } return cache.get(k + a); };
export const crateMesh = (m, big) => mesh(piece(big ? 'strong' : 'crate'), m), itemMesh = (m, k) => mesh(piece(k), m), mineMesh = m => mesh(minegeo(), m); const minegeo = () => { if (!cache.has('mine')) { const b = new Build({ a: '#666', b: '#444' }); MINE(b); cache.set('mine', b.bake()); } return cache.get('mine'); };

// Machinery behind the kerb. The same for every arena, so it is only built once.
function surround() {
  if (cache.has('out')) return cache.get('out'); const b = new Build({ a: '#6c6a65', b: '#4e4c48' }), R = rng(12);
  b.box(W + 40, 7, 20, 'gun', [W / 2, 0, -10], null, 1.4).box(W + 40, 7, 20, 'gun', [W / 2, 0, H + 10], null, 1.4).box(20, 7, H, 'gun', [-10, 0, H / 2], null, 1.4).box(20, 7, H, 'gun', [W + 10, 0, H / 2], null, 1.4);
  for (let i = 0; i < 12; i++) { const x = (i + .5) * W / 12, door = Math.abs(x - W / 2) < 60; if (!door) { b.box(96, 66, 30, 'A', [x, 33, -38], null, 2.4).box(100, 6, 36, 'gun', [x, 68, -38], null, 1.2).box(100, 7, 34, 'gun', [x, 4, -38], null, 1.2); for (let k = 0; k < 6; k++) b.box(5, 9, 2.4, 'gun', [x - 40 + k * 16, 60, -23], null, .5); } b.box(12, 78, 40, 'B', [i * W / 12, 39, -38], null, 2).box(8, 5, 3, 'lamp', [i * W / 12, 66, -17], null, .5); }
  b.box(12, 78, 40, 'B', [W, 39, -38], null, 2);
  for (const s of [0, 1]) b.at([s ? W : 0, 0, 0], null, [s ? 1 : -1, 1, 1], () => { // side towers
    for (let i = 0; i < 9; i++) { const z = (i + .5) * H / 9 - 6; if (Math.abs(z - H / 2) < 50) { continue; } b.box(46, 34 + (i % 3) * 7, 70, i % 2 ? 'A' : 'B', [46, 17, z], null, 2.6).box(50, 5, 74, 'gun', [46, 36 + (i % 3) * 7, z], null, 1.4); const q = R(); if (q < .4) for (let k = 0; k < 4; k++) b.box(34, 2.4, 6, 'dark', [46, 39 + (i % 3) * 7, z - 21 + k * 14], null, .5); else if (q < .7) b.cyl(14, 15, 14, 'gun', [44, 44 + (i % 3) * 7, z], null, 28, 1.6).cyl(11, 11, 2, 'dark', [44, 51 + (i % 3) * 7, z], null, 24, .3); else b.rod(4, 62, 'steel', [38, 43 + (i % 3) * 7, z], 'z', 16).rod(3, 62, 'copper', [50, 42 + (i % 3) * 7, z], 'z', 14); b.box(3, 14, 40, 'gun', [22.6, 16, z], null, .8).box(2, 3, 12, 'lamp', [21.4, 25, z], null, .4); }
    for (const z of [H / 2 - 48, H / 2 + 48]) b.box(48, 46, 12, 'hazard', [46, 23, z], null, 1.6).box(52, 6, 15, 'gun', [46, 46, z], null, 1); b.box(48, 2, 84, 'dark', [46, 0, H / 2], null, .5); });
  for (const x of [W / 2 - 50, W / 2 + 50]) b.box(12, 74, 44, 'hazard', [x, 37, -38], null, 1.6); b.box(112, 12, 44, 'gun', [W / 2, 78, -38], null, 1.6).box(86, 2, 50, 'dark', [W / 2, 0, -38], null, .4);
  for (let i = 0; i < 24; i++) { const x = (i + .5) * W / 24; if (Math.abs(x - W / 2) > 50) b.box(W / 24 - 6, 12, 22, i % 2 ? 'A' : 'B', [x, 1, H + 32], null, 1.6); }
  const g = b.bake(1 / 90); cache.set('out', g); return g;
}
// Boards along the back wall.
const BOARDS = [['#8e2a1e', '#efe6d2', 'BOLT & SON', 'MECH PARTS'], ['#d0c8b4', '#2a2a28', 'OLD DOCK FREIGHT', 'WE CARRY ANYTHING'], ['#23445c', '#e8e2d0', 'NORTHSIDE', 'BATTERIES'], ['#c08e1c', '#1c1b18', 'HARD HAT AREA', 'WATCH FOR MINES'], ['#3f4a2c', '#e4dfc8', 'GREENLINE FUEL', 'OPEN ALL NIGHT'], ['#24262a', '#d9502c', 'Z-BLASTER', 'FREE FOR EVERYONE']];
function board(i) { const k = 'bd' + i; if (cache.has(k)) return cache.get(k); const [bg, fg, a, b] = BOARDS[i], c = canvas(512, 176), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 176); g.strokeStyle = fg; g.globalAlpha = .7; g.lineWidth = 6; g.strokeRect(12, 12, 488, 152); g.globalAlpha = 1; g.fillStyle = fg; g.textAlign = 'center'; let s = 54; do { g.font = `${s -= 2}px Michroma, sans-serif`; } while (g.measureText(a).width > 450); g.fillText(a, 256, 96); g.font = '600 32px Verdana, sans-serif'; g.fillText(b, 256, 142); wear(g, 512, 176, 30 + i, 2.6); const m = new THREE.MeshStandardMaterial({ map: tex(c, { srgb: true, repeat: false }), roughness: .7 }); cache.set(k, m); return m; }

export class Arena {
  constructor(scene, A, sx, sy) {
    this.scene = scene; this.A = A; this.f = FLOOR[A.floor]; const R = rng(A.seed ^ 991), g = this.group = new THREE.Group(); scene.add(g); this.mat = makeMaterial('#6cff7a', 1.5); this.own = [];
    g.add(mesh(surround(), this.mat)); const b = new Build({ a: this.f.wall, b: '#5c5a55' }); for (const o of A.obs) if (o.k !== 'barrels') PIECE[o.k](b, o); const body = b.bake(1 / 90); this.own.push(body); g.add(mesh(body, this.mat));
    this.barrels = new Map(); A.obs.forEach((o, i) => { if (o.k !== 'barrels') return; const m = mesh(piece('barrels'), this.mat); m.position.set(o.x, 0, o.y); m.rotation.y = R() * .5 - .25; g.add(m); this.barrels.set(i, m); });
    GATES.forEach((q, i) => { if (!A.gates[i]) { const c = mesh(piece('gateshut'), this.mat); c.position.set(q.x + q.dx * 72, 0, q.y + q.dy * 72); c.rotation.y = q.dx ? PI / 2 : 0; if (i !== 2) g.add(c); return; } const m = mesh(piece('gate'), this.mat); m.position.set(q.x, 0, q.y); m.rotation.y = -Math.atan2(q.dy, q.dx); g.add(m); });
    if (A.mid === 'turret') { this.head = mesh(piece('head', '#8a5a3a'), this.mat); this.head.position.set(W / 2, 30, H / 2); g.add(this.head); }
    const s = stripes(), k = (...a) => g.add(strip(s, ...a)); k(W / 2, -10, W + 40, 20, 0, 3.7); k(W / 2, H + 10, W + 40, 20, 0, 3.7); k(-10, H / 2, H, 20, 1, 3.7); k(W + 10, H / 2, H, 20, 1, 3.7);
    if (A.zone) { const z = A.zone, d = R() < .5 ? s : dashes(), u = d === s ? 60 : 22, w = d === s ? 13 : 9; for (const q of [-1, 1]) g.add(strip(d, z.x, z.y + q * z.h, z.w * 2 + w, w, 0, .6, u), strip(d, z.x + q * z.w, z.y, z.h * 2 - w, w, 1, .6, u)); }
    [1, 2, 3, 8, 9, 10].forEach((n, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(92, 32), board((A.seed + i) % BOARDS.length)); m.position.set((n + .5) * W / 12, 33, -21.4); m.receiveShadow = true; g.add(m); });
    for (const s of [-1, 1]) { const m = billboard((s < 0) === (A.seed % 2 < 1) ? 0 : 1 + A.seed % LINES.length, this.mat); m.position.set(W / 2 + s * 262, 92, -76); m.rotation.x = -.8; g.add(m); } // two big billboards above the wall, one each side of the gate
    this.ground(R, sector(sx, sy));
  }
  ground(R, name) {
    const { A, f } = this, k = .8, PAD = 24, X = W + PAD * 2, Z = H + PAD * 2, G = groundOf(A.floor), c = canvas(X * k, Z * k), g = c.getContext('2d'), soft = ['sand', 'ice', 'lava'].includes(f.ground.type); g.scale(k, k); g.translate(PAD, PAD); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(-PAD, -PAD, X, Z);
    if (!soft) { g.fillStyle = 'rgba(206,200,184,.4)'; g.font = '58px Michroma, sans-serif'; g.textAlign = 'center'; g.fillText(name, 120, 90); g.save(); g.translate(W - 120, H - 90); g.rotate(PI); g.fillText(name, 0, 0); g.restore(); }
    for (let i = 0; i < 46; i++) { const x = R() * W, y = R() * H, r = 30 + R() * 150, q = g.createRadialGradient(x, y, 0, x, y, r), a = R() * .3; q.addColorStop(0, i % 3 ? `rgba(34,30,27,${a + .08})` : `rgba(196,186,166,${a * .7})`); q.addColorStop(1, 'rgba(60,54,48,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(30,27,25,${.1 + R() * .22})`; g.lineWidth = 1 + R() * 3; let x = R() * W, y = R() * H; const a = R() * 7, l = 20 + R() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const ao = canvas(c.width, c.height), a = ao.getContext('2d'); a.scale(k, k); a.translate(PAD, PAD); a.fillStyle = '#000'; for (const o of A.obs) a.fillRect(o.x - o.w - 4, o.y - o.h - 4, o.w * 2 + 8, o.h * 2 + 8); for (const r of [[-PAD, -PAD, X, PAD + 10], [-PAD, H - 6, X, PAD], [-PAD, 0, PAD + 6, H], [W - 6, 0, PAD, H]]) a.fillRect(...r); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'blur(12px)'; g.globalAlpha = .66; g.drawImage(ao, 0, 0); g.restore();
    const macro = tex(c, { repeat: false }), mat = new THREE.MeshStandardMaterial({ map: G.map, normalMap: G.normal, roughnessMap: G.rough, metalness: f.ground.metal, roughness: 1, normalScale: new THREE.Vector2(.9, .9), envMapIntensity: .7 }); if (G.glow) { mat.emissiveMap = G.glow; mat.emissive = new THREE.Color('#ff6a1e'); mat.emissiveIntensity = 1.5; }
    mat.onBeforeCompile = s => { s.uniforms.uMacro = { value: macro }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvM = position.xy / vec2(${X}., ${Z}.) + .5;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; uniform sampler2D uMacro;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(uMacro, vM).rgb * 2.;'); }; mat.customProgramCacheKey = () => 'floor' + !!G.glow;
    const gm = new THREE.PlaneGeometry(X, Z), uv = gm.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * X / f.rep, uv.getY(i) * Z / f.rep); const m = new THREE.Mesh(gm, mat); m.rotation.x = -PI / 2; m.position.set(W / 2, 0, H / 2); m.receiveShadow = true; this.group.add(m); this.own.push(gm, mat, macro);
  }
  barrel(i, up) { const m = this.barrels.get(i); if (m) m.visible = up; }
  dispose() { this.scene.remove(this.group); for (const o of this.own) o.dispose(); this.mat.dispose(); }
}
PIECE.gateshut = b => { b.box(86, 40, 8, 'gun', [0, 20, 0], null, 1.4); for (let i = 0; i < 5; i++) b.box(82, 4, 10, 'A', [0, 7 + i * 7, 0], null, .8); };
