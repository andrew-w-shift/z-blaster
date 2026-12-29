// Arena layouts and mech movement. Must stay deterministic: the browser replays it for prediction.
import { W, H, FLOORS, GRID } from './defs.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const turnTo = (from, to, max) => { const d = wrap(to - from); return wrap(from + Math.max(-max, Math.min(max, d))); };

// Gates sit in the middle of each side: 0 north, 1 east, 2 south, 3 west.
export const GATES = [{ x: W / 2, y: 36, dx: 0, dy: -1 }, { x: W - 36, y: H / 2, dx: 1, dy: 0 }, { x: W / 2, y: H - 36, dx: 0, dy: 1 }, { x: 36, y: H / 2, dx: -1, dy: 0 }];
const DRY = FLOORS.filter(f => f !== 'lava'); // rusty enemies are hard to see on lava
const T = 13; // half thickness of a wall

/* The same division and sector always give the same arena.
   Obstacles are boxes: { x, y, w, h, k } with half sizes. k: wall, tanks, barrels (can be blown up), block. */
// Two arenas in each division are full of crates and draw a crowd. Four are quiet. The rest are in between.
export const kindOf = (div, x, y) => { const c = [[0, 0], [2, 0], [2, 2], [0, 2]][(div * 3 + 1) % 4], e = [[1, 0], [2, 1], [1, 2], [0, 1]][div % 4], is = q => q[0] === x && q[1] === y; return (x === 1 && y === 1) || is(c) ? 'rich' : x !== 1 && y !== 1 || is(e) ? 'quiet' : 'normal'; };
// salt: a room of a Salvage Run, laid out from that number. bare: without walls, for a boss
export function makeArena(div, gx, gy, salt = 0, bare = false) {
  if (salt) for (let n = 0; ; n++) { const a = tryArena(rng(salt * 7 + n * 7919), 'none', LAYOUTS[(salt * 31 >> 3) % LAYOUTS.length]); if (a) { if (bare) a.obs = a.obs.filter(o => o.k === 'tanks' || o.k === 'barrels'); return Object.assign(a, { seed: salt, salt, bare, kind: 'none', gates: [true, true, true, true], floor: DRY[salt % DRY.length] }); } }
  const seed = div * 977 + gx * 131 + gy * 31 + 5, kind = kindOf(div, gx, gy);
  for (let n = 0; ; n++) { const a = tryArena(rng(seed + n * 7919), kind); if (a) return Object.assign(a, { seed, kind, gates: [gy > 0, gx < GRID - 1, gy < GRID - 1, gx > 0], floor: FLOORS[(gx + gy * 3 + div * 2) % FLOORS.length] }); }
}
// How the rooms of a Salvage Run are laid out. Everything is there twice, the second time turned by half a circle.
export const LAYOUTS = ['mixed', 'mixed', 'pillars', 'lanes', 'court', 'depot', 'zigzag', 'yard', 'cross', 'open'];
const LAY = {
  pillars(put, j) { for (const [x, y] of [[.22, .27], [.4, .27], [.61, .27], [.79, .27], [.26, .5]]) put(W * x + j(18), H * y + j(18), 22, 22, 'pillar'); },
  lanes(put, j, R) { const y = H * .32 + j(20), a = 120 + R() * 30; put(W * .3, y, a, T, 'wall'); put(W * .7, y, a, T, 'wall'); if (R() < .5) put(W * .14, H * .5 - 12, 22, 22, 'pillar'); },
  court(put, j, R) { const x = 205 + R() * 40, y = 155 + R() * 15, a = 58, b = 34; put(W / 2 - x + a, H / 2 - y, a, T, 'wall', 1); put(W / 2 - x + T, H / 2 - y + b + T, T, b, 'wall', 1); put(W / 2 + x - a, H / 2 - y, a, T, 'wall', 2); put(W / 2 + x - T, H / 2 - y + b + T, T, b, 'wall', 2); },
  depot(put, j) { put(W * .26 + j(30), H * .3 + j(16), 62, 30, 'stack'); for (const [x, y] of [[.44, .22], [.64, .26], [.83, .3], [.13, .3]]) put(W * x + j(24), H * y + j(20), 25, 25, 'barrels'); },
  zigzag(put, j) { put(W * .23 + j(16), H * .32, T, 100, 'wall'); put(W * .37 + j(10), H * .69, T, 100, 'wall'); },
  yard(put, j) { put(W * .25 + j(24), H * .25 + j(14), 62, 30, 'stack'); put(W * .73 + j(24), H * .27 + j(14), 62, 30, 'stack'); put(W * .3 + j(20), H * .53, 30, 62, 'stack'); },
  cross(put, j, R) { const a = 60 + R() * 14; put(W / 2 - 145 - a, H / 2, a, T, 'wall'); put(W / 2, H * .29, T, 36, 'wall'); put(W * .25 + j(24), H * .25 + j(14), 22, 22, 'pillar'); put(W * .75 + j(24), H * .25 + j(14), 22, 22, 'pillar'); },
  open(put, j) { put(W * .24 + j(50), H * .28 + j(30), 25, 25, 'barrels'); }
};
function tryArena(R, kind, lay = 'mixed') {
  const obs = []; let group = 0; const pick = a => a[Math.floor(R() * a.length)];
  const put = (x, y, w, h, k, g) => { obs.push({ x, y, w, h, k, g }, { x: W - x, y: H - y, w, h, k, g: g + 100 }); };
  const shape = (x, y) => {
    const g = group++, a = 55 + Math.round(R() * 4) * 10, b = 45 + Math.round(R() * 3) * 10, s = R() < .5 ? 1 : -1, q = R() < .5 ? 1 : -1;
    switch (pick(['L', 'L', 'T', 'I', 'J'])) {
      case 'L': put(x, y, a, T, 'wall', g); put(x + s * (a - T), y + q * (b + T), T, b, 'wall', g); break;
      case 'T': put(x, y, a, T, 'wall', g); put(x, y + q * (b + T), T, b, 'wall', g); break;
      case 'I': put(x, y, a + 20, T, 'wall', g); break;
      case 'J': put(x, y, T, b + 25, 'wall', g); break;
    }
  };
  if (lay === 'mixed') { shape(W * (.2 + R() * .1), H * (.24 + R() * .1)); shape(W * (.72 + R() * .08), H * (.24 + R() * .1)); } else { group = 10; LAY[lay]((x, y, w, h, k, g) => put(Math.round(x), Math.round(y), Math.round(w), h, k, g ?? group++), n => (R() - .5) * n, R); }
  if (R() < .55) put(W * (.34 + R() * .04), 34, 52, 16, 'tanks', group++); else put(34, H * (.24 + R() * .06), 16, 46, 'tanks', group++);
  for (let i = 0; i < (lay === 'depot' || lay === 'pillars' ? 0 : lay === 'mixed' || lay === 'open' ? 2 : 1); i++) put(W * (.1 + R() * .8), H * (.12 + R() * .36), 25, 25, 'barrels', group++);
  const mid = kind === 'none' ? 'open' : pick(kind === 'rich' ? ['turret', 'open'] : kind === 'quiet' ? ['zone', 'open', 'open'] : ['turret', 'zone', 'open']); if (mid === 'turret') obs.push({ x: W / 2, y: H / 2, w: 34, h: 34, k: 'block', g: 99 });
  const gap = (a, b) => Math.max(Math.abs(a.x - b.x) - a.w - b.w, Math.abs(a.y - b.y) - a.h - b.h);
  for (const a of obs) {
    for (const g of GATES) if (gap(a, { x: g.x, y: g.y, w: 70, h: 70 }) < 0) return null;
    if (a.k !== 'block' && !(lay === 'cross' && a.k === 'wall') && gap(a, { x: W / 2, y: H / 2, w: 120, h: 95 }) < 0) return null;
    for (const b of obs) if (a.g !== b.g && gap(a, b) < 62) return null;
    if (a.k !== 'tanks') for (const e of [a.x - a.w, W - a.x - a.w, a.y - a.h, H - a.y - a.h]) if (e < 62) return null;
  }
  obs.forEach(o => { o.up = true; }); return { obs, mid, zone: mid === 'zone' ? { x: W / 2, y: H / 2, w: 105, h: 80 } : null };
}

