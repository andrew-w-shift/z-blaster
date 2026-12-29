// The enemies of a Salvage Run: how they are made and how they think. R is the room they are in.
import { DT, W, H, PAINTS } from '../public/shared/defs.js';
import { GATES, cast, pushOut, newState, wrap, turnTo, UP, DOWN, LEFT, RIGHT, AIM } from '../public/shared/sim.js';
import { WILD, ELITE, MODS, ARMS, NAMES, tough, mean } from '../public/shared/run.js';
import { route } from './bots.js';

export const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000, rand = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let wid = 1e6; // enemies count from here, so their numbers never meet those of players

// What can be special about an elite. The name says what to expect.
const KINDS = { Armored: { sh: .6 }, Quick: { speed: 1.45, hp: .8 }, Volatile: { bang: true }, Splitting: { split: 2 }, Burning: { fire: true }, Shocking: { volt: true }, Leading: { calls: true }, Regenerating: { heals: true } };
export function makeWild(kind, sector, room, crew, { elite = false, twist = '', risk = 0, half = false, more = 1, mods = [] } = {}) { // risk: the danger level
  const T = WILD[kind], id = wid++, big = elite || twist === 'big' && !T.boss && !T.part && kind !== 'courier', style = elite ? any(Object.keys(KINDS).filter(k => k !== 'Splitting' || kind !== 'carrier')) : '', K = KINDS[style] || {}, S = big ? ELITE : twist === 'swarm' && !T.boss ? .88 : 1, k = tough(sector, room), r = Math.round(T.r * (big ? 1.25 : 1));
  const hp = Math.max(1, Math.round(T.hp * k * (T.boss || T.part ? [1, 1, 1.9, 2.8, 3.7][crew] / 1.5 : 1) * (elite ? 5 * (K.hp || 1) * (1 + .3 * (crew - 1)) : twist === 'big' ? 3 : twist === 'swarm' ? .55 : 1) * (risk > 0 ? 1.2 : 1) * (risk > 5 && T.boss ? 1.4 : 1) * (half ? .62 : 1) * (mods.includes('armor') ? 1.33 : 1) * more));
  const sh = Math.round((T.shield ? T.shield * k * (elite ? 3 : 1) : 0) + (K.sh || 0) * hp + (twist === 'shields' && !T.boss && !T.shield ? 26 * k : 0)), speed = T.speed * rand(.92, 1.08) * (K.speed || 1) * (twist === 'fast' || twist === 'turbo' ? 1.35 : 1) * (sector > 3 ? 1.12 : 1) * (mods.includes('motor') ? 1.33 : 1) * (risk > 2 && !T.boss ? 1.1 : 1);
  const rival = kind === 'rival', guns = rival ? Object.keys(ARMS).sort(() => Math.random() - .5).slice(0, 2) : null;
  return { id, side: 'wild', mods: mods.length ? mods : undefined, kind, T, guns, gun: guns?.[0], el: elite ? 1 : 0, z: S, K, name: rival ? any(NAMES) : (style ? style + ' ' : '') + T.name.toLowerCase().replace(/^./, c => style ? c : c.toUpperCase()), tag: '', mech: kind, div: 0, rating: 0, paint: rival ? any(PAINTS.filter(p => !p.goal)).id : 'steel', M: { r }, st: { speed, turn: T.turn * (big ? .8 : 1), r, id }, base: speed, s: newState(), hp, max: hp, sh, shMax: sh, hit: T.dmg * mean(sector, room) * (elite ? 1.35 : big ? 1.2 : 1) * (risk > 3 ? 1.25 : 1), slot: ['none'], w: 'none', arms: {}, mag: {}, inq: [], hist: [], by: new Map(), took: 0, dead: 0, prot: 0, shield: 0, bt: 0, hurtT: 0, carry: 0, spcd: 0, charge: 0, btn: 0, aim: 0, brain: { t: Math.floor(rand(0, 12)), cd: rand(.5, 1.8), side: Math.random() < .5 ? 1 : -1 } };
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
  // Throws balls of fire that keep burning on the floor.
  burner(o) { const { R, e, B, f, d } = o; if (B.cd <= 0 && d < 620) { B.cd = rand(2.6, 3.6); const p = lead(f, .55); R.ev.push(['rain', e.id]); R.unsafe(p.x + rand(-24, 24), p.y + rand(-24, 24), 60, 1.05, e, e.hit, 'fire'); } orbit(o, 210, 380, .5); return step(o); },
  // Flies over walls. It hovers for a moment, fires, and moves on.
  wasp(o) {
    const { R, e, B, s, f, d, face } = o; e.btn = 0; if (!B.at || (B.stay -= DT) <= 0) { const a = Math.atan2(s.y - f.s.y, s.x - f.s.x) + rand(-1.3, 1.3), r = rand(170, 290), p = { x: Math.max(50, Math.min(W - 50, f.s.x + Math.cos(a) * r)), y: Math.max(50, Math.min(H - 50, f.s.y + Math.sin(a) * r)) }; pushOut(R.A, p, 18); B.at = p; B.stay = rand(1.6, 2.6); B.shot = 2; }
    const gx = B.at.x - s.x, gy = B.at.y - s.y, g = Math.hypot(gx, gy), v = Math.min(g, e.st.speed * 1.7 * DT * Math.min(1, .25 + g / 90)); e.fix = { x: s.x + (g > 1 ? gx / g * v : 0), y: s.y + (g > 1 ? gy / g * v : 0) }; s.h = turnTo(s.h, face, 6 * DT);
    if (g < 40 && B.cd <= 0 && B.shot > 0 && d < 420) { B.shot--; B.cd = .28; R.shell(e, 'shell', face + rand(-.06, .06), e.hit); } return true;
  },
  // Runs away with an upgrade. It hurts nobody, and leaves through a gate if you are too slow.
  courier(o) {
    const { R, e, B, s } = o; B.life = (B.life ?? 14) - DT; const near = q => Math.min(...R.up.map(p => far(p.s, q)), 999); if (B.life <= 0) { const g = GATES.map(g => [far(g, s) - near(g) * .5, g]).sort((a, b) => a[0] - b[0])[0][1]; B.to ||= g; if (far(B.to, s) < 70 || B.life < -9) { R.ev.push(['fled', r1(s.x), r1(s.y)]); R.remove(e, true); return false; } }
    else if (!B.to || (B.new -= DT) <= 0 || far(B.to, s) < 50 || near(B.to) < 170) { let b = null, bd = -1e9; for (let i = 0; i < 12; i++) { const p = { x: rand(70, W - 70), y: rand(70, H - 70) }, d = near(p) - far(p, s) * .35; if (d > bd) { bd = d; b = p; } } B.to = b; B.new = 2.5; }
    if (B.life <= 0 && !B.out) { B.out = true; B.to = null; return step(o); } if (--B.w2 > 0) { [o.mx, o.my] = B.dir; } else { B.w2 = 8; const g = route(R.A, s.x, s.y, B.to.x, B.to.y), n = Math.hypot(g[0] - s.x, g[1] - s.y) || 1; B.dir = [o.mx, o.my] = [(g[0] - s.x) / n, (g[1] - s.y) / n]; } o.face = Math.atan2(o.my, o.mx); return step(o);
  },

  // Rolls in a straight line and bounces off everything. Now and then it stops and aims.
  roller(o) {
    const { R, e, B, s, face } = o; e.btn = 0; B.go2 ??= rand(3, 5); if (B.dir2 === undefined) B.dir2 = Math.atan2(H / 2 - s.y, W / 2 - s.x) + rand(-.6, .6); e.fix = { x: s.x, y: s.y }; if (B.rest > 0) { B.rest -= DT; B.dir2 = face; s.h = turnTo(s.h, face, 5 * DT); if (B.rest < .55 && !B.said) { B.said = true; R.ev.push(['ready', e.id]); } return true; }
    if ((B.go2 -= DT) <= 0) { B.go2 = rand(3.4, 5); B.rest = 1.7; B.said = false; return true; } const v = e.st.speed * DT, bad = a => { const c = Math.cos(a), n = Math.sin(a); return edge(s.x, s.y, e.st.r + 4, c, n) || cast(R.A, s.x, s.y, s.x + c * (v + 14), s.y + n * (v + 14), e.st.r * .8); };
    if (bad(B.dir2)) { B.dir2 = wrap([Math.PI - B.dir2, -B.dir2, B.dir2 + Math.PI].find(a => !bad(a)) ?? B.dir2 + Math.PI) + rand(-.08, .08); R.ev.push(['tock', r1(s.x), r1(s.y)]); } s.h = B.dir2; const p = { x: Math.max(e.st.r, Math.min(W - e.st.r, s.x + Math.cos(B.dir2) * v)), y: Math.max(e.st.r, Math.min(H - e.st.r, s.y + Math.sin(B.dir2) * v)) }; pushOut(R.A, p, e.st.r * .7); e.fix = p;
    for (const q of R.up) if (far(q.s, s) < e.st.r + q.st.r + 5 && R.tick - (q.ran || -99) > 30) { q.ran = R.tick; R.hurt(q, e.hit, e, 'charge'); const a = Math.atan2(q.s.y - s.y, q.s.x - s.x); q.fling = { x: Math.cos(a) * 360, y: Math.sin(a) * 360, t: .22, hits: new Set() }; } return true;
  },
  layer(o) { const { R, e, B, s } = o; if (B.cd <= 0) { B.cd = 1.5; R.unsafe(s.x, s.y, 74, 2, e, e.hit, 'bomb'); } orbit(o, 44, 78, 1.4); return step(o); },
  booster(o) { const { R, e, B, s, d } = o; if ((B.beat = (B.beat || 0) - DT) <= 0) { B.beat = .25; for (const q of R.foes) if (q !== e && !q.T.boss && far(q.s, s) < 210) q.haste = .5; } orbit(o, 250, 390, .6); if (d < 180) { o.mx = -o.dx; o.my = -o.dy; } return step(o); },
  // Its shell bursts where it lands.
  flak(o) { const { R, e, B, f } = o; if (B.cd <= 0) { B.cd = rand(2.8, 3.8); const p = lead(f, .6), x = Math.max(30, Math.min(W - 30, p.x + rand(-30, 30))), y = Math.max(30, Math.min(H - 30, p.y + rand(-30, 30))); R.ev.push(['rain', e.id]); R.unsafe(x, y, 44, 1.1, e, e.hit * 1.3, 'shell'); R.later(1.12, () => { if (!e.dead) R.scatter(e, 'spike', x, y, e.el ? 14 : 9, { dmg: e.hit }); }); } orbit(o, 300, 500, .4); return step(o); },
  // Another mech. It has two weapons, changes between them and jumps out of the way of your shots.
  rival(o) {
    const { R, e, B, s, d, f, face } = o, wild = e.hp < e.max * .5; B.dc = (B.dc || 0) - DT; if ((B.swap = (B.swap ?? 6) - DT) <= 0 && !(B.n > 0) && !(B.sight > 0)) { B.swap = wild ? 3.6 : 5.5; e.gun = e.guns[e.gun === e.guns[0] ? 1 : 0]; B.cd = Math.max(B.cd, .5); R.ev.push(['gear', e.id, e.gun]); }
    if (B.dc <= 0 && !e.fling) for (const b of R.shots) { if (b.o.side !== 'crew') continue; const x = s.x - b.x, y = s.y - b.y, v = Math.hypot(b.vx, b.vy) || 1, c = (x * b.vy - y * b.vx) / v; if (Math.hypot(x, y) > 190 || x * b.vx + y * b.vy < 0 || Math.abs(c) > 36) continue; let k = Math.sign(c) || 1; const at = k => cast(R.A, s.x, s.y, s.x + b.vy / v * k * 130, s.y - b.vx / v * k * 130, e.st.r) || edge(s.x + b.vy / v * k * 110, s.y - b.vx / v * k * 110, e.st.r, b.vy * k, -b.vx * k); if (at(k)) k = -k; if (!at(k)) { e.fling = { x: b.vy / v * k * 600, y: -b.vx / v * k * 600, t: .2, hits: new Set() }; R.ev.push(['dash', e.id]); } B.dc = wild ? 1.7 : 2.6; break; }
    if (B.sight > 0) { B.sight -= DT; if (B.sight > .28) B.a = turnTo(B.a, face, 1.8 * DT); s.h = B.a; if (B.sight <= 0) { R.shell(e, 'slug', B.a, e.hit * 2.2); B.cd = wild ? 1.1 : 1.8; } return hold(e, B.a); }
    const near = e.gun === 'shotgun'; orbit(o, near ? 90 : 210, near ? 170 : 350, .9);
    if (B.n > 0) { if ((B.next -= DT) <= 0) { B.n--; if (e.gun === 'gatling') { B.next = .075; R.shell(e, 'shell', s.h + rand(-.09, .09), e.hit * .6); } else if (near) { B.next = .42; for (let i = -3; i < 4; i++) R.shell(e, 'shell', s.h + i * .11, e.hit * .8); } else if (e.gun === 'cannon') { B.next = .24; const p = lead(f, .7); R.ev.push(['rain', e.id]); R.unsafe(p.x + rand(-50, 50), p.y + rand(-50, 50), 66, 1.05, e, e.hit * 1.9, 'shell'); } else { B.next = .5; R.scatter(e, 'spike', s.x, s.y, wild ? 18 : 13, { a0: face + B.n * .17, dmg: e.hit }); } } return step(o); }
    if (B.cd > 0 || !B.see && e.gun !== 'cannon' || d > (near ? 260 : 640)) return step(o); if (e.gun === 'rail') { B.sight = wild ? .75 : 1; B.a = face; s.h = face; return true; }
    B.n = { gatling: wild ? 22 : 15, shotgun: wild ? 3 : 2, cannon: wild ? 5 : 3, plasma: wild ? 3 : 2 }[e.gun]; B.next = .5; B.cd = { gatling: 1.5, shotgun: 1.3, cannon: 2.2, plasma: 1.9 }[e.gun] * (wild ? .75 : 1); R.ev.push(['ready', e.id]); return step(o);
  },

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
    const { R, e, B, s, face } = o, wild = e.hp < e.max * .5; e.btn = 0; if (!B.on) { B.on = 1; B.dir = 1; B.turn = 8.6; B.warm = 2; B.next = 5; }
    const live = R.foes.some(q => q.kind === 'pylon'); if (live) { e.shield = 1; e.beams = B.warm > 0 ? 0 : wild ? 3 : 2; if (B.warm > 0) { B.warm -= DT; return true; } if ((B.turn -= DT) <= 0) { B.dir = -B.dir; B.turn = rand(8.4, 11); B.warm = .9; R.ev.push(['ready', e.id]); return true; } s.h = wrap(s.h + B.dir * (wild ? .5 : .4) * DT); beams(R, e, e.beams); if ((B.next -= DT) <= 0) { B.next = wild ? 7 : 9; if (R.foes.length < 16) R.wave(R.pack(4 + R.crew.length * 2 + R.run.sector * 2)); } B.down = 9; return true; }
    if (e.shield > 0) { e.shield = 0; e.beams = 0; e.stun = 0; B.rings = 2; R.ev.push(['opened', e.id]); } B.down -= DT; if ((B.rings -= DT) <= 0) { B.rings = wild ? 1.5 : 2.1; R.scatter(e, 'spike', s.x, s.y, wild ? 22 : 16, { a0: face, dmg: e.hit * .9 }); } if (B.down <= 0) { R.pylons(); B.warm = 2; } return true;
  },
  // Digs under the floor, comes up beneath someone and stays up for a while.
  digger(o) {
    const { R, e, B, s, f, d } = o, wild = e.hp < e.max * .5; if (!B.act) { B.act = 'dig'; B.w = 4; B.n = 1; } const crack = () => R.ev.push(['hatch', r1(s.x), r1(s.y)]);
    if (B.act === 'dig') {
      e.shield = 1; e.btn = 0; if (B.up > 0) { if ((B.up -= DT) > 0) return true; crack(); R.scatter(e, 'spike', s.x, s.y, wild ? 18 : 12, { a0: rand(0, 6), dmg: e.hit * .55 }); if (--B.n > 0) { B.w = 3; return true; } e.shield = 0; e.fix = null; pushOut(R.A, s, e.st.r); B.act = 'walk'; B.w = wild ? 4.4 : 5.4; B.cd = 1.2; return true; }
      const v = Math.min(d, (wild ? 265 : 215) * DT); e.fix = { x: Math.max(60, Math.min(W - 60, s.x + o.dx * v)), y: Math.max(60, Math.min(H - 60, s.y + o.dy * v)) }; s.h = o.face; if ((B.w -= DT) <= 0 || d < 24) { B.up = wild ? .8 : 1; R.unsafe(s.x, s.y, 126, B.up, e, e.hit, 'stomp'); } return true;
    }
    if (B.cd <= 0) { B.cd = wild ? 1.7 : 2.4; rain(R, e, 3 + R.crew.length * 2, e.hit * .7); } if ((B.w -= DT) <= 0) { crack(); B.act = 'dig'; B.w = 4; B.up = 0; B.n = wild ? 2 : 1; return true; } return step(o);
  },
  // Pulls everyone in and stamps, or throws scrap about.
  magnet(o) {
    const { R, e, B, s, face } = o, wild = e.hp < e.max * .5; if (!B.act) { B.act = 'walk'; B.w = 1.6; }
    if (B.act === 'walk') { step(o); if ((B.w -= DT * (wild ? 1.4 : 1)) > 0) return true; const a = any(['pull', 'pull', 'throw', 'ring', R.foes.length < 6 ? 'call' : 'throw'].filter(q => q !== B.was)); B.act = B.was = a; B.n = 0; B.next = .6; B.w = { pull: 3.5, throw: 2.4, ring: 2.2, call: 1.2 }[a]; R.ev.push(a === 'pull' ? ['pull', e.id, 2.2] : ['ready', e.id]);
      if (a === 'throw') for (let i = 0; i < (wild ? 5 : 3) + R.crew.length; i++) { const p = i < R.up.length ? lead(R.up[i], .5) : { x: rand(90, W - 90), y: rand(90, H - 90) }; R.unsafe(Math.max(40, Math.min(W - 40, p.x)), Math.max(40, Math.min(H - 40, p.y)), 100, r1(1.35 + i * .22), e, e.hit * 1.5, 'load'); } if (a === 'call') R.wave(Array((wild ? 3 : 2) + (R.crew.length > 2 ? 1 : 0)).fill('roller')); return true; }
    if (B.act === 'pull') { if (B.w > 1.3) { for (const q of R.up) { const g = far(q.s, s) || 1; if (g > 520 || g < 90 || q.shield > 0) continue; const v = (wild ? 185 : 150) * (1 - g / 640) * DT; q.s.x += (s.x - q.s.x) / g * v; q.s.y += (s.y - q.s.y) / g * v; pushOut(R.A, q.s, q.st.r); } } else if (!B.n) { B.n = 1; R.unsafe(s.x, s.y, 170, 1.25, e, e.hit * 1.6, 'stomp'); } }
    B.next -= DT; if (B.act === 'ring' && B.next <= 0 && B.n < (wild ? 4 : 3)) { B.next = .45; B.n++; R.scatter(e, 'spike', s.x, s.y, 16, { a0: face + B.n * .2, dmg: e.hit * .75 }); } if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = wild ? 1 : 1.7; } return hold(e, face);
  },
  // The last one. Twice in the fight it shuts itself in, calls for help and comes back with beams.
  foreman(o) {
    const { R, e, B, s, d, f, face } = o, k = e.hp / e.max, ph = k < .34 ? 2 : k < .67 ? 1 : 0, wild = k < .5; if (!B.act) { B.act = 'walk'; B.w = 1.8; B.ph = 0; }
    if (ph > B.ph) { B.ph = ph; B.act = 'shut'; B.w = 2.4; B.run = false; B.lane = 0; e.stun = 0; R.ev.push(['phase', e.id]); for (const q of R.up) if (far(q.s, s) < 330) { const a = Math.atan2(q.s.y - s.y, q.s.x - s.x); q.fling = { x: Math.cos(a) * 620, y: Math.sin(a) * 620, t: .32, hits: new Set() }; } R.wave([...R.pack(5 + R.crew.length * 4 + R.run.sector), { k: any(['gunner', 'ram', 'jumper', 'burner']), elite: true }]); }
    if (B.act === 'shut') { e.shield = 1; e.beams = 0; if ((B.w -= DT) <= 0) { e.shield = 0; B.act = 'beam'; B.w = 5.5; B.dir = Math.random() < .5 ? 1 : -1; B.next = 1.4; } return hold(e, s.h); }
    if (B.act === 'beam') { e.btn = 0; e.beams = wild ? 3 : 2; s.h = wrap(s.h + B.dir * .37 * DT); beams(R, e, e.beams); if (B.ph > 1 && (B.next -= DT) <= 0) { B.next = 1.6; R.scatter(e, 'spike', s.x, s.y, 12, { a0: rand(0, 6), dmg: e.hit * .7 }); } if ((B.w -= DT) <= 0) { e.beams = 0; B.act = 'walk'; B.w = 1.2; } return true; }
    if (B.act === 'walk') { step(o); if ((B.w -= DT * (1 + B.ph * .3)) > 0) return true; const a = d < 160 && Math.random() < .6 ? 'stomp' : any(['charge', 'rain', 'volley', ...(B.ph ? ['shut'] : [])].filter(q => q !== B.was)); B.act = B.was = a; B.n = 0; B.next = .5;
      if (a === 'charge') { B.n = 1 + B.ph; aim(R, e, face, .85 - B.ph * .1, 1.5, 108); } if (a === 'stomp') { B.w = .95; R.unsafe(s.x, s.y, 175, .9, e, e.hit * 1.3, 'stomp'); } if (a === 'rain') { B.w = 1.8; rain(R, e, 7 + B.ph * 3 + R.crew.length * 2, e.hit); } if (a === 'volley') { B.w = 2.6; R.ev.push(['ready', e.id]); } if (a === 'shut') B.w = 1.1; return true; }
    if (B.act === 'charge') { const end = charge(R, e, { v: 660, hurt: 1.5 }); if (end) { if (--B.n > 0 && end !== 'wall') aim(R, e, face, .6, 1.3, 108); else { B.act = 'walk'; B.w = 1.5; if (end === 'wall') e.stun = 1.9; } } return true; }
    if (B.act === 'volley' && (B.next -= DT) <= 0 && B.n < 5 + B.ph) { B.n++; B.next = .36; for (let i = -2; i < 3; i++) R.shell(e, 'shell', s.h + i * .16 + (B.n % 2 ? .08 : 0), e.hit * .65); } if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = 1.5 - B.ph * .3; } return hold(e, face);
  },
  // Sets half the floor on fire. There is always a way through.
  furnace(o) {
    const { R, e, B, s, f, face } = o, wild = e.hp < e.max * .5; if (!B.act) { B.act = 'walk'; B.w = 1.8; } const fire = (x, y, t, r = 58) => { if (x > -20 && x < W + 20 && y > -20 && y < H + 20) R.unsafe(x, y, r, r1(t), e, e.hit * 1.5, 'fire'); };
    if (B.act === 'walk') {
      step(o); if ((B.w -= DT * (wild ? 1.4 : 1)) > 0) return true; const a = any(['stripes', 'ring', 'spit', 'vent'].filter(q => q !== B.was)); B.act = B.was = a; B.n = 0; B.next = .1; B.w = { stripes: 3.4, ring: 2.4, spit: 2.6, vent: 2.6 }[a]; R.ev.push([a === 'vent' ? 'ready' : 'rain', e.id]);
      if (a === 'stripes') { const flat = Math.random() < .5, n = flat ? 6 : 10, k = Math.random() < .5 ? 0 : 1, L = flat ? W : H; for (let i = 0; i < n; i++) { const c = ((i + .5) / n) * (flat ? H : W); for (let j = 0; j < Math.ceil(L / 112); j++) { const u = 56 + j * 112; if (i % 2 === k) flat ? fire(u, c, 1.5 + j * .03, 60) : fire(c, u, 1.5 + j * .03, 60); } } }
      if (a === 'ring') for (const q of R.up) { const gap = Math.random() * 6.28; for (let i = 0; i < 11; i++) { const g = gap + .55 + i / 11 * 5.2; fire(q.s.x + Math.cos(g) * 165, q.s.y + Math.sin(g) * 165, 1); } fire(q.s.x, q.s.y, 1.9, 92); }
      return true;
    }
    B.next -= DT; if (B.act === 'spit' && B.next <= 0 && B.n < (wild ? 9 : 6)) { B.next = .26; B.n++; const q = any(R.up), p = lead(q, .7); fire(p.x + rand(-40, 40), p.y + rand(-40, 40), 1); } if (B.act === 'vent' && B.next <= 0 && B.n < (wild ? 4 : 3)) { B.next = .6; B.n++; R.scatter(e, 'spike', s.x, s.y, wild ? 22 : 16, { a0: face + B.n * .2, dmg: e.hit }); }
    if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = wild ? .8 : 1.5; } return hold(e, face);
  },
  // Drives after you with its wagons behind it. Every wagon it loses makes it faster.
  engine(o) {
    const { R, e, B, s, f } = o; e.btn = 0; if (!B.cars) { B.cars = []; B.path = []; B.h = Math.atan2(H / 2 - s.y, W / 2 - s.x); B.all = 4 + (R.run.sector > 2 ? 1 : 0); for (let i = 0; i < B.all; i++) { const c = R.spawn('wagon', { x: s.x, y: s.y }); c.brain.i = i; c.gap = 0; B.cars.push(c); } B.rush = 0; B.cool = 5; }
    B.cars = B.cars.filter(c => !c.dead && c.room === R); const lostN = B.all - B.cars.length; B.cool -= DT; if (B.rush > 0) B.rush -= DT; else if (B.cool <= 0 && B.see) { B.cool = rand(5, 7) - lostN * .5; B.warm = .7; R.ev.push(['ready', e.id]); } if (B.warm > 0 && (B.warm -= DT) <= 0) B.rush = 1.5;
    let want = Math.atan2(f.s.y - s.y, f.s.x - s.x) + Math.sin(R.tick / 60) * .5; const m = 100, cx = Math.cos(B.h), cy = Math.sin(B.h); if (s.x < m && cx < 0 || s.x > W - m && cx > 0 || s.y < m && cy < 0 || s.y > H - m && cy > 0) want = Math.atan2(H / 2 - s.y, W / 2 - s.x); const rush = B.rush > 0; B.h = turnTo(B.h, want, (rush ? .7 : 1.35 + lostN * .08) * DT);
    const v = (e.cold > 0 ? .6 : 1) * (rush ? 330 : B.warm > 0 ? 70 : 128 + lostN * 17), x = Math.max(44, Math.min(W - 44, s.x + Math.cos(B.h) * v * DT)), y = Math.max(44, Math.min(H - 44, s.y + Math.sin(B.h) * v * DT)), moved = Math.hypot(x - s.x, y - s.y); e.fix = { x, y }; s.h = B.h; e.quick = rush;
    if (moved > .3) { B.path.unshift({ x, y, d: moved }); if (B.path.length > 900) B.path.pop(); } B.cars.forEach((c, i) => { const to = 82 + i * 70; c.gap += Math.max(-140 * DT, Math.min(moved + 40 * DT, to - c.gap)); let left = c.gap, k = 0; while (k < B.path.length - 1 && left > B.path[k].d) { left -= B.path[k].d; k++; } const p = B.path[k] || s, q = B.path[Math.max(0, k - 4)] || s; c.fix = { x: p.x, y: p.y }; if (far(p, q) > .5) c.s.h = Math.atan2(q.y - p.y, q.x - p.x); });
    for (const b of R.A.obs) if (b.k === 'barrels' && b.up && Math.abs(b.x - x) < b.w + 44 && Math.abs(b.y - y) < b.h + 44) R.chip(b, 99, null);
    for (const q of R.up) if (far(q.s, { x, y }) < e.st.r + q.st.r + 9 && R.tick - (q.ran || -99) > 30) { q.ran = R.tick; R.hurt(q, e.hit * (rush ? 1.4 : 1), e, 'charge'); const a = Math.atan2(q.s.y - y, q.s.x - x); q.fling = { x: Math.cos(a) * 520, y: Math.sin(a) * 520, t: .3, hits: new Set() }; }
    if (!B.cars.length && (B.vent = (B.vent ?? 2) - DT) <= 0) { B.vent = 2.6; R.scatter(e, 'spike', s.x, s.y, 18, { a0: B.h, dmg: e.hit * .6 }); } return true;
  },
  wagon(o) { // guns, mortars, and one full of crawlers
    const { R, e, B, d, face, f } = o, k = B.i % 3; e.btn = 0; if (B.cd > 0 || e.gap < 60) return true; if (k === 0) { if (!B.see || d > 480) return true; B.n = (B.n || 0) + 1; B.cd = B.n % 4 ? .2 : rand(2, 3); R.shell(e, 'shell', face + rand(-.07, .07), e.hit); }
    else if (k === 1) { B.cd = rand(3.4, 4.6); R.ev.push(['rain', e.id]); for (let i = 0; i < 2; i++) { const p = lead(f, .6); R.unsafe(p.x + rand(-70, 70) * i, p.y + rand(-70, 70) * i, 58, 1.2 + i * .25, e, e.hit * 1.4, 'shell'); } } else { B.cd = rand(6, 8); if (R.foes.length < 18) { for (let i = 0; i < 2 + R.crew.length; i++) R.hatch('crawler', e.s.x + rand(-44, 44), e.s.y + rand(-44, 44)); R.ev.push(['hatch', r1(e.s.x), r1(e.s.y)]); } } return true;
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
// What a boss is fitted with works on its own, whatever the boss is doing.
export function fitted(R, e) {
  const s = e.s, f = e.brain.foe; if (e.stun > 0 || e.frozen > 0 || e.prot > 0 || !f || f.dead) return; const hid = e.kind === 'digger' && e.shield > 0, T = e.modT ||= {}, crew = R.crew.length;
  for (const k of e.mods) {
    T[k] = (T[k] ?? Math.min(3, MODS[k].every)) - DT; if (T[k] > 0) continue; T[k] = MODS[k].every; if (hid) continue;
    if (k === 'mortars') { const p = lead(f, .8), a = rand(0, 6.28); R.ev.push(['rain', e.id]); for (let i = 0; i < 3 + (crew > 2 ? 1 : 0); i++) R.unsafe(Math.max(30, Math.min(W - 30, p.x + Math.cos(a + i * 2.1) * 74)), Math.max(30, Math.min(H - 30, p.y + Math.sin(a + i * 2.1) * 74)), 60, r1(1.25 + i * .16), e, e.hit * .8, 'shell'); }
    if (k === 'oil' && far(T.at || { x: -99, y: 0 }, s) > 38) { T.at = { x: s.x, y: s.y }; R.patch(s.x, s.y, 40, e.hit * .8, null, 4.2); }
    if (k === 'mines') R.unsafe(s.x, s.y, 78, 1.9, e, e.hit, 'bomb');
    if (k === 'wasps') for (let i = R.foes.filter(q => q.kind === 'wasp').length; i < 1 + crew; i++) R.hatch('wasp', s.x + rand(-50, 50), s.y + rand(-50, 50));
    if (k === 'volt') { const a = Math.atan2(f.s.y - s.y, f.s.x - s.x), c = Math.cos(a), n = Math.sin(a); R.ev.push(['ready', e.id]); for (let j = 1; j < 9; j++) { const x = s.x + c * (e.st.r + j * 74), y = s.y + n * (e.st.r + j * 74); if (x > 10 && x < W - 10 && y > 10 && y < H - 10) R.unsafe(x, y, 45, r1(.8 + j * .1), e, e.hit, 'volt'); } }
    if (k === 'spikes') R.scatter(e, 'spike', s.x, s.y, 12, { a0: rand(0, 6), dmg: e.hit * .65 });
    if (k === 'nest') { const n = Math.floor((1 - e.hp / e.max) * 5); if (n > (T.n || 0)) { T.n = n; for (let i = 0, m = 3 + crew; i < m; i++) R.hatch('crawler', s.x + Math.cos(i / m * 6.283) * (e.st.r + 24), s.y + Math.sin(i / m * 6.283) * (e.st.r + 24)); R.ev.push(['hatch', r1(s.x), r1(s.y)]); } }
  }
}
function volley(o, n, gap, range) {
  const { R, e, B, d, face } = o, off = Math.abs(wrap(face - e.s.h)); if (B.burst > 0) { if ((B.next -= DT) <= 0) { B.next = gap; B.burst--; R.shell(e, 'shell', e.s.h + rand(-.05, .05), e.hit); } } else if (B.see && d < range && off < .22 && B.cd <= 0) { B.cd = rand(2, 3); B.burst = n + (e.el ? 3 : 0); B.next = .5; R.ev.push(['ready', e.id]); }
}
function rain(R, e, n, dmg) { for (let i = 0; i < n; i++) { const q = R.up[i % R.up.length], near = i < R.up.length * 2, x = near ? q.s.x + q.s.vx * .5 + rand(-40, 40) : rand(70, W - 70), y = near ? q.s.y + q.s.vy * .5 + rand(-40, 40) : rand(70, H - 70); R.unsafe(x, y, 72, r1(1.05 + (i % 3) * .3), e, dmg, 'shell'); } R.ev.push(['rain', e.id]); }
function beams(R, e, n) { for (const q of R.up) { if ((q.lit = (q.lit || 0) - DT) > 0) continue; const dx = q.s.x - e.s.x, dy = q.s.y - e.s.y; for (let i = 0; i < n; i++) { const a = e.s.h + i / n * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a); if (dx * ux + dy * uy > 0 && Math.abs(dx * uy - dy * ux) < q.st.r * .7 + 9 && !cast(R.A, e.s.x, e.s.y, q.s.x, q.s.y)) { q.lit = .4; R.hurt(q, e.hit, e, 'beam'); break; } } } }
