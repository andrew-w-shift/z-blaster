// The enemies of a Salvage Run: how they are made and how they think. R is the room they are in.
import { DT, W, H } from '../public/shared/defs.js';
import { cast, pushOut, newState, wrap, turnTo, UP, DOWN, LEFT, RIGHT, AIM } from '../public/shared/sim.js';
import { WILD, ELITE, tough, mean } from '../public/shared/run.js';
import { route } from './bots.js';

export const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000, rand = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let wid = 1e6; // enemies count from here, so their numbers never meet those of players

// What can be special about an elite. The name says what to expect.
const KINDS = { Armored: { sh: .6 }, Quick: { speed: 1.45, hp: .8 }, Volatile: { bang: true }, Splitting: { split: 2 } };
export function makeWild(kind, sector, room, crew, { elite = false, twist = '' } = {}) {
  const T = WILD[kind], id = wid++, big = elite || twist === 'big' && !T.boss && kind !== 'pylon', style = elite ? any(Object.keys(KINDS).filter(k => k !== 'Splitting' || kind !== 'carrier')) : '', K = KINDS[style] || {}, S = big ? ELITE : twist === 'swarm' && !T.boss ? .88 : 1, k = tough(sector, room), r = Math.round(T.r * (big ? 1.25 : 1));
  const hp = Math.max(1, Math.round(T.hp * k * (T.boss || kind === 'pylon' ? [1, 1, 1.9, 2.8, 3.7][crew] / 1.5 : 1) * (elite ? 5 * (K.hp || 1) * (1 + .3 * (crew - 1)) : twist === 'big' ? 3 : twist === 'swarm' ? .55 : 1)));
  const sh = Math.round((T.shield ? T.shield * k * (elite ? 3 : 1) : 0) + (K.sh || 0) * hp + (twist === 'shields' && !T.boss && !T.shield ? 26 * k : 0)), speed = T.speed * rand(.92, 1.08) * (K.speed || 1) * (twist === 'fast' ? 1.35 : 1) * (sector > 3 ? 1.12 : 1);
  return { id, side: 'wild', kind, T, el: elite ? 1 : 0, z: S, K, name: (style ? style + ' ' : '') + T.name.toLowerCase().replace(/^./, c => style ? c : c.toUpperCase()), tag: '', mech: kind, div: 0, rating: 0, paint: 'steel', M: { r }, st: { speed, turn: T.turn * (big ? .8 : 1), r, id }, base: speed, s: newState(), hp, max: hp, sh, shMax: sh, hit: T.dmg * mean(sector, room) * (elite ? 1.35 : big ? 1.2 : 1), slot: ['none'], w: 'none', arms: {}, mag: {}, inq: [], hist: [], by: new Map(), took: 0, dead: 0, prot: 0, shield: 0, bt: 0, hurtT: 0, carry: 0, spcd: 0, charge: 0, btn: 0, aim: 0, brain: { t: Math.floor(rand(0, 12)), cd: rand(.5, 1.8), side: Math.random() < .5 ? 1 : -1 } };
}

// Is a mech at x, y moving into the outer wall of the arena?
export const edge = (x, y, r, vx, vy, min = 0) => (x < r && vx < -min) || (x > W - r && vx > min) || (y < r && vy < -min) || (y > H - r && vy > min);

export function walk(e, mx, my, face) { let k = AIM; if (mx > .38) k |= RIGHT; else if (mx < -.38) k |= LEFT; if (my > .38) k |= DOWN; else if (my < -.38) k |= UP; e.btn = k; e.aim = face; }
const hold = (e, face) => { e.btn = AIM; e.aim = face; return true; };