export function pushOut(A, o, r) {
  for (let pass = 0; pass < 2; pass++) for (const c of A.obs) {
    if (!c.up) continue; const nx = Math.max(c.x - c.w, Math.min(o.x, c.x + c.w)), ny = Math.max(c.y - c.h, Math.min(o.y, c.y + c.h)), dx = o.x - nx, dy = o.y - ny, d2 = dx * dx + dy * dy;
    if (d2 >= r * r) continue;
    if (d2 > 0) { const d = Math.sqrt(d2); o.x = nx + dx / d * r; o.y = ny + dy / d * r; continue; }
    const px = c.w + r - Math.abs(o.x - c.x), py = c.h + r - Math.abs(o.y - c.y); if (px < py) o.x += o.x < c.x ? -px : px; else o.y += o.y < c.y ? -py : py;
  }
  for (const c of A.crates || []) { const dx = o.x - c.x || .01, dy = o.y - c.y, d = Math.hypot(dx, dy), n = r * .8 + c.r; if (d < n && d > 0) { o.x = c.x + dx / d * n; o.y = c.y + dy / d * n; } } // crates are solid until they break
  o.x = Math.max(r, Math.min(W - r, o.x)); o.y = Math.max(r, Math.min(H - r, o.y));
}

// First thing hit along a segment: { t: 0..1, o: obstacle or null for the outer wall }, or null.
export function cast(A, x0, y0, x1, y1, r = 0) {
  const dx = x1 - x0, dy = y1 - y0; let best = null;
  const lim = (p, d, max) => { if (d > 0 && p + d > max) return (max - p) / d; if (d < 0 && p + d < 0) return -p / d; return 2; }, e = Math.min(lim(x0, dx, W), lim(y0, dy, H)); if (e <= 1) best = { t: Math.max(0, e), o: null };
  for (const c of A.obs) {
    if (!c.up) continue; let a = 0, b = best ? best.t : 1, ok = true;
    for (const [p, d, m, h] of [[x0, dx, c.x, c.w + r], [y0, dy, c.y, c.h + r]]) {
      if (Math.abs(d) < 1e-9) { if (Math.abs(p - m) > h) { ok = false; break; } continue; }
      let u = (m - h - p) / d, v = (m + h - p) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) { ok = false; break; }
    }
    if (ok) best = { t: a, o: c };
  }
  return best;
}

