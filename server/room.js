// One arena. It keeps running whether or not anybody is watching.
import { TICK, DT, MIN_HP, SNAP_EVERY, W, H, GATE, ROOM_MAX, MECHS, COUNTER, SP_CD, SP_CARRY, WEAPONS, slots, free, power, magOf, armorHp, shieldHp, sector, divLevel, expected, KINDS, ITEMS, divOf, gearCap, BATTLE, EMPTY, LUCKY, runLevel, runPay, salvageOf, cashOf } from '../public/shared/defs.js';
import { makeArena, GATES, cast, pushOut, stepMech, newState, wrap, FIRE, SPECIAL, RELOAD } from '../public/shared/sim.js';
import { think } from './bots.js';
import { bring, loseSalvage, STORE } from '../public/shared/profile.js';

const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000, rand = (a, b) => a + Math.random() * (b - a);
const HIST = 16;
let uid = 1;

// A mech and whoever drives it. The same object moves from room to room.
// In a lower division your upgrades only count up to that division's limit. The ammo is still your own.
const limit = (arms, cap) => Object.fromEntries(Object.entries(arms).map(([id, a]) => [id, { p: Math.min(a.p, cap), m: Math.min(a.m, cap), get a() { return a.a; }, set a(v) { a.a = v; } }]));
export function makeEnt(o) { // o: { name, tag, mech, div, rating, paint, arms: { id: { p, m, a } }, armor, shield, special, conn, pilot, bot }
  if (o.low) { const cap = gearCap(o.div); o = { ...o, cap, arms: limit(o.arms, cap), armor: Math.min(o.armor, cap), shield: Math.min(o.shield, cap) }; }
  const M = MECHS[o.mech]; const e = { ...o, inf: !!(o.bot || o.inf), id: uid++, s: newState(), st: { speed: M.speed, turn: M.turn, r: M.r }, M, max: armorHp(o.mech, o.armor), shMax: shieldHp(o.shield), slot: o.slot || slots(o.mech), w: 'gun', mag: {}, inq: [], ack: 0, hist: [], kills: 0, crates: 0, earned: 0, carry: 0, scrap: 0, charge: 0, spree: 0, alive: 0, broken: 0, bt: 0 };
  // arms[id].a counts every round you have, loaded or not
  for (const id of e.slot) if (o.arms[id]) e.mag[id] = e.inf || free(id) ? magOf(id, o.arms[id].m) : Math.min(magOf(id, o.arms[id].m), o.arms[id].a); e.st.id = e.id; fresh(e); return e;
}
function fresh(e) { Object.assign(e, { alive: 0, broken: 0, bt: 0, charge: 0, hp: e.pilot ? Math.round(e.max * Math.max(MIN_HP, e.pilot.hp[e.mech])) : e.max, sh: e.shMax, dead: 0, cd: 0, rl: 0, spcd: 0, shield: 0, prot: 2.2, hurtT: 0, firing: false, btn: 0, by: new Map(), took: 0 }); e.s.vx = e.s.vy = e.s.boost = 0; }

export const levelOf = e => runLevel(e.alive, e.spree, e.broken);
// Leaving outside a fight turns what you carry into your own credits. Disconnecting in the middle of one counts as being destroyed.
export function bank(e) {
  const fight = !e.dead && e.bt > 0; if (fight) e.room ? e.room.kill(e, null, '') : e.hp = 0; health(e); const n = e.carry, s = e.scrap; e.carry = e.scrap = 0; return e.pilot ? bring(e.pilot, n, s) : [n, s];
}
export function health(e) { if (e.pilot) e.pilot.hp[e.mech] = Math.round(Math.max(MIN_HP, Math.min(1, e.hp / e.max)) * 1e4) / 1e4; } // damage goes home with you, down to MIN_HP
// Everything you carry is gone from your mech. Whoever destroyed you gets it. Your ammo stays yours.
function spill(e) {
  const lost = { n: e.carry, s: e.scrap }; e.carry = e.scrap = 0; if (e.pilot) e.unsaved = true; return lost;
}

