// Salvage Run: up to four players clear one room after another and pick upgrades on the way.
// A Run is one team and its journey. A RunRoom is the room they are in. Normal arenas know nothing about any of this.
import { TICK, DT, W, H, GATE, MECHS, WEAPONS, divOf, divLevel, salvageOf, cashOf, SP_CARRY } from '../public/shared/defs.js';
import { makeArena, GATES, cast, pushOut, newState, bounce, wrap, UP, DOWN, LEFT, RIGHT, FIRE, AIM } from '../public/shared/sim.js';
import { CREW, ROOMS, RUN_SLOTS, REVIVE, HELP, KEEP, REST, WILD, FRONT, BOMB_R, DOORS, EXTRA, newUp, kit, speedOf, pace, warm, deal, apply, tough, mean, budget } from '../public/shared/run.js';
import { bring } from '../public/shared/profile.js';
import { Room, makeEnt } from './room.js';
import { route } from './bots.js';

const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000, rand = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let wid = 1e6; // enemies count from here, so their numbers never meet those of players

function makeWild(kind, sector, room, crew) {
  const T = WILD[kind], hp = Math.round(T.hp * tough(sector, room) * (kind === 'crusher' ? [1, 1, 2.1, 3.6, 5.2][crew] / 1.4 : 1)), id = wid++;
  return { id, side: 'wild', kind, T, name: T.name, tag: '', mech: kind, div: 0, rating: 0, paint: 'steel', M: { r: T.r }, st: { speed: T.speed * rand(.92, 1.08), turn: T.turn, r: T.r, id }, s: newState(), hp, max: hp, sh: 0, shMax: 0, hit: T.dmg * mean(sector, room), slot: ['none'], w: 'none', arms: {}, mag: {}, inq: [], hist: [], by: new Map(), took: 0, dead: 0, prot: 0, shield: 0, bt: 0, hurtT: 0, carry: 0, spcd: 0, charge: 0, btn: 0, aim: 0, brain: { t: Math.floor(rand(0, 12)), cd: rand(.3, 1.2), side: Math.random() < .5 ? 1 : -1 } };
}

export class Run {
  constructor(world) { this.world = world; this.sector = 1; this.n = 0; this.crew = []; this.div = 0; this.dealt = 0; this.over = 0; this.next('fight', -1); }
  // the parts of a World that a room asks for
  at() { return null; } map() { return undefined; } move() {} home() {}
  get open() { return !this.over && this.crew.length < CREW; }
  enter(o) {
    const e = makeEnt({ ...o, div: divOf(o.rating), pilot: null, inf: true, low: false, slot: RUN_SLOTS, arms: { saw: { p: 1, m: 1, a: 0 }, gun: { p: 1, m: 1, a: 0 } }, armor: 5, shield: 4, special: 2 });
    Object.assign(e, { crew: this, side: 'crew', up: newUp(), offers: [], down: false, help: 0, heat: 0, nb: 0, fixed: 0 }); e.st.id = -1; this.crew.push(e); this.fit(e);
    const late = Math.max(0, this.dealt - 1); this.room.add(e); if (late) this.offer(e, late); return e; // someone who joins later catches up
  }
  fit(e) { e.W = kit(e.up); for (const id of Object.keys(e.up.w)) { e.arms[id] ||= { p: 1, m: 1, a: 0 }; if (e.mag[id] === undefined || e.mag[id] > e.W[id].mag) e.mag[id] = e.W[id].mag; } e.st.speed = MECHS[e.mech].speed * speedOf(e.up); }
  offer(e, n = 1) { for (let i = 0; i < n; i++) e.offers.push(null); this.show(e); }
  show(e) { if (!e.offers.length) return e.conn?.send({ t: 'pick', list: null }); e.offers[0] ||= deal(e.up); e.conn?.send({ t: 'pick', list: e.offers[0], more: e.offers.length - 1 }); }
  choose(e, i) {
    const o = e.offers[0]?.[i]; if (!o) return; e.offers.shift(); apply(e.up, o); e.rl = 0;
    if (o.k === 'extra' && o.id === 'armor') { e.max += 25; if (!e.down) e.hp = Math.min(e.max, e.hp + 25); } if (o.k === 'extra' && o.id === 'shield') { e.shMax += 15; e.sh = Math.min(e.shMax, e.sh + 15); } this.fit(e); if (o.k !== 'extra') e.mag[o.id] = e.W[o.id].mag;
    e.room.ev.push(['U', e.id, e.up]); this.show(e);
  }
  // On to the next room. side: the gate everyone comes through
  next(kind, side) {
    if (kind === 'on') { this.sector++; this.n = 0; kind = 'fight'; } this.n++; this.kind = kind; const from = this.room, to = this.room = new RunRoom(this, kind);
    for (const e of [...this.crew]) { from?.remove(e, true); e.fling = e.tow = null; if (e.down) to.stand(e, .35); to.add(e, side); } to.line(side); return to;
  }
  leave(e) { const i = this.crew.indexOf(e); if (i >= 0) this.crew.splice(i, 1); e.room?.remove(e); }
  // What someone takes home: everything between fights, part of it if they leave in the middle of one.
  bank(e, pilot) { const k = this.over || this.room.phase !== 'fight' ? 1 : KEEP, n = Math.floor(e.carry * k), s = Math.floor(e.scrap * k); e.carry = e.scrap = 0; return bring(pilot, n, s); }
  step() { this.room.step(); }
}