export function think(R, e) {
  const B = e.brain, s = e.s; e.btn = 0; if (R.run.over) return true; if (e.stun > 0 || e.held > 0 || e.frozen > 0) { B.cd = Math.max(B.cd, .35); B.sight = 0; if (!B.run) { B.burst = 0; } if (!e.T.boss) { if (B.lane > 0) { B.lane = 0; } } return true; }
  B.cd -= DT * (e.cold > 0 ? .55 : 1);
  if (--B.t <= 0) { B.t = 10 + Math.floor(rand(0, 6)); let t = null, bd = 1e9; for (const q of R.up) { const d = far(q.s, s) * (q === B.foe ? .75 : 1); if (d < bd) { bd = d; t = q; } } B.foe = t; B.see = t && !cast(R.A, s.x, s.y, t.s.x, t.s.y, 8); B.go = t ? B.see ? null : route(R.A, s.x, s.y, t.s.x, t.s.y) : null; if (Math.random() < .12) B.side = -B.side; }
  const f = B.foe; if (!f || f.dead) return true; const dx = f.s.x - s.x, dy = f.s.y - s.y, d = Math.hypot(dx, dy) || 1, face = Math.atan2(dy, dx), o = { R, e, B, s, f, d, face, gap: d - e.st.r - f.st.r, mx: dx / d, my: dy / d, dx: dx / d, dy: dy / d };
  if (B.go) { const n = Math.hypot(B.go[0] - s.x, B.go[1] - s.y) || 1; o.mx = (B.go[0] - s.x) / n; o.my = (B.go[1] - s.y) / n; } return MIND[e.kind](o);
}
// Keep about this far away and walk sideways.
function orbit(o, lo, hi, k = .6) { const { B, d } = o; if (!B.see) return; const r = d > hi ? 1 : d < lo ? -1 : 0; [o.mx, o.my] = [o.dx * r - o.dy * k * B.side, o.dy * r + o.dx * k * B.side]; if (edge(o.s.x, o.s.y, o.e.st.r + 12, o.mx, o.my)) B.side = -B.side; }
const step = o => { walk(o.e, o.mx, o.my, o.face); return true; };
function bite(o, cd = .75) { const { R, e, B, f, gap } = o; if (gap > 13) return; if (gap < 4) o.mx = o.my = 0; if (B.cd <= 0) { B.cd = cd; R.ev.push(['bite', e.id]); R.hurt(f, e.hit, e, 'bite'); } }
// A run in a straight line that can be seen coming. Returns 'wall' or 'end' when it is over.
export function charge(R, e, { v, wide = 520, hurt = 1 }) {
  const B = e.brain, s = e.s; if (B.lane > 0) { e.btn = AIM; e.aim = B.a; if ((B.lane -= DT) > 0) return ''; B.run = true; B.hits = new Set(); } s.h = B.a; B.left -= DT;
  const k = v * DT, cx = Math.cos(B.a), cy = Math.sin(B.a), c = cast(R.A, s.x, s.y, s.x + cx * k, s.y + cy * k, e.st.r * .8), wall = edge(s.x, s.y, e.st.r + 4, cx, cy);
  for (const q of R.up) if (!B.hits.has(q) && far(q.s, s) < e.st.r + q.st.r + 8) { B.hits.add(q); R.hurt(q, e.hit * hurt, e, 'charge'); const a = Math.atan2(q.s.y - s.y, q.s.x - s.x); q.fling = { x: Math.cos(a) * wide, y: Math.sin(a) * wide, t: .28, hits: new Set() }; }
  if (c?.o?.k === 'barrels') { R.chip(c.o, 99, null); return ''; } if (c || wall) { B.run = false; R.ev.push(['crash', e.id]); return 'wall'; } if (B.left <= 0) { B.run = false; return 'end'; } s.x += cx * k; s.y += cy * k; pushOut(R.A, s, e.st.r); return '';
}
function aim(R, e, a, t, left, w) { const B = e.brain; B.a = a; B.lane = t; B.left = left; B.run = false; R.ev.push(['aim', e.id, r3(a), t, w]); }
const lead = (f, t) => ({ x: f.s.x + f.s.vx * t, y: f.s.y + f.s.vy * t });

