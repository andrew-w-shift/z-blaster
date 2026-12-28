// Team deathmatch: one match is nine arenas in a diamond, with a team starting at each end. Lobbies are where players gather before it.
import { randomInt, pbkdf2 } from 'node:crypto';
import { GRID, DT, TICK, MECHS, DM, slots, free, divOf } from '../public/shared/defs.js';

import { check } from '../public/shared/profile.js';
import { Room, makeEnt } from './room.js';
import { recruit } from './bots.js';

const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], rand = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
const TIME = Number(process.env.DM_TIME) || DM.time; // tests use shorter matches
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MAX_LOBBIES = 6;
// Everyone gets the same levels. Every weapon is there from the start, but only the saw and the machine gun have ammo.
const kit = mech => Object.fromEntries(slots(mech).map(id => [id, { p: DM.level, m: DM.level, a: free(id) ? 1 : 0 }]));

export class Match {
  constructor(list, over) { // list: { name, tag, rating, mech, team, conn } for players, { team } for bots
    this.dm = true; this.seed = randomInt(1, 1e6); this.over = over; this.hold = DM.hold; this.left = TIME; this.done = 0; this.t = 0; this.watch = new Map();
    this.rooms = Array.from({ length: GRID * GRID }, (_, i) => new Room(this, DM.div, i % GRID, Math.floor(i / GRID))); const taken = new Set(list.map(q => q.name));
    this.all = list.map(q => { const b = q.conn ? null : recruit(DM.div, taken), o = b || q; taken.add(o.name); const mech = q.mech || o.mech; return makeEnt({ name: o.name, tag: o.tag, mech, rating: o.rating, paint: 'steel', div: DM.div, arms: kit(mech), armor: DM.level, shield: DM.level, special: 0, team: q.team, conn: q.conn || null, pilot: null, bot: b ? { ...b.bot, skill: DM.skill, stay: rand(2, 6) } : null }); });
    // Bots first, so that players are told about everyone on their side when they arrive.
    for (const e of [...this.all].sort((a, b) => !!a.conn - !!b.conn)) { if (e.conn) e.conn.fighter = e; this.start(e.team).add(e); }
    this.tell();
  }
  start(team) { return this.rooms[team ? GRID * GRID - 1 : 0]; }
  at(d, x, y) { return x < 0 || y < 0 || x >= GRID || y >= GRID ? null : this.rooms[y * GRID + x]; }
  map() { return this.rooms.map(r => r.ents.filter(e => !e.dead).length); }
  alive(team) { return this.all.filter(e => !e.dead && e.room && (team === undefined || e.team === team)); }
  move(e, i) { const to = this.at(0, e.room.x + D[i][0], e.room.y + D[i][1]); if (!to) return; e.room.remove(e); if (e.bot) { e.bot.exit = null; e.bot.stay = rand(...to.kind.stay); e.bot.t = 0; e.bot.spot = null; } to.add(e, (i + 2) % 4); for (const [c, q] of this.watch) if (q === e) to.tell(c, e, -1, true); }
  home() {}
  // Bots go for the weapons in the middle first, and look for the other team after that.
  route(r, e) {
    if (r.ents.some(q => !q.dead && q.team !== e.team)) return null; const foes = this.alive(1 - e.team), armed = Object.entries(e.arms).some(([id, a]) => !free(id) && a.a > 0); let to = null;
    if (!armed || TIME - this.left < 45) to = any([[1, 1], [1, 1], [0, 2], [2, 0]]); else if (foes.length) { const q = foes.map(f => [Math.abs(f.room.x - r.x) + Math.abs(f.room.y - r.y) + Math.random(), f]).sort((a, b) => a[0] - b[0])[0][1]; to = [q.room.x, q.room.y]; }
    if (!to) return null; const ways = [0, 1, 2, 3].filter(i => this.at(0, r.x + D[i][0], r.y + D[i][1])), far = i => Math.abs(r.x + D[i][0] - to[0]) + Math.abs(r.y + D[i][1] - to[1]) + Math.random() * .8; return ways.sort((a, b) => far(a) - far(b))[0];
  }
  conns() { return [...new Set([...this.all.map(e => e.conn), ...this.watch.keys()].filter(Boolean))]; }
  feed(r, k, q, w) { for (const c of this.conns()) c.send({ t: 'feed', a: k && face(k), b: face(q), w }); }
  tell() { const o = { t: 'dm', hold: Math.max(0, this.hold), left: Math.ceil(this.left), n: [0, 1].map(t => this.alive(t).length) }; for (const c of this.conns()) c.send(o); }
  fell(e) { // out of the match: the mech is gone, and its driver watches the others
    e.room?.remove(e); for (const [c, q] of this.watch) if (q === e) this.look(c); if (e.conn && !this.done) this.look(e.conn);
  }
  look(c, d = 1) { // the next mech to watch, your own team first
    const list = this.alive().sort((a, b) => (a.team !== c.team) - (b.team !== c.team) || a.id - b.id); if (!list.length) return; const i = list.indexOf(this.watch.get(c)), q = list[i < 0 ? 0 : (i + d + list.length) % list.length]; if (q === this.watch.get(c)) return; this.watch.set(c, q); q.room.tell(c, q, -1, true);
  }
  quit(c) { const e = c.fighter; c.fighter = null; this.watch.delete(c); if (!e) return; e.conn = null; if (e.room && !e.dead) { e.room.humans--; e.room.kill(e, null, ''); } else if (e.room) e.room.humans--; }
  down() { this.tell(); }
  finish() {
    const n = [0, 1].map(t => this.alive(t).length), hp = [0, 1].map(t => this.alive(t).reduce((s, e) => s + e.hp / e.max, 0)), win = n[0] !== n[1] ? +(n[1] > n[0]) : Math.abs(hp[0] - hp[1]) < .01 ? -1 : +(hp[1] > hp[0]); this.done = 9;
    const list = this.all.map(e => ({ ...face(e), mech: e.mech, k: e.kills, up: !e.dead && !!e.room, id: e.id })).sort((a, b) => b.k - a.k); for (const c of this.conns()) c.send({ t: 'over', win, team: c.team, you: c.fighter?.id || 0, list });
  }
  step() {
    if (this.done) { this.done -= DT; if (this.done <= 0) { for (const c of this.conns()) c.fighter = null; this.over(); return; } }
    this.hold = Math.max(0, this.hold - DT); if (!this.hold && !this.done) this.left -= DT;
    for (const r of this.rooms) { try { r.step(); } catch (err) { if (!r.broken) console.error('Error in deathmatch arena ' + r.name + ':', err); r.broken = true; } }
    if (!this.done && (this.left <= 0 || [0, 1].some(t => !this.all.some(e => e.team === t && !e.dead)))) this.finish(); if (++this.t % TICK === 0) this.tell();
  }
}
const face = e => ({ id: e.id, name: e.name, tag: e.tag, bot: e.bot ? 1 : 0, team: e.team });