// Is a mech at x, y moving into the outer wall of the arena?
const edge = (x, y, r, vx, vy, min = 0) => (x < r && vx < -min) || (x > W - r && vx > min) || (y < r && vy < -min) || (y > H - r && vy > min);

export class RunRoom extends Room {
  constructor(run, kind) {
    super(run, 0, 1, 1, makeArena(0, 1, 1, 1 + Math.floor(Math.random() * 1e6), kind === 'boss')); this.run = run; this.type = kind; this.phase = 'fight'; this.wait = 1.8; this.waves = null; this.queue = []; this.exits = [0, 0, 0, 0]; this.go = 0; this.from = -1; this.warns = []; this.said = ''; this.paid = 0;
  }
  D(e, id) { return e.W?.[id] || WEAPONS[id]; }
  full(e, id) { return this.D(e, id).mag; }
  mates(a, b) { return !!a && !!b && !!a.side && a.side === b.side; }
  info(e) { return { ...Room.info(e), side: e.side, up: e.up }; }
  extra() { return { salt: this.A.salt, bare: this.A.bare, slots: RUN_SLOTS, run: this.state() }; }
  get foes() { return this.ents.filter(e => e.side === 'wild' && !e.dead); }
  get crew() { return this.ents.filter(e => e.side === 'crew'); }
  get up() { return this.crew.filter(e => !e.down); }
  line(side) { const g = GATES[side], L = this.crew; if (g) L.forEach((e, i) => { const o = (i - (L.length - 1) / 2) * 62; e.s.x += g.dy * o; e.s.y += g.dx * o; }); this.from = side; if (this.type === 'repair') { for (const e of L) { e.hp = Math.min(e.max, e.hp + e.max * .6); e.sh = e.shMax; this.ev.push(['fix', e.id]); } this.clear(); } }
  add(e, side) { super.add(e, side); if (e.conn && e.offers?.length) this.run.show(e); if (e.side === 'crew') this.tellAll(true); }
  state() { const b = this.foes.find(e => e.kind === 'crusher'); return { sector: this.run.sector, n: this.run.n, kind: this.type, st: this.run.over ? 'over' : this.phase, left: this.foes.length + this.queue.length + (this.waves || []).reduce((s, w) => s + w.length, 0), ex: this.exits, wait: this.up.filter(e => e.offers.length).map(e => e.name), go: Math.ceil(this.go), boss: b ? b.id : 0 }; }
  tellAll(now) { if (!now && this.tick % 6) return; const s = JSON.stringify(this.state()); if (s === this.said && !now) return; this.said = s; for (const e of this.crew) e.conn?.raw('{"t":"run","s":' + s + '}'); }