export class Room {
  constructor(world, div, x, y, A = makeArena(div, x, y)) {
    this.world = world; this.x = x; this.y = y; this.div = div; this.lv = divLevel(div); this.A = A; this.name = sector(x, y); this.tick = Math.floor(Math.random() * 1000);
    this.ents = []; this.shots = []; this.mines = []; this.coils = []; this.pools = []; this.bombs = []; this.crates = []; this.ev = []; this.items = []; this.kind = KINDS[this.A.kind]; this.crateT = 5; this.nid = 1; this.humans = 0; this.calm = 0; this.due = rand(...this.kind.due); const room = this; Object.defineProperty(this.A, 'crates', { get: () => room.crates }); Object.defineProperty(this.A, 'pools', { get: () => room.pools });
    if (this.A.mid === 'turret') this.turret = { id: uid++, x: W / 2, y: H / 2, h: 0, hp: 160, cd: 0, back: 0, by: new Map(), took: 0 };
    for (let i = 0; i < this.kind.crates; i++) this.newCrate();
  }
  // Small differences that a Salvage Run fills in: weapon numbers of a mech, who is on the same side, what else a newcomer has to know.
  D(e, id) { return WEAPONS[id]; }
  full(e, id) { return magOf(id, e.arms[id].m); }
  mates() { return false; }
  landed() {}      // a shot, grenade, bomb or mine has done its damage
  own() { return null; } // what only you get to know in every update
  row(e) { return [r1(e.s.x), r1(e.s.y), r3(e.s.h)]; }
  extra() { return {}; }
  info(e) { return Room.info(e); }
  static info(e) { return { id: e.id, name: e.name, tag: e.tag, mech: e.mech, div: e.div, paint: e.paint, rank: divOf(e.rating), bot: e.bot ? 1 : 0 }; }
  /* ---------- coming and going ---------- */
  add(e, side) { // side: the gate the mech arrives through; without one it drops in at an open spot
    e.room = this; const g = GATES[side];
    if (g) { e.s.x = g.x - g.dx * (GATE + e.st.r + 8); e.s.y = g.y - g.dy * (GATE + e.st.r + 8); e.s.h = Math.atan2(-g.dy, -g.dx); e.s.vx = e.s.vy = 0; e.prot = Math.max(e.prot, 1.5); } else this.place(e);
    e.hist.length = 0; e.nav = null; this.ents.push(e); if (e.conn) this.humans++; this.ev.push(['j', this.info(e)]);
    if (e.conn) this.tell(e.conn, e, g ? side : -1);
  }
  tell(c, e, side) { // everything there is to know about this arena
    c.send({ t: 'room', div: this.div, cap: e.cap, x: this.x, y: this.y, k: this.tick, you: e.id, side, list: this.ents.map(q => this.info(q)), crates: this.crates.map(c => [c.id, c.x, c.y, c.big]), items: this.items.map(c => [c.id, c.x, c.y, c.k, c.v]), mines: this.mines.map(m => [m.id, m.x, m.y, m.o.id]), coils: this.coils.map(c => [c.id, c.x, c.y, c.o.id]), pools: this.pools.map(p => [p.id, p.x, p.y, p.r, p.by, p.lit ? 1 : 0]), bombs: this.bombs.map(b => [b.id, r1(b.x), r1(b.y), b.on ? b.on.id : 0, r1(b.t)]), down: this.A.obs.map((o, i) => o.up ? -1 : i).filter(i => i >= 0), turret: this.turret ? { id: this.turret.id } : null, mp: this.world.map(this.div), ...this.extra(e) });
  }
  remove(e, walked) { // walked: through a gate. Everyone else who goes while still standing is lifted out by a beam
    const i = this.ents.indexOf(e); if (i < 0) return; this.ents.splice(i, 1); if (e.conn) this.humans--; this.ev.push(['q', e.id, walked || e.dead ? 0 : 1]); e.room = null; e.tow = null; for (const c of this.coils.filter(c => c.o === e)) this.uncoil(c); for (const q of this.ents) q.by.delete(e); }
  place(e) { let best = null, bd = -1; for (let i = 0; i < 14; i++) { const p = this.openSpot(e.st.r + 4), d = Math.min(...this.ents.filter(q => q !== e && !q.dead).map(q => Math.hypot(q.s.x - p.x, q.s.y - p.y)), 900); if (d > bd) { bd = d; best = p; } } e.s.x = best.x; e.s.y = best.y; e.s.h = Math.atan2(H / 2 - best.y, W / 2 - best.x); }
  openSpot(r) { for (let i = 0; ; i++) { const p = { x: rand(70, W - 70), y: rand(70, H - 70) }, x = p.x, y = p.y; if (GATES.some(g => Math.hypot(g.x - x, g.y - y) < 95)) continue; pushOut(this.A, p, r); if (Math.hypot(p.x - x, p.y - y) < .5 || i > 60) return p; } }
  newCrate() { // crates have to be broken open; big ones are metal and hold more
    let p; for (let i = 0; i < 12; i++) { p = this.openSpot(30); if (!this.ents.some(e => Math.hypot(e.s.x - p.x, e.s.y - p.y) < 80) && !(this.turret && Math.hypot(p.x - W / 2, p.y - H / 2) < 90)) break; }
    const big = Math.random() < this.kind.big ? 1 : 0, c = { id: this.nid++, x: Math.round(p.x), y: Math.round(p.y), r: big ? 20 : 15, big, box: true, hp: (big ? 70 : 16) * (1 + this.div * .5), hist: [] }; c.s = c; c.st = c; this.crates.push(c); this.ev.push(['c', c.id, c.x, c.y, big]);
  }
  kept(c, e) { return !!c.by && c.by !== e && this.tick < c.first && this.ents.includes(c.by); } // still set aside for the player who broke the crate
  drop(at, k, v, t = 45, by = null) { // by: a player who gets first pick for a few seconds before bots go for it
    const p = { x: at.x + rand(-1, 1), y: at.y + rand(-1, 1) }; pushOut(this.A, p, 16); const c = { id: this.nid++, x: Math.round(p.x), y: Math.round(p.y), k: ITEMS.indexOf(k), v: Math.round(v), t, by: by?.pilot ? by : null, first: this.tick + 8 * TICK }; this.items.push(c); this.ev.push(['i', c.id, c.x, c.y, c.k, c.v]); }
  open(c, by) { c.gone = true; // what comes out depends on the reward level of whoever broke it
    this.crates.splice(this.crates.indexOf(c), 1); this.ev.push(['t', c.id]); const e = by?.M ? by : null, L = e?.pilot ? levelOf(e) : 1, n = c.big ? 3 : 1; if (e) { e.broken++; e.crates++; if (e.pilot) { e.pilot.crates++; e.unsaved = true; } }
    if (!c.big && Math.random() < EMPTY) { e?.conn?.send({ t: 'gain', m: 'Empty crate' }); return; } // metal crates always hold something
    if (c.big && Math.random() < LUCKY) this.drop({ x: c.x, y: c.y }, 'salvage', salvageOf(this.div), 45, e);
    for (let i = 0; i < n; i++) { const at = { x: c.x + (n > 1 ? Math.cos(i * 2.1) * 26 : 0), y: c.y + (n > 1 ? Math.sin(i * 2.1) * 26 : 0) }, q = Math.random(), hurt = e && e.hp < e.max * .5; if (q < (hurt ? .28 : .12)) this.drop(at, 'repair', 35 + L * 6, 45, e); else if (q < .36) this.drop(at, 'ammo', L >= 5 ? 2 : 1, 45, e); else if (q < .4 + L * .008) this.drop(at, 'special', L >= 7 ? 2 : 1, 45, e); else this.drop(at, 'cash', (rand(12, 24) + this.lv * 3) * (c.big ? 1 : 1.5) * runPay(L) * (Math.random() < .03 * L ? 3 : 1), 45, e); }
  }