const hashes = new Map();
const hash = (code, done) => hashes.has(code) ? done(hashes.get(code)) : pbkdf2(code, DM.salt, DM.rounds, 16, 'sha256', (e, k) => { if (!e) { hashes.set(code, k.toString('hex')); done(hashes.get(code)); } });

class Lobby {
  constructor(all, m) { this.all = all; this.id = randomInt(1, 2 ** 31); this.size = DM.sizes.includes(m.size) ? m.size : 4; this.priv = !!m.priv; this.bots = m.bots !== false; this.list = []; this.match = null; this.newCode(); }
  newCode() { const used = [...this.all.map.values()].map(l => l.code); do { this.code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); } while (used.includes(this.code)); this.hash = ''; const c = this.code; hash(c, h => { if (this.code === c) this.hash = h; }); }
  count(t) { return this.list.filter(c => c.team === t).length; }
  add(c, p, mech) { c.lobby = this; c.team = this.count(0) <= this.count(1) ? 0 : 1; c.mech = Object.hasOwn(MECHS, mech) ? mech : 'scout'; c.who = { name: p.name, tag: p.tag, rating: p.rating }; this.list.push(c); this.tell(); if (this.match && !this.match.done) this.match.look(c); }
  drop(c) { const i = this.list.indexOf(c); if (i < 0) return; this.list.splice(i, 1); c.lobby = null; this.match?.quit(c); if (this.list.length) this.tell(); else { this.match = null; this.all.map.delete(this.id); } }
  tell() { this.list.forEach((c, i) => c.send({ t: 'lobby', id: this.id, size: this.size, priv: this.priv, bots: this.bots, code: this.code, play: !!this.match, you: i, list: this.list.map(q => ({ name: q.who.name, tag: q.who.tag, rank: divOf(q.who.rating), mech: q.mech, team: q.team, in: !!q.fighter })) })); }
  start(c) {
    if (this.match) return; if (!this.bots && (!this.count(0) || !this.count(1))) return c.send({ t: 'note', m: 'Both teams need a player, or turn on bots.' });
    const list = this.list.map(q => ({ ...q.who, mech: q.mech, team: q.team, conn: q })); if (this.bots) for (const t of [0, 1]) for (let i = this.count(t); i < this.size; i++) list.push({ team: t }); this.match = new Match(list, () => { this.match = null; for (const q of this.list) q.fighter = null; this.tell(); }); this.tell();
  }
}
export class Lobbies {
  constructor() { this.map = new Map(); }
  step() { for (const l of this.map.values()) l.match?.step(); }
  open() { return [...this.map.values()].filter(l => !l.priv && l.list.length).map(l => [l.id, l.list[0].who.name, l.list.length, l.size * 2, l.match ? 1 : 0]); } // what other players may see
  codes() { return [...this.map.values()].map(l => l.hash).filter(Boolean); }
  drop(c) { c.lobby?.drop(c); }
  handle(c, m) {
    const l = c.lobby, first = l && l.list[0] === c;
    if (m.a === 'make' || m.a === 'join') {
      if (c.ent) return; const p = check(m.p); if (!p) return c.send({ t: 'note', m: 'This server did not accept your profile.', out: 1 }); let to;
      if (m.a === 'make') { if (this.map.size >= MAX_LOBBIES && !(first && l.list.length === 1)) return c.send({ t: 'note', m: 'This server has too many lobbies. Join one of them instead.', out: 1 }); }
      else { const code = typeof m.code === 'string' ? m.code.toUpperCase() : null; if (code !== null && (c.wrong || 0) >= 10) return c.ws.close(); to = code !== null ? [...this.map.values()].find(q => q.code === code) : this.map.get(m.id); if (to?.priv && code === null) to = null; if (!to && code !== null) c.wrong = (c.wrong || 0) + 1; if (!to) return c.send({ t: 'note', m: code !== null ? 'No lobby has that code.' : 'That lobby has closed.', out: 1 }); if (to === l) return to.tell(); if (to.list.length >= to.size * 2) return c.send({ t: 'note', m: 'That lobby is full.', out: 1 }); }
      this.drop(c); if (!to) { to = new Lobby(this, m); this.map.set(to.id, to); } return to.add(c, p, m.mech);
    }
    if (!l) return; if (m.a === 'leave') { l.drop(c); return c.send({ t: 'left' }); } if (m.a === 'watch') { if (l.match && !l.match.done && l.match.watch.has(c)) l.match.look(c, m.d === -1 ? -1 : 1); return; }
    if (l.match) return; if (m.a === 'mech' && Object.hasOwn(MECHS, m.mech)) c.mech = m.mech; else if (m.a === 'team' && l.count(1 - c.team) < l.size) c.team = 1 - c.team;
    else if (!first) return; else if (m.a === 'start') return l.start(c); else if (m.a === 'priv') { l.priv = !!m.v; if (l.priv) l.newCode(); } else if (m.a === 'bots') l.bots = !!m.v; else if (m.a === 'size' && DM.sizes.includes(m.v) && l.list.length <= m.v * 2) { l.size = m.v; for (const t of [0, 1]) for (const q of l.list.filter(q => q.team === t).slice(m.v)) q.team = 1 - t; } else return;
    l.tell();
  }
  chat(c, o) { for (const q of c.lobby.list) q.raw(o); }
}