  /* ---------- waves ---------- */
  plan() {
    const { sector, n } = this.run, crew = Math.max(1, this.crew.length); if (this.type === 'boss') return [['crusher']];
    let left = budget(n, crew, this.type === 'hard'); const L = [], can = Object.keys(WILD).filter(k => WILD[k].from <= n + (sector - 1) * 3 && WILD[k].cost), cap = { guard: Math.floor(n / 2) + crew + sector - 2, bomber: 3 + n };
    while (left >= 1) { const k = Math.random() < .5 ? 'crawler' : any(can); if (WILD[k].cost > left || L.filter(q => q === k).length >= (cap[k] ?? 99)) { L.push('crawler'); left--; } else { L.push(k); left -= WILD[k].cost; } }
    const waves = n + (this.type === 'hard' ? 1 : 0) > 3 ? 3 : 2, out = Array.from({ length: waves }, () => []); L.sort(() => Math.random() - .5).forEach((k, i) => out[i % waves].push(k)); return out;
  }
  gate() { const g = [0, 1, 2, 3].filter(i => !this.up.some(e => far(e.s, GATES[i]) < 190)); return g.length ? any(g) : Math.floor(rand(0, 4)); }
  wave(list) { const a = this.gate(), b = this.gate(); list.forEach((k, i) => this.queue.push({ k, g: i % 2 ? a : b, t: .9 + i * .22 })); for (const i of new Set([a, b])) this.ev.push(['horn', i]); }
  spawn(k, i) { const e = makeWild(k, this.run.sector, this.run.n, Math.max(1, this.crew.length)); this.add(e, i); const g = GATES[i], o = rand(-46, 46); e.s.x += g.dy * o; e.s.y += g.dx * o; e.prot = .5; pushOut(this.A, e.s, e.st.r); return e; }
  flow() {
    if (this.run.over) { this.run.over -= DT; if (this.run.over <= 0) for (const e of [...this.crew]) e.conn ? e.conn.leave() : this.run.leave(e); return; }
    if (this.phase !== 'fight') return; if (this.wait > 0) { this.wait -= DT; if (this.wait > 0) return; this.waves = this.plan(); this.size = 0; }
    for (const q of [...this.queue]) if ((q.t -= DT) <= 0) { this.queue.splice(this.queue.indexOf(q), 1); this.spawn(q.k, q.g); }
    if (this.queue.length) return; const n = this.foes.length; if (this.waves.length) { if (n <= this.size * .3) { const w = this.waves.shift(); this.size = w.length; this.wave(w); } } else if (!n) this.clear();
  }
  clear() {
    const { run } = this, P = DOORS[this.type]; this.phase = 'clear'; this.warns = []; this.shots = this.shots.filter(b => b.o.side === 'crew'); for (const e of this.crew) { if (e.down) this.stand(e, .35); if (this.type !== 'repair') { e.special = Math.min(SP_CARRY, e.special + 1); e.hp = Math.min(e.max, e.hp + e.max * REST); } }
    if (P.pay) { this.paid = 1; for (const e of this.crew) { const d = divOf(e.rating), k = P.pay * (1 + .35 * (run.sector - 1)), c = Math.round((30 + divLevel(d) * 7 + cashOf(d)) * k), s = Math.round(salvageOf(d) * k); e.carry += c; e.scrap += s; e.conn?.send({ t: 'gain', m: (this.type === 'boss' ? 'Boss destroyed' : 'Room cleared') + ': +' + c + ' credits and ' + s + ' salvage', c, s, room: 1 }); run.offer(e, P.picks); } run.dealt += P.picks; }
    // Two gates lead on, never the one you came through. The way home is open after a boss.
    const free = [0, 1, 2, 3].filter(i => i !== this.from).sort(() => Math.random() - .5); this.exits = [0, 0, 0, 0]; if (this.type === 'boss') { this.exits[free[0]] = 'on'; this.exits[free[1]] = 'home'; } else if (run.n >= ROOMS) this.exits[free[0]] = 'boss'; else { const worn = this.type !== 'repair' && this.crew.some(e => e.hp < e.max * .7), k = ['fight', worn ? 'repair' : 'hard'], three = worn && Math.random() < .5; k.forEach((q, i) => { this.exits[free[i]] = q; }); if (three) this.exits[free[2]] = 'hard'; } this.tellAll(true);
  }
  doors() {
    if (this.phase !== 'clear' || this.run.over) return; const up = this.up, on = [0, 0, 0, 0]; for (const e of up) for (let i = 0; i < 4; i++) if (this.exits[i] && Math.abs(e.s.x - GATES[i].x) < GATE + 26 && Math.abs(e.s.y - GATES[i].y) < GATE + 26) { if (this.exits[i] === 'home') { if (e.conn) e.conn.leave(); else this.run.leave(e); return; } on[i]++; }
    const n = Math.max(...on), i = on.indexOf(n); if (!n) { this.go = 0; return; } const busy = this.crew.filter(e => e.offers.length); if (busy.length && this.crew.length === 1) return; // on your own you have all the time you need
    if (!this.go) this.go = busy.length ? 15 : 6; this.go -= DT; if (n === up.length && !busy.length || this.go <= 0) { for (const e of busy) while (e.offers.length) this.run.choose(e, Math.floor(rand(0, e.offers[0].length))); this.run.next(this.exits[i], (i + 2) % 4); }
  }