  input(e, m) { if (e.inq.length < 12) e.inq.push(m); }
  gone(e) { e.dead -= DT; e.inq.length = 0; if (e.dead <= 0) { if (e.conn) e.conn.leave(); else this.remove(e); } } // nobody comes back in the same arena: players return to the hangar, bots are replaced elsewhere
  drive(e) { if (!e.bt && (e.carry >= e.bot.goal || e.hp < e.max * .25)) { this.world.home(e); return false; } e.btn = think(this, e); return true; }
  doors() { const A = this.A; for (const e of [...this.ents]) if (!e.dead) for (let i = 0; i < 4; i++) if (A.gates[i] && Math.abs(e.s.x - GATES[i].x) < GATE - 6 && Math.abs(e.s.y - GATES[i].y) < GATE - 6) { if (e.bt > 0) { if (e.bot) { e.bot.exit = null; e.bot.t = 0; } } else if (!e.bot || e.bot.exit === i) this.world.move(e, i); break; } } // gates stay shut during a fight
  /* ---------- one tick ---------- */
  step() {
    this.tick++; const A = this.A;
    for (const e of [...this.ents]) {
      if (e.dead) { this.gone(e); continue; }
      if (e.conn) { // Inputs arrive one per tick. A short backlog is allowed, never extra speed.
        const m = e.inq.shift(); if (e.inq.length > 6) e.inq.splice(0, e.inq.length - 3); if (m) { e.ack = m[0]; e.btn = m[1]; e.lag = m[3]; e.aim = m[4]; this.pick(e, e.slot[m[2] - 1]); e.idle = 0; } else if ((e.idle = (e.idle || 0) + 1) > 12) e.btn &= e.charge > 0 ? FIRE : 0; // a stutter must not throw a grenade that is still being held
      } else if (!this.drive(e)) continue;
      e.alive += DT; e.bt = Math.max(0, e.bt - DT); stepMech(e.s, e.btn, e.st, A, DT, e.aim); if (e.tow) this.haul(e); this.arms(e);
      e.prot = Math.max(0, e.prot - DT); e.shield = Math.max(0, e.shield - DT); e.hurtT += DT; if (e.hurtT > 4 && e.sh < e.shMax && !e.T) e.sh = Math.min(e.shMax, e.sh + e.shMax * .22 * DT); // the shield recharges, health does not
      for (const c of this.items) if (Math.hypot(c.x - e.s.x, c.y - e.s.y) < e.st.r + 15 && e.side !== 'wild' && !(e.bot && this.kept(c, e))) { this.items.splice(this.items.indexOf(c), 1); this.ev.push(['p', c.id, e.id]); this.loot(e, ITEMS[c.k], c.v); break; }
      if (A.zone && Math.abs(e.s.x - A.zone.x) < A.zone.w && Math.abs(e.s.y - A.zone.y) < A.zone.h) { e.zoneT = (e.zoneT || 0) + DT; if (e.zoneT >= 2) { e.zoneT = 0; this.pay(e, 4 + this.lv, 'Marked area'); } } else e.zoneT = 0;
    }
    for (let i = 0; i < this.ents.length; i++) for (let j = i + 1; j < this.ents.length; j++) { const a = this.ents[i], b = this.ents[j]; if (a.dead || b.dead) continue; const dx = b.s.x - a.s.x, dy = b.s.y - a.s.y, d = Math.hypot(dx, dy) || 1, o = a.st.r + b.st.r - d; if (o > 0) { a.s.x -= dx / d * o / 2; a.s.y -= dy / d * o / 2; b.s.x += dx / d * o / 2; b.s.y += dy / d * o / 2; pushOut(A, a.s, a.st.r); pushOut(A, b.s, b.st.r); } }
    for (const e of this.ents) e.hist[this.tick % HIST] = { k: this.tick, x: e.s.x, y: e.s.y };
    this.fly(); this.boom(); this.guard(); this.gear();
    for (const c of [...this.items]) if ((c.t -= DT) <= 0) { this.items.splice(this.items.indexOf(c), 1); this.ev.push(['p', c.id, 0]); }
    this.crateT -= DT; if (this.crateT <= 0) { this.crateT = rand(...this.kind.every); if (this.crates.length < this.kind.crates) this.newCrate(); }
    for (const o of A.obs) if (!o.up && (o.t -= DT) <= 0) { if (this.ents.some(e => !e.dead && Math.abs(e.s.x - o.x) < o.w + 40 && Math.abs(e.s.y - o.y) < o.h + 40)) o.t = 1; else { o.up = true; o.hp = 0; this.ev.push(['b', A.obs.indexOf(o), 1]); } }
    this.doors();
    if (this.tick % SNAP_EVERY === 0) this.snap();
  }
  /* ---------- weapons ---------- */
  pick(e, id) { if (id && id !== e.w && e.arms[id]) { e.w = id; e.charge = 0; e.rl = 0; e.cd = Math.max(e.cd, .25); } }
  arms(e) {
    const D = this.D(e, e.w), arm = e.arms[e.w]; e.cd = Math.max(0, e.cd - DT); e.spcd = Math.max(0, e.spcd - DT); e.firing = false;
    if (e.btn & SPECIAL && !e.spcd && e.special > 0) this.special(e);
    if (D.mag) {
      if (e.rl > 0) { e.rl -= DT; if (e.rl <= 0) { e.mag[e.w] = free(e.w) || e.inf ? this.full(e, e.w) : Math.min(this.full(e, e.w), arm.a); e.rl = 0; } return; }
      if (e.mag[e.w] <= 0) { if (free(e.w) || e.inf || arm.a > 0) e.rl = D.rl; return; }
    }
    // Reloading happens when the magazine is empty or when you ask for it, never on its own.
    if (D.mag && e.btn & RELOAD && e.mag[e.w] < this.full(e, e.w) && (free(e.w) || e.inf || arm.a > e.mag[e.w])) { e.rl = D.rl; e.charge = 0; return; }
    if (D.kind === 'lob') { // hold to charge, let go to throw
      if (e.shield > 0) { e.charge = 0; return; } if (e.btn & FIRE) { if (!e.cd) { e.charge = Math.min(1, e.charge + DT / D.charge); } return; } if (e.charge > 0) { const c = e.charge; e.charge = 0; e.cd = D.cd; this.spend(e, arm); this.lob(e, D, D.dmg * power(arm.p), c); return; }
    }
    if (!(e.btn & FIRE)) return; if (e.shield > 0) return; e.firing = true; if (e.cd > 0) return; e.cd = D.cd; if (D.mag) this.spend(e, arm); e.prot = 0; this.fire(e, e.w, D, D.dmg * power(arm.p));
  }
  spend(e, arm) { e.mag[e.w]--; e.prot = 0; if (!free(e.w) && !e.inf) arm.a = Math.max(0, arm.a - 1); }
  lob(e, D, dmg, charge) { // a grenade: flies over everything and explodes where it lands
    const { x, y, h } = e.s, c = Math.cos(h), s = Math.sin(h); let d = D.near + (D.range - D.near) * charge; const room = (p, v, max) => v > 0 ? (max - 14 - p) / v : v < 0 ? (14 - p) / v : 1e9; d = Math.max(30, Math.min(d, room(x, c, W), room(y, s, H)));
    const id = this.nid++; this.ev.push(['f', id, e.id, e.w, r1(x), r1(y), r3(h), Math.round(d)]); this.shots.push({ id, o: e, w: e.w, x, y, vx: c * D.speed, vy: s * D.speed, left: d, r: 6, dmg, splash: D.splash, lob: true });
  }
  seen(q, e) { const h = e.lag ? q.hist[(this.tick - Math.min(HIST - 2, Math.round(e.lag))) % HIST] : null; return h && h.k > this.tick - HIST ? h : q.s; } // where the shooter saw the target
  front(e, range, cone) { // what is in a cone with a clear line: mechs first, then crates and coils, nearest first
    const out = []; for (const q of this.things()) { if (q === e || q.dead || q.o === e || this.mates(e, q)) continue; const p = this.seen(q, e), dx = p.x - e.s.x, dy = p.y - e.s.y, d = Math.hypot(dx, dy) - q.st.r; if (d > range || Math.abs(wrap(Math.atan2(dy, dx) - e.s.h)) > cone + Math.atan2(q.st.r, d + q.st.r)) continue; const c = cast(this.A, e.s.x, e.s.y, p.x, p.y); if (c && c.o?.k !== 'block' && c.t < 1 - q.st.r / (d + q.st.r + 1)) continue; out.push([d + (q.box || q.coil ? 1e4 : 0), q]); }
    return out.sort((a, b) => a[0] - b[0]).map(q => q[1]);
  }
  targets() { const t = this.turret; if (!t || t.back) return this.ents; t.s = t; t.st = { r: 26 }; t.hist = []; return [...this.ents, t]; }
  things() { return [...this.targets(), ...this.crates, ...this.coils]; } // whatever has an owner (o) cannot be hit by that owner
  fire(e, id, D, dmg) {
    const { x, y, h } = e.s;
    if (D.kind === 'shot') {
      // Light aim help: a shot that is nearly on target is nudged on to it.
      let a = h; const q = this.front(e, D.range, .1)[0]; if (q) { const p = this.seen(q, e); a = Math.atan2(p.y - y, p.x - x); } a += rand(-D.spread, D.spread);
      const id2 = this.nid++, sx = x + Math.cos(h) * (e.st.r + 4), sy = y + Math.sin(h) * (e.st.r + 4); this.ev.push(['f', id2, e.id, id, r1(sx), r1(sy), r3(a)]);
      const n = D.n || 1; for (let i = 0; i < n; i++) { const b = n > 1 ? a + D.fan * (i / (n - 1) - .5) : a; this.shots.push({ id: n > 1 ? id2 + '.' + i : id2, o: e, w: id, x: x, y: y, vx: Math.cos(b) * D.speed, vy: Math.sin(b) * D.speed, left: D.range, r: D.r, dmg, splash: D.splash, fuse: D.fuse, pull: D.pull }); }
    } else if (D.kind === 'melee' || D.kind === 'spray') { for (const q of this.front(e, D.range - (D.kind === 'melee' ? 26 : 0), D.cone)) this.hurt(q, dmg, e, id); this.pop(x + Math.cos(h) * D.range * .6, y + Math.sin(h) * D.range * .6, 20, dmg, e); if (id === 'flame') this.light(e, D, dmg); }
    else if (D.kind === 'arc') { const q = this.front(e, D.range, D.cone)[0]; this.ev.push(['z', e.id, q ? q.id : 0]); if (q) { this.hurt(q, dmg, e, id); let b = null, bd = 130; for (const o of this.ents) if (o !== e && o !== q && !o.dead) { const d = Math.hypot(o.s.x - q.s.x, o.s.y - q.s.y); if (d < bd) { bd = d; b = o; } } if (b) this.hurt(b, dmg * .5, e, id); } }
    else if (D.kind === 'shock') { this.ev.push(['w', e.id]); for (const q of this.things()) if (q !== e && !q.dead && q.o !== e) { const p = this.seen(q, e), dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1; if (d < D.range + q.st.r) { this.hurt(q, dmg, e, id); if (!q.dead && q.M) { q.s.vx += dx / d * 420; q.s.vy += dy / d * 420; } } } this.pop(x, y, D.range, dmg, e); }
    else if (D.kind === 'mine') { const m = { id: this.nid++, x: r1(x - Math.cos(h) * (e.st.r + 12)), y: r1(y - Math.sin(h) * (e.st.r + 12)), o: e, dmg, t: 0 }; const mine = this.mines.filter(q => q.o === e); if (mine.length > 5) this.unmine(mine[0]); this.mines.push(m); this.ev.push(['m', m.id, m.x, m.y, e.id]); }
    else if (D.kind === 'coil') { // set down in front of you, or as far as the wall allows
      const own = this.coils.filter(c => c.o === e); if (own.length >= D.most) this.uncoil(own[0]); const dx = Math.cos(h) * 62, dy = Math.sin(h) * 62, w = cast(this.A, x, y, x + dx, y + dy, 14), k = w ? Math.max(0, w.t - .05) : 1, p = { x: x + dx * k, y: y + dy * k }; pushOut(this.A, p, 14);
      const c = { id: this.nid++, x: r1(p.x), y: r1(p.y), o: e, dmg, coil: true, hp: D.hp + D.hp * .25 * this.div, t: D.time, cd: .7, r: 15, hist: [] }; c.s = c; c.st = c; this.coils.push(c); this.ev.push(['coil', c.id, c.x, c.y, e.id]);
    }
  }
  // A harpooned mech is dragged along until it is close, time is up, or a wall gets between the two.
  haul(e) {
    const T = e.tow, o = T.o, dx = o.s.x - e.s.x, dy = o.s.y - e.s.y, d = Math.hypot(dx, dy) || 1, near = e.st.r + o.st.r + 22; T.t -= DT;
    if (T.t <= 0 || o.dead || o.room !== this || d <= near || cast(this.A, e.s.x, e.s.y, o.s.x, o.s.y)) { e.tow = null; this.ev.push(['tow', o.id, e.id, 0]); return; }
    const k = Math.min(430 * DT, d - near) / d; e.s.x += dx * k; e.s.y += dy * k; pushOut(this.A, e.s, e.st.r);
  }
  uncoil(c, broken) { const i = this.coils.indexOf(c); if (i < 0) return; c.gone = true; this.coils.splice(i, 1); this.ev.push(['uncoil', c.id, broken ? 1 : 0]); }
  puddle(b) {
    const D = this.D(b.o, b.w), own = this.pools.filter(p => p.o === b.o); if (own.length >= D.most) this.dry(own[0]); const at = { x: b.x, y: b.y }; pushOut(this.A, at, 22);
    const p = { id: this.nid++, x: r1(at.x), y: r1(at.y), r: D.pool, by: b.o.st.id, o: b.o, t: D.time, cd: 0, lit: null, burn: 0 }; this.pools.push(p); this.ev.push(['pool', p.id, p.x, p.y, p.r, p.by]);
    for (const q of [...this.ents]) if (q !== b.o && !q.dead && Math.hypot(q.s.x - p.x, q.s.y - p.y) < p.r) this.hurt(q, b.dmg, b.o, b.w);
  }
  dry(p) { this.pools.splice(this.pools.indexOf(p), 1); this.ev.push(['dry', p.id]); }
  light(e, D, dmg) { // a flame that reaches tar sets it on fire, whoever threw it. It burns everyone except whoever lit it
    for (const p of this.pools) { if (p.lit) continue; const dx = p.x - e.s.x, dy = p.y - e.s.y, d = Math.hypot(dx, dy); if (d - p.r > D.range || d > p.r && Math.abs(wrap(Math.atan2(dy, dx) - e.s.h)) > D.cone + Math.atan2(p.r * .7, d) || cast(this.A, e.s.x, e.s.y, p.x, p.y)) continue; p.lit = e; p.t = 5; p.burn = WEAPONS.tar.burn * dmg / D.dmg; this.ev.push(['lit', p.id]); }
  }
  // A bomb sticks to the mech it hits. If it hits nothing, it stays where it lands.
  stick(b, x, y, hit) { const on = hit?.M ? hit : null; this.bombs.push({ id: b.id, o: b.o, w: b.w, dmg: b.dmg, splash: b.splash, t: b.fuse, T: b.T, x, y, on, dx: on ? x - on.s.x : 0, dy: on ? y - on.s.y : 0 }); this.ev.push(['stick', b.id, r1(x), r1(y), on ? on.id : 0, b.fuse, b.splash]); }
  gear() { this.fuses(); this.coiling(); this.burning(); }
  fuses() {
    for (const b of [...this.bombs]) { if (b.on && (b.on.dead || b.on.room !== this)) b.on = null; if (b.on) { b.x = b.on.s.x + b.dx; b.y = b.on.s.y + b.dy; } if ((b.t -= DT) > 0) continue; this.bombs.splice(this.bombs.indexOf(b), 1); this.ev.push(['unstick', b.id]); this.blast(b.x, b.y, b.splash, b.dmg, b.o, b.w, b.on); this.landed(b, b.x, b.y, b.on); }
  }
  coiling() {
    const D = WEAPONS.coil;
    for (const c of [...this.coils]) {
      c.t -= DT; c.cd -= DT; if (c.t <= 0 || c.o.dead || c.o.room !== this) { this.uncoil(c); continue; } if (c.cd > 0) continue; let q = null, bd = D.range;
      for (const e of this.ents) if (e !== c.o && !e.dead && !e.prot) { const d = Math.hypot(e.s.x - c.x, e.s.y - c.y); if (d < bd && !cast(this.A, c.x, c.y, e.s.x, e.s.y)) { bd = d; q = e; } } if (!q) continue; c.cd = D.every; this.ev.push(['zap', c.id, q.id]); this.hurt(q, c.dmg, c.o, 'coil');
    }
  }
  burning() {
    for (const p of [...this.pools]) { p.t -= DT; if (p.t <= 0) { this.dry(p); continue; } if (!p.lit || (p.cd -= DT) > 0) continue; p.cd = .25; for (const q of [...this.ents]) if (q !== p.lit && !q.dead && Math.hypot(q.s.x - p.x, q.s.y - p.y) < p.r + 6) this.hurt(q, p.burn * .25, p.lit, 'tar'); }
  }
  special(e) {
    e.special--; e.spcd = SP_CD; if (e.pilot) e.pilot.special = e.special; this.ev.push(['s', e.id]);
    if (e.M.special === 'boost') e.s.boost = e.M.dur; else if (e.M.special === 'shield') e.shield = e.M.dur;
    else { const id = this.nid++; this.ev.push(['f', id, e.id, 'homing', r1(e.s.x), r1(e.s.y), r3(e.s.h)]); this.shots.push({ id, o: e, w: 'homing', x: e.s.x, y: e.s.y, vx: Math.cos(e.s.h) * 330, vy: Math.sin(e.s.h) * 330, left: 1300, r: 7, dmg: 46 + 3 * e.div, splash: 60, seek: true }); e.prot = 0; }
  }
  fly() {
    const all = this.things(), was = this.shots; this.shots = []; const kept = was.filter(b => {
      this.at = b; if (b.blade) return this.blade(b); if (b.lob) { b.x += b.vx * DT; b.y += b.vy * DT; b.left -= Math.hypot(b.vx, b.vy) * DT; if (b.left > 0) return true; this.ev.push(['h', b.id, r1(b.x), r1(b.y), 0]); if (WEAPONS[b.w]?.pool) this.puddle(b); else this.blast(b.x, b.y, b.splash, b.dmg, b.o, b.w); this.landed(b, b.x, b.y, null); return false; }
      if (b.seek) { let t = null, bd = 520; for (const q of this.targets()) if (q !== b.o && !q.dead && !this.mates(b.o, q)) { const d = Math.hypot(q.s.x - b.x, q.s.y - b.y); if (d < bd) { bd = d; t = q; } } if (t) { const a = Math.atan2(b.vy, b.vx), w = wrap(Math.atan2(t.s.y - b.y, t.s.x - b.x) - a), S = b.sp || 330, m = (b.turn || 3.4) * DT, n = a + Math.max(-m, Math.min(m, w)); b.vx = Math.cos(n) * S; b.vy = Math.sin(n) * S; } if ((this.tick + (b.off || 0)) % (b.sp ? 8 : 4) === 0) this.ev.push(['g', b.id, r1(b.x), r1(b.y), r3(Math.atan2(b.vy, b.vx))]); }
      const nx = b.x + b.vx * DT, ny = b.y + b.vy * DT, c = cast(this.A, b.x, b.y, nx, ny, b.r * .5); let t = c ? c.t : 1, hit = null; const dx = nx - b.x, dy = ny - b.y, L = dx * dx + dy * dy;
      for (const q of all) { if (q === b.o || q.dead || q.o === b.o || q.gone || b.hits?.has(q) || this.mates(b.o, q)) continue; const u = Math.max(0, Math.min(1, ((q.s.x - b.x) * dx + (q.s.y - b.y) * dy) / L)), d = Math.hypot(b.x + dx * u - q.s.x, b.y + dy * u - q.s.y); if (d < q.st.r + b.r && u <= t) { t = u; hit = q; } }
      b.left -= Math.sqrt(L); if (!hit && !c && b.left > 0) { b.x = nx; b.y = ny; return true; }
      const x = b.x + dx * t, y = b.y + dy * t; if (b.hop > 0 && c && !hit) return this.hop(b, c, x, y); if (hit && b.hits) return this.spear(b, hit, x, y); if (b.fuse) { this.stick(b, x, y, hit); return false; } if (hit || !b.quiet) this.ev.push(['h', b.id, r1(x), r1(y), hit ? hit.id : 0]);
      if (b.splash) this.blast(x, y, b.splash, b.dmg, b.o, b.w, hit); else if (hit) { const held = hit.M && !hit.prot && b.pull; this.hurt(hit, b.dmg, b.o, b.w); if (held && !hit.dead && !b.o.dead && b.o.room === this) { hit.tow = { o: b.o, t: b.pull }; this.ev.push(['tow', b.o.id, hit.id, 1]); } } else if (c?.o) this.chip(c.o, b.dmg, b.o); if (b.T) this.landed(b, x, y, hit); return false;
    }); this.shots = this.shots.length ? kept.concat(this.shots) : kept; this.at = null; // at: where the damage comes from, for shields that only cover the front
  }
  blast(x, y, r, dmg, by, w, direct) { const was = this.at; this.at = { x, y }; this.ev.push(['x', r1(x), r1(y), r, w]); for (const q of this.things()) { if (q.dead || q.coil && q.o === by) continue; const d = Math.hypot(q.s.x - x, q.s.y - y) - q.st.r; if (q === direct) this.hurt(q, dmg, by, w); else if (d < r) this.hurt(q, dmg * (1 - .6 * Math.max(0, d) / r) * (q === by ? .35 : 1), by, w); } this.pop(x, y, r, dmg, by); this.at = was; }
  pop(x, y, r, dmg, by) { for (const o of this.A.obs) if (o.up && o.k === 'barrels') { const dx = Math.max(0, Math.abs(o.x - x) - o.w), dy = Math.max(0, Math.abs(o.y - y) - o.h); if (Math.hypot(dx, dy) < r) this.chip(o, dmg, by); } }
  chip(o, dmg, by) { if (o.k === 'block' && this.turret && !this.turret.back) return this.hurt(this.turret, dmg, by, ''); if (o.k !== 'barrels' || !o.up) return; o.hp = (o.hp || 0) + dmg; if (o.hp >= 34) { o.up = false; o.t = 28; this.ev.push(['b', this.A.obs.indexOf(o), 0]); this.blast(o.x, o.y, 105, 34, by, 'barrel'); } }
  unmine(m) { this.mines.splice(this.mines.indexOf(m), 1); this.ev.push(['n', m.id]); }
  boom() { for (const m of [...this.mines]) { m.t += DT; const gone = !this.ents.includes(m.o); if (m.t > 45 || (gone && m.t > 12)) { this.unmine(m); continue; } if (m.t > .8 && this.ents.some(e => e !== m.o && !e.dead && !e.prot && Math.hypot(e.s.x - m.x, e.s.y - m.y) < e.st.r + 20)) { this.unmine(m); this.blast(m.x, m.y, WEAPONS.mine.splash, m.dmg, m.o, 'mine'); } } }
  guard() { // the turret in the middle shoots whoever comes near
    const t = this.turret; if (!t) return; if (t.back) { t.back -= DT; if (t.back <= 0) { t.back = 0; t.hp = 160; this.ev.push(['u', 1]); } return; }
    let q = null, bd = 300; for (const e of this.ents) if (!e.dead && !e.prot) { const d = Math.hypot(e.s.x - t.x, e.s.y - t.y); if (d < bd && !(cast(this.A, t.x + (e.s.x - t.x) / d * 52, t.y + (e.s.y - t.y) / d * 52, e.s.x, e.s.y))) { bd = d; q = e; } } t.cd -= DT; if (!q) return;
    const a = Math.atan2(q.s.y - t.y, q.s.x - t.x), w = wrap(a - t.h); t.h = wrap(t.h + Math.max(-2.4 * DT, Math.min(2.4 * DT, w))); if (Math.abs(w) < .15 && t.cd <= 0) { t.cd = .55; const id = this.nid++, x = t.x + Math.cos(t.h) * 52, y = t.y + Math.sin(t.h) * 52; this.ev.push(['f', id, t.id, 'turret', r1(x), r1(y), r3(t.h)]); this.shots.push({ id, o: t, w: 'turret', x, y, vx: Math.cos(t.h) * 520, vy: Math.sin(t.h) * 520, left: 380, r: 4, dmg: 6 + this.lv }); }
  }
  /* ---------- damage and rewards ---------- */
  hurt(q, dmg, by, w) {
    if (q.box) { if (q.hp <= 0) return; q.hp -= dmg; if (q.hp <= 0) this.open(q, by); else this.ev.push(['o', q.id]); return; }
    if (q.coil) { if (q.hp <= 0) return; q.hp -= dmg; if (q.hp <= 0) this.uncoil(q, 1); else this.ev.push(['dent', q.id]); return; }
    if (by?.M && by !== q) by.bt = BATTLE;
    if (q === this.turret) { if (q.back) return; dmg = Math.min(dmg, q.hp); q.took += dmg; if (by?.M) q.by.set(by, (q.by.get(by) || 0) + dmg); q.hp -= dmg; this.ev.push(['d', q.id, 1]); if (q.hp <= 0) { q.back = 45; this.ev.push(['u', 0], ['x', q.x, q.y, 90, 'barrel']); for (const [e, d] of q.by) { const c = (50 + this.lv * 8) * d / q.took; if (c >= .5 && !e.dead && this.ents.includes(e)) this.pay(e, c, 'Turret destroyed' + (d < q.took * .995 ? ' (' + Math.round(d / q.took * 100) + '% of the damage)' : '')); } q.by.clear(); q.took = 0; } return; }
    if (q.dead || q.prot > 0) return; if (q.shield > 0) { this.ev.push(['d', q.id, 0]); return; }
    if (by?.M?.good === q.mech) dmg *= COUNTER; dmg = Math.min(dmg, q.sh + q.hp); q.took += dmg; q.hurtT = 0; q.bt = BATTLE; q.lastBy = by; if (by && by !== q && by.M) { q.by.set(by, (q.by.get(by) || 0) + dmg); q.foe = by; q.foeT = this.tick; }
    const s = Math.min(q.sh, dmg); q.sh -= s; q.hp -= dmg - s; this.ev.push(['d', q.id, s < dmg ? 1 : 2]); if (q.hp <= 0) this.kill(q, by, w);
  }
  kill(q, by, w) {
    q.hp = 0; q.dead = 4; if (q.tow) { this.ev.push(['tow', q.tow.o.id, q.id, 0]); q.tow = null; } q.bt = 0; q.charge = 0; q.firing = false; q.spree = 0; let k = by && by !== q && by.M && this.ents.includes(by) ? by : null, bd = 0; if (!k) for (const [e, d] of q.by) if (d > bd && this.ents.includes(e)) { bd = d; k = e; }
    this.ev.push(['k', q.id, k ? k.id : 0, w || '']); this.world.feed?.(this, k, q, w || ''); if (q.pilot) { q.pilot.deaths++; q.unsaved = true; }
    // Everything is paid out at once, split by damage done: a set amount at each player's own reward level, plus what a destroyed player was carrying. The part done by bots, turrets and barrels is gone.
    const F = this.world.feuds, share = k?.pilot && q.pilot ? F.record(k.pilot.id, q.pilot.id) : 1, total = q.took, part = e => total > 0 ? (q.by.get(e) || 0) / total : e === k ? 1 : 0, again = e => e === k ? share : e.pilot && q.pilot ? F.share(e.pilot.id, q.pilot.id) : 1;
    const lost = spill(q), bag = q.pilot ? lost : { n: 0, s: 0 }, cash = 30 + divLevel(q.div) * 7 + (q.bot ? cashOf(q.div) : 0); let top = null, most = 0;
    for (const e of new Set([k, ...q.by.keys()])) {
      if (!e || !this.ents.includes(e)) continue; const d = part(e), g = again(e); e.spree += d * g; if (e === k) { k.kills++; if (k.pilot) k.pilot.kills++; this.rate(k, q, share); }
      if (e.dead) continue; const f = d * g * (e.pilot ? runPay(levelOf(e)) : 1), c = Math.round(cash * f + bag.n * d), n = Math.round(salvageOf(q.div) * f + bag.s * d); e.earned += c; e.carry += c; e.scrap += n; if (d > most) { most = d; top = e; }
      const note = [d < .995 && Math.round(d * 100) + '% of the damage', g < 1 && Math.round(g * 100) + '% reward'].filter(Boolean).join(', '), got = [c && c + ' credits', n && n + ' salvage'].filter(Boolean).join(' and ');
      if (got) e.conn?.send({ t: 'gain', m: (e === k ? '' : 'Assist: ') + q.name + ' destroyed' + (note ? ' (' + note + ')' : '') + ': +' + got, c, s: n, paid: 1 });
    }
    q.by.clear(); q.took = 0; const home = q.pilot ? loseSalvage(q.pilot, q.div, share) : 0; q.conn?.send({ t: 'lost', n: lost.n, s: lost.s, a: lost.a, h: home }); q.conn?.save?.(); if (top && Math.random() < .35) this.loot(top, 'repair', 45);
  }
  // Skill rating: beating someone rated above you is worth more, losing to them costs less.
  rate(k, q, share = 1) { const was = [k, q].map(e => divOf(e.rating)); const E = expected(k.rating, q.rating); if (k.pilot) { k.rating = k.pilot.rating = Math.round((k.rating + 24 * share * (1 - E)) * 10) / 10; k.pilot.best = Math.max(k.pilot.best, k.rating); k.unsaved = true; } if (q.pilot) { q.rating = q.pilot.rating = Math.max(0, Math.round((q.rating - 20 * share * (1 - E)) * 10) / 10); q.unsaved = true; } [k, q].forEach((e, i) => { const r = divOf(e.rating); if (r !== was[i]) this.ev.push(['R', e.id, r]); }); }
  pay(e, c, why) { c = Math.round(c * runPay(levelOf(e))); e.earned += c; e.carry += c; e.conn?.send({ t: 'gain', m: why + ': +' + c + ' credits', c }); }
  loot(e, k, v) {
    const say = (m, c) => e.conn?.send({ t: 'gain', m, c }); if (k === 'cash') { e.earned += v; e.carry += v; return say('Credits: +' + v, v); } if (k === 'repair') { e.hp = Math.min(e.max, e.hp + e.max * v / 100); return say('Repair kit'); }
    if (k === 'special') { e.special = Math.min(SP_CARRY, e.special + v); if (e.pilot) e.pilot.special = e.special; e.unsaved = true; return say('Special: +' + v); }
    if (k === 'salvage') { e.scrap += v; return say('Salvage: +' + v); }
    const refill = e.slot.filter(id => e.arms[id] && !free(id)); if (!refill.length) return; const id = refill.includes(e.w) ? e.w : refill[Math.floor(Math.random() * refill.length)], n = magOf(id, e.arms[id].m) * v; e.arms[id].a = Math.max(e.arms[id].a, Math.min(magOf(id, e.arms[id].m) * STORE, e.arms[id].a + n)); e.unsaved = true; say(WEAPONS[id].name + ' ammo: +' + n);
  }
  snap() {
    const ev = this.ev; this.ev = []; if (!this.humans) return;
    const base = JSON.stringify({ t: 's', k: this.tick, e: this.ents.map(e => [e.id, ...this.row(e), Math.ceil(e.hp / e.max * 100), Math.round(e.sh / (e.shMax || 1) * 100), e.slot.indexOf(e.w) + 1, (e.dead && !e.down ? 1 : 0) | (e.down ? 32 : 0) | (e.firing ? 2 : 0) | (e.shield > 0 ? 4 : 0) | (e.s.boost > 0 ? 8 : 0) | (e.prot > 0 ? 16 : 0) | (e.mark || 0), e.down ? e.carryBar || 0 : e.carry]), u: this.turret ? r3(this.turret.h) : undefined, uh: this.turret ? [Math.ceil(this.turret.hp / 1.6), Math.ceil(this.turret.back)] : undefined, mp: this.tick % 40 < SNAP_EVERY ? this.world.map(this.div) : undefined, nb: this.tick % 40 < SNAP_EVERY ? GATES.map(g => this.world.at(this.div, this.x + g.dx, this.y + g.dy)?.ents.length || 0) : undefined, ev }).slice(0, -1);
    for (const e of this.ents) { if (!e.conn) continue; const D = this.D(e, e.w), a = e.arms[e.w]; e.conn.raw(base + ',"me":' + JSON.stringify({ n: e.ack, x: r3(e.s.x), y: r3(e.s.y), vx: r3(e.s.vx), vy: r3(e.s.vy), h: r3(e.s.h), b: r3(e.s.boost), hp: Math.ceil(e.hp), max: e.max, sh: Math.round(e.sh), shm: e.shMax, w: e.slot.indexOf(e.w) + 1, mag: D.mag ? e.mag[e.w] : -1, full: this.full(e, e.w), am: free(e.w) || e.inf ? -1 : Math.max(0, a.a - e.mag[e.w]), ch: Math.round(e.charge * 100) / 100, rl: e.rl > 0 ? r3(1 - e.rl / D.rl) : 0, sp: e.special, sc: r1(e.spcd), sd: r1(e.shield), dead: e.dead > 0 ? r1(e.dead) : 0, ks: [e.scrap, e.kills, e.carry, Math.round(e.rating)], lv: e.crew ? 1 : Math.floor(levelOf(e)), bt: r1(e.bt), ...this.own(e) }) + '}'); }
  }
}
export { HIST, ROOM_MAX, TICK };