// Turns a shot round when it hits a wall. Obstacle o, or null for the outer wall. The browser does the same.
export function bounce(b, o) { if (!o) { if (b.x < 6 || b.x > W - 6) b.vx = -b.vx; if (b.y < 6 || b.y > H - 6) b.vy = -b.vy; return; } const px = (Math.abs(b.x - o.x) - o.w), py = (Math.abs(b.y - o.y) - o.h); if (px > py) b.vx = Math.abs(b.vx) * Math.sign(b.x - o.x); else b.vy = Math.abs(b.vy) * Math.sign(b.y - o.y); }

// Tar on the floor slows everyone except whoever threw it. A.pools: { x, y, r, by }, by: the id of that mech, or -1 for a whole team
export const TAR = .42, tarred = (A, s, id) => !!A.pools?.some(p => p.by !== id && Math.hypot(p.x - s.x, p.y - s.y) < p.r);

export const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16, SPECIAL = 32, DIRECT = 64, AIM = 128, RELOAD = 256;
export const newState = () => ({ x: 0, y: 0, vx: 0, vy: 0, h: 0, boost: 0 });
/* One tick of walking. Normally left and right turn the mech and up and down walk it.
   With DIRECT set, the four keys are screen directions and the mech turns to face them.
   With AIM set, the keys are screen directions and the mech faces the angle aim, a little slower sideways and backward. */
export function stepMech(s, b, st, A, dt, aim = 0) {
  const sp = st.speed * (s.boost > 0 ? 2 : 1) * (tarred(A, s, st.id) ? TAR : 1); let f = 0; if (s.boost > 0) s.boost = Math.max(0, s.boost - dt);
  if (b & AIM) {
    s.h = turnTo(s.h, aim, st.turn * 2.4 * dt); let dx = !!(b & RIGHT) - !!(b & LEFT), dy = !!(b & DOWN) - !!(b & UP), v = 0; if (dx || dy) { const n = Math.hypot(dx, dy); dx /= n; dy /= n; v = sp * (.85 + .15 * (dx * Math.cos(s.h) + dy * Math.sin(s.h))); }
    const k = Math.min(1, 11 * dt); s.vx += (dx * v - s.vx) * k; s.vy += (dy * v - s.vy) * k; s.x += s.vx * dt; s.y += s.vy * dt; pushOut(A, s, st.r); return;
  }
  if (b & DIRECT) {
    const dx = !!(b & RIGHT) - !!(b & LEFT), dy = !!(b & DOWN) - !!(b & UP);
    if (dx || dy) { const want = Math.atan2(dy, dx); s.h = turnTo(s.h, want, st.turn * 2 * dt); f = Math.max(0, Math.cos(wrap(want - s.h))); }
  } else { s.h = wrap(s.h + (!!(b & RIGHT) - !!(b & LEFT)) * st.turn * dt); f = b & UP ? 1 : b & DOWN ? -.7 : 0; }
  const k = Math.min(1, 11 * dt); s.vx += (Math.cos(s.h) * f * sp - s.vx) * k; s.vy += (Math.sin(s.h) * f * sp - s.vy) * k;
  s.x += s.vx * dt; s.y += s.vy * dt; pushOut(A, s, st.r);
}