  /* ---------- one tick ---------- */
  step() {
    super.step(); if (this.run.room !== this) return; const A = this.A;
    for (const e of [...this.ents]) {
      for (const k of ['stun', 'held', 'weak']) if (e[k] > 0) e[k] -= DT; const F = e.fling; if (!F || e.dead) continue; F.t -= DT; const dx = F.x * DT, dy = F.y * DT, c = edge(e.s.x + dx, e.s.y + dy, e.st.r, F.x, F.y, 60) || cast(A, e.s.x, e.s.y, e.s.x + dx, e.s.y + dy, e.st.r * .7);
      const hit = F.crash && this.ents.find(q => q !== e && q.side === e.side && !q.dead && q.kind !== 'crusher' && !F.hits.has(q) && far(q.s, e.s) < q.st.r + e.st.r + 4); if (c) { e.fling = null; if (F.slam) { this.ev.push(['slam', r1(e.s.x), r1(e.s.y)]); e.stun = .5; this.hurt(e, F.slam, F.by, 'slam'); } } else { e.s.x += dx; e.s.y += dy; pushOut(A, e.s, e.st.r); if (F.t <= 0) e.fling = null; }
      if (hit) { F.hits.add(hit); this.ev.push(['slam', r1(hit.s.x), r1(hit.s.y)]); hit.stun = e.stun = 1; this.hurt(hit, 24, F.by, 'slam'); this.hurt(e, 24, F.by, 'slam'); }
    }
    for (const w of [...this.warns]) if ((w.t -= DT) <= 0) { this.warns.splice(this.warns.indexOf(w), 1); this.strike(w.x, w.y, w.r, w.dmg, w.o, w.w); }
    for (const e of this.crew) if (e.down) { const near = this.up.some(q => far(q.s, e.s) < HELP); e.help = Math.max(0, Math.min(1, e.help + (near ? DT : -DT * .5) / REVIVE)); e.carryBar = Math.round(e.help * 100); if (e.help >= 1) this.stand(e, .4); }
    this.flow(); if (this.run.room === this) this.tellAll();
  }
  gone(e) { e.inq.length = 0; if (e.side === 'crew') { e.s.vx = e.s.vy = 0; return; } e.dead -= DT; if (e.dead <= 0) this.remove(e, true); }
  stand(e, part) { e.down = false; e.dead = 0; e.help = 0; e.hp = Math.max(1, Math.round(e.max * part)); e.sh = 0; e.prot = 2; e.btn = 0; e.room?.ev.push(['fix', e.id]); }
  arms(e) {
    if (e.side !== 'crew') return; const D = this.D(e, e.w), G = e.W.gun, S = e.W.saw, on = e.w === 'gun' && !!(e.btn & FIRE) && e.rl <= 0; e.heat = warm(e.heat, on, DT); super.arms(e); if (e.w === 'gun' && e.firing && e.cd === D.cd) e.cd = pace(G, e.heat);
    if (S.auto && !(e.firing && e.w === 'saw') && e.shield <= 0 && (e.spin = (e.spin || 0) - DT) <= 0) { e.spin = .2; const h = e.s.h; for (const q of this.front(e, 88 - 14, Math.PI)) this.hurt(q, S.dmg * (S.kind === 'blade' ? .35 : 1) * 1.1, e, 'saw'); e.s.h = h; }
  }
  /* ---------- what the upgrades do ---------- */
  fire(e, id, D, dmg) {
    if (D.kind === 'blade') { if (this.shots.some(b => b.blade && b.o === e)) { e.cd = .05; return; } const { x, y, h } = e.s, n = this.nid++; this.ev.push(['f', n, e.id, 'saw', r1(x), r1(y), r3(h)]); this.shots.push({ id: n, o: e, w: 'saw', blade: true, x, y, vx: Math.cos(h) * D.speed, vy: Math.sin(h) * D.speed, left: D.range, r: D.r, dmg, cuts: new Map() }); return; }
    const n = this.shots.length; super.fire(e, id, D, dmg); const boom = id === 'gun' && D.boom && ++e.nb % D.boom === 0;
    for (const b of this.shots.slice(n)) { if (D.hop) { b.hop = D.hop; b.seek2 = D.seek; } if (D.drag) { b.drag = D.drag; b.hits = new Set(); b.T = D; } if (boom) { b.splash = 62; b.dmg = dmg * 4.5; b.chain = D.chain; b.w = 'boom'; } if (D.push) b.push = D.push / (D.n * .55); }
  }
  // A blade flies out, turns round and comes back to its owner. It passes through mechs and stops at walls.
  blade(b) {
    const o = b.o, S = Math.hypot(b.vx, b.vy); if (o.dead || o.room !== this) { this.ev.push(['h', b.id, r1(b.x), r1(b.y), 0]); return false; }
    if (b.back) { const dx = o.s.x - b.x, dy = o.s.y - b.y, d = Math.hypot(dx, dy) || 1; b.back += DT; if (d < 34 || b.back > 3) { this.ev.push(['h', b.id, r1(b.x), r1(b.y), 0]); return false; } b.vx = dx / d * S; b.vy = dy / d * S; }
    const nx = b.x + b.vx * DT, ny = b.y + b.vy * DT; if (!b.back) { b.left -= S * DT; const c = cast(this.A, b.x, b.y, nx, ny, 6); if (c || b.left <= 0) { if (c?.o) this.chip(c.o, b.dmg, o); b.back = DT; return true; } } b.x = nx; b.y = ny;
    for (const q of this.things()) if (q !== o && !q.dead && !this.mates(o, q) && Math.hypot(q.s.x - b.x, q.s.y - b.y) < q.st.r + b.r && this.tick - (b.cuts.get(q) ?? -99) > 9) { b.cuts.set(q, this.tick); this.hurt(q, b.dmg, o, 'saw'); } return true;
  }
  hop(b, c, x, y) { // a bullet bounces off a wall, and with the last upgrade it turns towards an enemy
    if (c.o?.k === 'barrels') { this.chip(c.o, b.dmg, b.o); this.ev.push(['h', b.id, r1(x), r1(y), 0]); return false; }
    b.hop--; b.x -= b.vx * DT * .1; b.y -= b.vy * DT * .1; b.x = x - Math.sign(b.vx) * 2; b.y = y - Math.sign(b.vy) * 2; bounce(b, c.o); b.left = Math.max(b.left, 300); const S = Math.hypot(b.vx, b.vy);
    if (b.seek2) { b.dmg *= 1.25; const q = this.foes.map(q => [far(q.s, b), q]).filter(([d, q]) => d < 460 && !cast(this.A, b.x, b.y, q.s.x, q.s.y)).sort((p, q) => p[0] - q[0])[0]?.[1]; if (q) { const a = Math.atan2(q.s.y - b.y, q.s.x - b.x); b.vx = Math.cos(a) * S; b.vy = Math.sin(a) * S; } }
    this.ev.push(['turn', b.id, r1(b.x), r1(b.y), r3(Math.atan2(b.vy, b.vx))]); return true;
  }
  spear(b, q, x, y) { // a harpoon can go through one enemy and into the next
    const D = b.T, o = b.o; b.hits.add(q); b.drag--; this.hurt(q, b.dmg, o, 'harpoon'); if (q.M && !q.dead && !o.dead && o.room === this) { if (D.weak) { q.weak = D.weak; this.ev.push(['weak', q.id]); }
      if (D.leap) { if (!o.tow) { o.tow = { o: q, t: 1.1, leap: true }; o.prot = 0; this.ev.push(['tow', q.id, o.id, 1]); } b.drag = 0; } else if (q.kind !== 'crusher') { q.tow = { o, t: D.pull }; q.fling = null; this.ev.push(['tow', o.id, q.id, 1]); } }
    if (b.drag > 0 && q.M) { b.x = x; b.y = y; return true; } this.ev.push(['h', b.id, r1(x), r1(y), q.id]); return false;
  }
  haul(e) { const T = e.tow; super.haul(e); if (T.leap && !e.tow && !e.dead) { const D = e.W.harpoon, S = e.W.saw; this.ev.push(['land', e.id]); for (const q of this.foes) if (far(q.s, e.s) < 105 + q.st.r) { this.hurt(q, D.dmg * 2 + S.dmg * 2, e, 'saw'); if (!q.dead && q.kind !== 'crusher') q.stun = .7; } } }
  puddle(b) { const D = this.D(b.o, 'tar'); super.puddle(b); const p = this.pools[this.pools.length - 1]; if (!p) return; Object.assign(p, { sting: D.sting, set: D.set ? 1.3 : 0, cd: 0 }); if (D.lit) { p.lit = b.o; p.burn = 30 * (1 + .12 * (b.o.up.x.power || 0)); this.ev.push(['lit', p.id]); } }
  gear() {
    const on = this.pools.filter(p => p.lit); super.gear();
    for (const p of [...this.pools]) {
      if (p.sting && !p.lit && (p.st = (p.st || 0) - DT) <= 0) { p.st = .4; for (const q of this.foes) if (far(q.s, p) < p.r + 6) this.hurt(q, p.sting * .4, p.o, 'tar'); }
      if (p.set > 0 && (p.set -= DT) <= 0) { p.set = 0; p.hard = true; p.t = Math.min(p.t, 7); this.ev.push(['hard', p.id]); } if (p.hard) for (const q of this.foes) if (!p.got?.has(q) && far(q.s, p) < p.r) { (p.got ||= new Set()).add(q); q.held = q.kind === 'crusher' ? 1.2 : 4; q.weak = Math.max(q.weak || 0, q.held); q.fling = null; this.ev.push(['stuck', q.id, r1(q.held)]); }
    }
  }
  /* ---------- damage ---------- */
  hurt(q, dmg, by, w) {
    if (q.box || q.coil) return super.hurt(q, dmg, by, w); if (q.dead || this.mates(q, by) || this.run.over || q.side === 'crew' && this.phase === 'clear') return; const at = this.at || by?.s;
    if (q.side === 'wild') {
      if (q.kind === 'guard' && at && w !== 'tar' && w !== 'slam' && !(q.brain.burst > 0) && !(q.stun > 0) && !(q.held > 0) && Math.abs(wrap(Math.atan2(at.y - q.s.y, at.x - q.s.x) - q.s.h)) < FRONT) { this.ev.push(['block', q.id]); if (by) by.bt = 1; return; }
      if (q.weak > 0) dmg *= 1.3; if (q.kind === 'crusher' && q.stun > 0) dmg *= 1.5; const b = this.at; if (b?.push && w !== 'slam') this.shove(q, b);
      const D = by?.W?.saw; if (w === 'saw' && D?.heal && q.prot <= 0) { const n = Math.min(dmg, q.hp) * D.heal; for (const e of this.up) if (e === by || D.team && far(e.s, by.s) < 230) { e.hp = Math.min(e.max, e.hp + n); e.fixed += n; } }
    } super.hurt(q, dmg, by, w);
  }
  shove(q, b) { if (q.kind === 'crusher') return; const k = (q.kind === 'guard' ? .55 : 1) * b.push, a = Math.atan2(b.vy, b.vx), D = b.o.W.shotgun, F = q.fling?.k === this.tick ? q.fling : q.fling = { k: this.tick, x: 0, y: 0, t: .3, by: b.o, slam: D.slam, crash: D.crash, hits: new Set() }; F.x += Math.cos(a) * k; F.y += Math.sin(a) * k; const s = Math.hypot(F.x, F.y), m = D.push * 1.15; if (s > m) { F.x *= m / s; F.y *= m / s; } q.tow = null; if (q.kind === 'guard') q.stun = Math.max(q.stun || 0, .35); }
  kill(q, by, w) {
    q.hp = 0; q.bt = 0; q.charge = 0; q.firing = false; if (q.tow) { this.ev.push(['tow', q.tow.o.id, q.id, 0]); q.tow = null; }
    if (q.side === 'crew') { q.dead = 1; q.down = true; q.help = 0; q.rl = 0; this.ev.push(['down', q.id]); if (!this.up.length) this.end(); return; }
    q.dead = .5; this.ev.push(['k', q.id, by?.side === 'crew' ? by.id : 0, w || '']); if (by?.side === 'crew') { by.kills++; if (w === 'saw' && by.W.saw.team) for (const e of this.up) if (e === by || far(e.s, by.s) < 230) e.hp = Math.min(e.max, e.hp + 12); }
    if (q.kind === 'bomber') this.burst(q); else if (w === 'boom' && by?.W?.gun.chain) this.blast(q.s.x, q.s.y, 78, by.W.gun.dmg * 4.5, by, 'boom');
    if (q.kind === 'crusher') { this.queue = []; this.waves = []; this.warns = []; for (const e of this.foes) this.kill(e, by, ''); return; } if (Math.random() < .055) this.drop(q.s, 'repair', 22, 25);
  }
  burst(q) { this.ev.push(['x', r1(q.s.x), r1(q.s.y), BOMB_R, 'bomb']); const was = this.at; this.at = { x: q.s.x, y: q.s.y }; for (const e of [...this.ents]) if (e !== q && !e.dead) { const d = far(e.s, q.s) - e.st.r; if (d < BOMB_R) this.hurt(e, (e.side === 'wild' ? 65 * tough(this.run.sector, this.run.n) : q.hit) * (1 - .5 * Math.max(0, d) / BOMB_R), null, 'bomb'); } this.pop(q.s.x, q.s.y, BOMB_R, 40, null); this.at = was; } // hurts both sides
  strike(x, y, r, dmg, o, w) { this.ev.push(['x', r1(x), r1(y), r, w]); for (const e of this.up) { const d = far(e.s, { x, y }) - e.st.r; if (d < r) this.hurt(e, dmg * (1 - .35 * Math.max(0, d) / r), null, w); } this.pop(x, y, r, 40, null); }
  end() { this.run.over = 5; for (const e of this.crew) { e.carry = Math.floor(e.carry * KEEP); e.scrap = Math.floor(e.scrap * KEEP); } this.shots = []; this.warns = []; this.tellAll(true); }
  unsafe(x, y, r, t, o, dmg, w) { this.ev.push(['warn', r1(x), r1(y), r, t]); this.warns.push({ x, y, r, t, o, dmg, w }); }