const MIND = {
  crawler(o) { const { B, gap } = o; if (B.see && gap > 40 && gap < 260) { const k = .55 * B.side; [o.mx, o.my] = [o.mx - o.my * k, o.my + o.mx * k]; } bite(o); return step(o); },
  bomber(o) { const { R, e, B, gap } = o; if (B.fuse > 0) { if ((B.fuse -= DT) <= 0) { R.kill(e, null, ''); return true; } } else if (gap < 42) { B.fuse = .85; R.ev.push(['fuse', e.id, .85]); } return step(o); },
  guard(o) { orbit(o, 170, 300, .5); volley(o, 3, .16, 430); return step(o); },
  gunner(o) { orbit(o, 200, 300); volley(o, 3, .13, 420); return step(o); },
  // A red line shows where the slug will go. It stops following you just before it fires.
  sniper(o) {
    const { R, e, B, d, face } = o; if (B.sight > 0) { B.sight -= DT; if (B.sight > .32) B.a = turnTo(B.a, face, 1.5 * DT); e.s.h = B.a; if (B.sight <= 0) { R.shell(e, 'slug', B.a, e.hit); B.cd = rand(2.4, 3.4); } return hold(e, B.a); }
    orbit(o, 330, 520, .5); if (B.see && B.cd <= 0 && d < 900) { B.sight = 1.25; B.a = face; e.s.h = face; } return step(o);
  },
  jumper(o) {
    const { R, e, B, f, d, s } = o; if (B.air > 0) { B.air -= DT; const k = Math.min(1, DT / Math.max(DT, B.air + DT)); s.x += (B.x - s.x) * k; s.y += (B.y - s.y) * k; s.h = B.a; if (B.air <= 0) { pushOut(R.A, s, e.st.r); R.strike(s.x, s.y, 66, e.hit, e, 'stomp'); B.cd = rand(1.8, 2.8); } e.btn = 0; return true; }
    if (B.see && d < 300 && d > 60 && B.cd <= 0) { const p = lead(f, .4); p.x = Math.max(40, Math.min(W - 40, p.x)); p.y = Math.max(40, Math.min(H - 40, p.y)); pushOut(R.A, p, e.st.r); B.x = p.x; B.y = p.y; B.a = Math.atan2(p.y - s.y, p.x - s.x); B.air = .8; R.ev.push(['warn', r1(p.x), r1(p.y), 66, .8], ['jump', e.id, .8]); return true; } orbit(o, 60, 230, .5); return step(o);
  },
  ram(o) {
    const { R, e, B, d, face } = o; if (B.lane > 0 || B.run) { const end = charge(R, e, { v: 560, wide: 460 }); if (end) { B.cd = rand(1.8, 2.8); if (end === 'wall') e.stun = 1.6; } return true; }
    if (B.see && d < 480 && B.cd <= 0) { aim(R, e, face, .8, .95, 58); return true; } orbit(o, 140, 330, .4); return step(o);
  },
  mortar(o) {
    const { R, e, B, f } = o; if (B.cd <= 0) { B.cd = rand(3.4, 4.6); R.ev.push(['rain', e.id]); for (let i = 0; i < 3; i++) { const p = lead(f, .5); R.unsafe(p.x + rand(-60, 60) * (i > 0), p.y + rand(-60, 60) * (i > 0), 58, r1(1.15 + i * .28), e, e.hit, 'shell'); } }
    orbit(o, 330, 560, .3); return step(o);
  },
  carrier(o) { bite(o, 1); return step(o); },
  mechanic(o) { // stays behind the others and repairs whoever needs it most
    const { R, e, B, s, d } = o; if ((B.look = (B.look || 0) - DT) <= 0) { B.look = .5; B.pal = R.foes.filter(q => q !== e && !q.T.boss && q.hp < q.max && far(q.s, s) < 420).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (B.pal && far(B.pal.s, s) < 230) { B.pal.hp = Math.min(B.pal.max, B.pal.hp + Math.max(10, B.pal.max * .09)); R.ev.push(['mend', e.id, B.pal.id]); } }
    const p = B.pal && !B.pal.dead ? B.pal : null; if (d < 210) { o.mx = -o.dx; o.my = -o.dy; if (edge(s.x, s.y, e.st.r + 14, o.mx, o.my)) [o.mx, o.my] = [-o.dy * B.side, o.dx * B.side]; } else if (p) { const g = far(p.s, s) || 1; o.mx = g > 120 ? (p.s.x - s.x) / g : 0; o.my = g > 120 ? (p.s.y - s.y) / g : 0; o.face = Math.atan2(p.s.y - s.y, p.s.x - s.x); } else orbit(o, 260, 420); return step(o);
  },
  pylon(o) { o.e.btn = 0; return true; },

  /* ---------- bosses ---------- */
  // Walks towards someone, then does one of four things. All of them can be seen coming.
  crusher(o) {
    const { R, e, B, s, d, face } = o, wild = e.hp < e.max * .5, hit = e.hit; if (!B.act) { B.act = 'walk'; B.w = 1.6; }
    if (B.act === 'walk') { step(o); B.w -= DT * (wild ? 1.5 : 1); if (B.w > 0) return true; const L = ['charge', 'charge', 'rain', R.foes.length < 8 ? 'call' : 'rain'].filter(q => q !== B.was || q === 'charge'), a = d < 150 && Math.random() < .7 ? 'stomp' : any(L); B.act = B.was = a;
      if (a === 'charge') aim(R, e, face, wild ? .75 : 1, 1.7, 104); if (a === 'stomp') { B.w = .85; R.unsafe(s.x, s.y, 165, .85, e, hit * .9, 'stomp'); }
      if (a === 'rain') { B.w = 1.9; rain(R, e, (wild ? 9 : 6) + R.crew.length * 2, hit * .75); } if (a === 'call') { B.w = 1.2; R.wave(Array(4 + R.crew.length + (wild ? 2 : 0)).fill('crawler')); R.ev.push(['rain', e.id]); } return true; }
    if (B.act === 'charge') { const end = charge(R, e, { v: 640 }); if (end) { B.act = 'walk'; B.w = wild ? .7 : 1.3; if (end === 'wall') e.stun = 2; } return true; }
    if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = wild ? .8 : 1.5; } return hold(e, face);
  },
  // Fires rings and spirals of slow shells and lets crawlers out.
  hive(o) {
    const { R, e, B, s, face } = o, wild = e.hp < e.max * .5; if (!B.act) { B.act = 'walk'; B.w = 1.8; }
    if (B.act === 'walk') { step(o); if ((B.w -= DT) > 0) return true; const L = ['spiral', 'ring', 'toss', R.foes.length < 14 ? 'brood' : 'ring'].filter(q => q !== B.was), a = any(L); B.act = B.was = a; B.n = 0; B.a = face; B.next = .7; B.dir = Math.random() < .5 ? 1 : -1; B.w = { spiral: wild ? 4.2 : 3.2, ring: 2.6, toss: 1.8, brood: 1.6 }[a]; R.ev.push(['ready', e.id]); if (a === 'toss') rain(R, e, (wild ? 10 : 6) + R.crew.length * 2, e.hit * 1.3); return true; }
    B.next -= DT; if (B.act === 'spiral' && B.next <= 0) { B.next = .15; B.a += .21 * B.dir; R.scatter(e, 'spike', s.x, s.y, wild ? 5 : 4, { a0: B.a, dmg: e.hit }); } if (B.act === 'ring' && B.next <= 0 && B.n < 3) { B.next = .72; B.n++; R.scatter(e, 'spike', s.x, s.y, wild ? 26 : 20, { a0: B.n * .16 + face, dmg: e.hit }); }
    if (B.act === 'brood' && B.next <= 0 && B.n < 1) { B.n = 1; for (let i = 0, n = 4 + R.crew.length + (wild ? 3 : 0); i < n; i++) { const a = i / n * 6.283; R.hatch('crawler', s.x + Math.cos(a) * 70, s.y + Math.sin(a) * 70); } R.ev.push(['hatch', r1(s.x), r1(s.y)]); }
    if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = wild ? 1 : 1.7; } return hold(e, face);
  },
  // Stands in the middle behind a shield that four generators keep up, and sweeps the room with beams.
  tower(o) {
    const { R, e, B, s, face } = o, wild = e.hp < e.max * .5; e.btn = 0; if (!B.on) { B.on = 1; B.dir = 1; B.turn = 7; B.warm = 2; B.next = 5; }
    const live = R.foes.some(q => q.kind === 'pylon'); if (live) { e.shield = 1; e.beams = B.warm > 0 ? 0 : wild ? 3 : 2; if (B.warm > 0) { B.warm -= DT; return true; } if ((B.turn -= DT) <= 0) { B.dir = -B.dir; B.turn = rand(6, 9); B.warm = .9; R.ev.push(['ready', e.id]); return true; } s.h = wrap(s.h + B.dir * (wild ? .5 : .4) * DT); beams(R, e, e.beams); if ((B.next -= DT) <= 0) { B.next = wild ? 7 : 9; if (R.foes.length < 16) R.wave(R.pack(4 + R.crew.length * 2 + R.run.sector * 2)); } B.down = 9; return true; }
    if (e.shield > 0) { e.shield = 0; e.beams = 0; e.stun = 0; B.rings = 2; R.ev.push(['opened', e.id]); } B.down -= DT; if ((B.rings -= DT) <= 0) { B.rings = wild ? 1.5 : 2.1; R.scatter(e, 'spike', s.x, s.y, wild ? 22 : 16, { a0: face, dmg: e.hit * .9 }); } if (B.down <= 0) { R.pylons(); B.warm = 2; } return true;
  },
  // Hammer runs people over, Needle picks them off. Whoever is left alone gets angry.
  hammer(o) {
    const { R, e, B, s, d, face } = o, wild = rage(o); if (!B.act) { B.act = 'walk'; B.w = 1.5; }
    if (B.act === 'walk') { step(o); if ((B.w -= DT * (wild ? 1.7 : 1)) > 0) return true; B.act = d < 130 ? 'stomp' : 'charge'; if (B.act === 'stomp') { B.w = .75; R.unsafe(s.x, s.y, 140, .75, e, e.hit * .9, 'stomp'); } else { B.n = wild ? 3 : 2; aim(R, e, face, wild ? .55 : .75, 1, 80); } return true; }
    if (B.act === 'charge') { const end = charge(R, e, { v: 700 }); if (end) { if (--B.n > 0 && end !== 'wall') aim(R, e, face, wild ? .45 : .6, 1, 80); else { B.act = 'walk'; B.w = wild ? .9 : 1.6; if (end === 'wall') e.stun = 1.5; } } return true; }
    if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = 1.2; } return hold(e, face);
  },
  needle(o) {
    const { R, e, B, s, face, d } = o, wild = rage(o); if (B.sight > 0) { B.sight -= DT; if (B.sight > .25) B.a = turnTo(B.a, face, 1.9 * DT); s.h = B.a; if (B.sight <= 0) { for (const k of wild ? [-.16, 0, .16] : [0]) R.shell(e, 'slug', B.a + k, e.hit); if (--B.n > 0) { B.sight = .7; B.a = face; } else B.cd = wild ? 1.6 : 2.4; } return hold(e, B.a); }
    if (B.see && B.cd <= 0) { if (d < 180 || Math.random() < .3) { B.cd = 1.8; R.scatter(e, 'spike', s.x, s.y, wild ? 24 : 16, { a0: face, dmg: e.hit * .6 }); } else { B.n = wild ? 4 : 3; B.sight = 1; B.a = face; s.h = face; } } orbit(o, 300, 480, .8); return step(o);
  }
};
function rage(o) { const { R, e } = o; if (e.mad) return true; if (R.foes.some(q => q !== e && q.T.boss)) return false; e.mad = true; e.base *= 1.3; e.hp = Math.min(e.max, e.hp + e.max * .15); R.ev.push(['mad', e.id]); return true; }
function volley(o, n, gap, range) {
  const { R, e, B, d, face } = o, off = Math.abs(wrap(face - e.s.h)); if (B.burst > 0) { if ((B.next -= DT) <= 0) { B.next = gap; B.burst--; R.shell(e, 'shell', e.s.h + rand(-.05, .05), e.hit); } } else if (B.see && d < range && off < .22 && B.cd <= 0) { B.cd = rand(2, 3); B.burst = n + (e.el ? 3 : 0); B.next = .5; R.ev.push(['ready', e.id]); }
}
function rain(R, e, n, dmg) { for (let i = 0; i < n; i++) { const q = R.up[i % R.up.length], near = i < R.up.length * 2, x = near ? q.s.x + q.s.vx * .5 + rand(-40, 40) : rand(70, W - 70), y = near ? q.s.y + q.s.vy * .5 + rand(-40, 40) : rand(70, H - 70); R.unsafe(x, y, 72, r1(1.05 + (i % 3) * .3), e, dmg, 'shell'); } R.ev.push(['rain', e.id]); }
function beams(R, e, n) { for (const q of R.up) { if ((q.lit = (q.lit || 0) - DT) > 0) continue; const dx = q.s.x - e.s.x, dy = q.s.y - e.s.y; for (let i = 0; i < n; i++) { const a = e.s.h + i / n * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a); if (dx * ux + dy * uy > 0 && Math.abs(dx * uy - dy * ux) < q.st.r * .7 + 9 && !cast(R.A, e.s.x, e.s.y, q.s.x, q.s.y)) { q.lit = .4; R.hurt(q, e.hit, e, 'beam'); break; } } } }