  /* ---------- how enemies think ---------- */
  drive(e) {
    const B = e.brain, s = e.s; e.btn = 0; if (e.stun > 0 || e.held > 0) { B.cd = Math.max(B.cd, .3); return true; } if (this.run.over) return true; B.cd -= DT;
    if (--B.t <= 0) { B.t = 10 + Math.floor(rand(0, 6)); let t = null, bd = 1e9; for (const q of this.up) { const d = far(q.s, s) * (q === B.foe ? .75 : 1); if (d < bd) { bd = d; t = q; } } B.foe = t; B.see = t && !cast(this.A, s.x, s.y, t.s.x, t.s.y, 8); B.go = t ? B.see ? null : route(this.A, s.x, s.y, t.s.x, t.s.y) : null; if (Math.random() < .12) B.side = -B.side; }
    const f = B.foe; if (!f || f.dead) return true; const dx = f.s.x - s.x, dy = f.s.y - s.y, d = Math.hypot(dx, dy) || 1, gap = d - e.st.r - f.st.r; let mx = dx / d, my = dy / d, face = Math.atan2(dy, dx); if (B.go) { const n = Math.hypot(B.go[0] - s.x, B.go[1] - s.y) || 1; mx = (B.go[0] - s.x) / n; my = (B.go[1] - s.y) / n; }
    if (e.kind === 'crawler') { if (B.see && gap > 40 && gap < 260) { const k = .55 * B.side; [mx, my] = [mx - my * k, my + mx * k]; } if (gap < 13) { if (gap < 4) mx = my = 0; if (B.cd <= 0) { B.cd = .75; this.ev.push(['bite', e.id]); this.hurt(f, e.hit, e, 'bite'); } } }
    else if (e.kind === 'bomber') { if (B.fuse > 0) { if ((B.fuse -= DT) <= 0) { this.kill(e, null, ''); return true; } } else if (gap < 42) { B.fuse = .85; this.ev.push(['fuse', e.id, .85]); } }
    else if (e.kind === 'guard') {
      if (B.see) { const r = d > 300 ? 1 : d < 170 ? -.7 : 0; [mx, my] = [mx * r - my * .5 * B.side, my * r + mx * .5 * B.side]; }
      const off = Math.abs(wrap(face - s.h)); if (B.burst > 0) { if ((B.next -= DT) <= 0) { B.next = .16; B.burst--; const a = s.h + rand(-.05, .05), id = this.nid++, x = s.x + Math.cos(s.h) * 44, y = s.y + Math.sin(s.h) * 44; if (!cast(this.A, s.x, s.y, x, y)) { this.ev.push(['f', id, e.id, 'shell', r1(x), r1(y), r3(a)]); this.shots.push({ id, o: e, w: 'shell', x, y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, left: 470, r: 7, dmg: e.hit }); } } } else if (B.see && d < 430 && off < .22 && B.cd <= 0) { B.cd = rand(2.2, 3); B.burst = 3; B.next = .55; this.ev.push(['ready', e.id]); }
    } else return this.crush(e, B, f, d, face, mx, my);
    this.walk(e, mx, my, face); return true;
  }
  walk(e, mx, my, face) { let k = AIM; if (mx > .38) k |= RIGHT; else if (mx < -.38) k |= LEFT; if (my > .38) k |= DOWN; else if (my < -.38) k |= UP; e.btn = k; e.aim = face; }
  // The boss walks towards someone, then does one of four things. All of them can be seen coming.
  crush(e, B, f, d, face, mx, my) {
    const s = e.s, wild = e.hp < e.max * .5, hit = e.hit; if (!B.act) { B.act = 'walk'; B.w = 1.6; }
    if (B.act === 'walk') { this.walk(e, mx, my, face); B.w -= DT * (wild ? 1.5 : 1); if (B.w > 0) return true; const L = ['charge', 'charge', 'rain', this.foes.length < 8 ? 'call' : 'rain'].filter(q => q !== B.was || q === 'charge'), a = d < 150 && Math.random() < .7 ? 'stomp' : any(L); B.act = B.was = a;
      if (a === 'charge') { B.w = wild ? .75 : 1; B.a = face; B.run = false; this.ev.push(['aim', e.id, r3(face), B.w]); } if (a === 'stomp') { B.w = .85; this.unsafe(s.x, s.y, 165, .85, e, hit * .9, 'stomp'); }
      if (a === 'rain') { B.w = 1.9; const n = (wild ? 9 : 6) + this.crew.length * 2; for (let i = 0; i < n; i++) { const q = this.up[i % this.up.length], near = i < this.up.length * 2, x = near ? q.s.x + q.s.vx * .5 + rand(-40, 40) : rand(70, W - 70), y = near ? q.s.y + q.s.vy * .5 + rand(-40, 40) : rand(70, H - 70); this.unsafe(x, y, 72, r1(1.05 + (i % 3) * .3), e, hit * .75, 'shell'); } this.ev.push(['rain', e.id]); }
      if (a === 'call') { B.w = 1.2; this.wave(Array(4 + this.crew.length + (wild ? 2 : 0)).fill('crawler')); this.ev.push(['rain', e.id]); } return true; }
    if (B.act === 'charge') {
      B.w -= DT; if (!B.run) { e.btn = AIM; e.aim = B.a; if (B.w <= 0) { B.run = true; B.w = 1.7; B.hits = new Set(); } return true; }
      const v = 640 * DT, c = cast(this.A, s.x, s.y, s.x + Math.cos(B.a) * v, s.y + Math.sin(B.a) * v, e.st.r * .8), wall = edge(s.x, s.y, e.st.r + 4, Math.cos(B.a), Math.sin(B.a)); s.h = B.a;
      for (const q of this.up) if (!B.hits.has(q) && far(q.s, s) < e.st.r + q.st.r + 8) { B.hits.add(q); this.hurt(q, hit, e, 'charge'); const a = Math.atan2(q.s.y - s.y, q.s.x - s.x); q.fling = { x: Math.cos(a) * 520, y: Math.sin(a) * 520, t: .28, hits: new Set() }; }
      if (c?.o?.k === 'barrels') { this.chip(c.o, 99, null); return true; } if (c || wall || B.w <= 0) { B.act = 'walk'; B.w = wild ? .7 : 1.3; if (c || wall) { e.stun = 2; this.ev.push(['crash', e.id]); } return true; } s.x += Math.cos(B.a) * v; s.y += Math.sin(B.a) * v; pushOut(this.A, s, e.st.r); return true;
    }
    if ((B.w -= DT) <= 0) { B.act = 'walk'; B.w = wild ? .8 : 1.5; } e.btn = AIM; e.aim = face; return true;
  }
}
