// One server: a block of arenas for every skill division, joined by gates. All of them run all the time.
import { GRID, ROOM_MAX, DIVISIONS, divOf, divStay } from '../public/shared/defs.js';
import { Room, makeEnt } from './room.js';
import { recruit } from './bots.js';
import { Feuds } from './feuds.js';
import { Run } from './run.js';
import { today } from '../public/shared/book.js';

const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], BOTS = Number(process.env.BOTS ?? 10), rand = (a, b) => a + Math.random() * (b - a); // BOTS: per division
export class World {
  constructor(feuds = new Feuds()) { this.feuds = feuds; this.runs = []; this.rooms = DIVISIONS.map((_, d) => Array.from({ length: GRID * GRID }, (_, i) => new Room(this, d, i % GRID, Math.floor(i / GRID)))); this.t = 0; this.rooms.forEach((_, d) => { for (let i = 0; i < BOTS; i++) this.recruit(d); }); }
  at(d, x, y) { return x < 0 || y < 0 || x >= GRID || y >= GRID ? null : this.rooms[d][y * GRID + x]; }
  all(d) { return (d === undefined ? this.rooms.flat() : this.rooms[d]).flatMap(r => r.ents); }
  recruit(d) { const r = this.rooms[d].filter(q => !q.humans && q.ents.length < q.kind.cap).map(q => [q.ents.length - q.kind.want + Math.random(), q]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!r) return; const e = makeEnt(recruit(d, new Set(this.all().map(e => e.name)))); e.carry = e.start; r.add(e); }
  // Players go to the division their rating belongs to: next to other players when there are any, otherwise somewhere calm.
  // They can also choose a lower one, and stay in it whatever happens to their rating.
  enter(o, pick) { const own = divOf(o.rating); o.low = Number.isInteger(pick) && pick >= 0 && pick < own; o.div = o.low ? pick : own; const e = makeEnt(o), r = this.rooms[o.div].filter(q => this.space(q, true)).map(q => [q.ents.length - q.humans * 9 + (q.A.kind === 'rich' ? 3 : 0) + Math.random(), q]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!r) return null; this.space(r); r.add(e); return e; }
  // Salvage Run: with a team that still has room, or a new one.
  salvage(o) { const top = o.pilot?.book?.r || 0; const day = o.day ? today() : ''; let r = this.runs.filter(r => r.open && r.day === day && r.risk <= top).sort((a, b) => b.crew.length - a.crew.length)[0]; if (!r) this.runs.push(r = new Run(this, Math.max(0, Math.min(top, Number.isInteger(o.risk) ? o.risk : 0)), day)); return r.enter(o); }
  space(r, look) { if (r.ents.length < ROOM_MAX) return true; const b = r.ents.find(e => e.bot); if (!b) return false; if (!look) r.remove(b); return true; }
  move(e, i) {
    const from = e.room, x = from.x + D[i][0], y = from.y + D[i][1], div = e.bot || e.low ? from.div : divStay(e.rating, from.div), to = this.at(div, x, y); if (!to) return;
    if (!this.space(to)) { e.s.x -= D[i][0] * 40; e.s.y -= D[i][1] * 40; e.s.vx = e.s.vy = 0; e.conn?.send({ t: 'gain', m: 'Arena ' + to.name + ' is full' }); return; }
    from.remove(e, true); if (e.bot) { e.bot.exit = null; e.bot.stay = rand(...to.kind.stay); e.bot.t = 0; e.bot.spot = null; } e.div = div; to.add(e, (i + 2) % 4); if (div !== from.div) e.conn?.send({ t: 'div', div, up: div > from.div });
  }
  // Bots go where they are missing: mostly to the arenas with many crates.
  route(r) { let best = null, bv = 1e9; for (let i = 0; i < 4; i++) { const q = this.at(r.div, r.x + D[i][0], r.y + D[i][1]); if (!q || q.ents.length - q.humans >= q.kind.cap) continue; const v = q.ents.length - q.kind.want + Math.random() * 1.5; if (v < bv) { bv = v; best = i; } } return best; }
  home(e) { e.room.remove(e); } // a bot leaves with its loot, and a new one takes its place
  step() {
    for (const d of this.rooms) for (const r of d) { try { r.step(); } catch (err) { if (!r.broken) console.error('Error in arena ' + r.name + ':', err); r.broken = true; } } this.runs = this.runs.filter(r => { try { r.step(); } catch (err) { if (!r.broken) console.error('Error in a Salvage Run:', err); r.broken = true; } return r.crew.length; }); if ((this.t = (this.t + 1) % 80)) return;
    this.rooms.forEach((list, d) => { const all = this.all(d), bots = all.filter(e => e.bot).length; if (bots < BOTS - (all.length - bots)) this.recruit(d);
      if (BOTS) for (const r of list) { // a player on their own gets company sooner or later: soon where there are many crates, much later in a quiet arena
        if (!r.humans) { r.calm = 0; continue; } if (r.ents.filter(e => e.bot && !e.dead).length >= (r.A.kind === 'rich' ? 3 : 1)) { r.calm = 0; r.due = rand(...r.kind.due); continue; } if ((r.calm += 2) < r.due) continue;
        const b = all.find(e => e.bot && !e.dead && e.room && !e.room.humans && e.hp > e.max * .6), side = [0, 1, 2, 3].filter(i => this.at(d, r.x + D[i][0], r.y + D[i][1])); if (!b || r.ents.length >= ROOM_MAX) continue; b.room.remove(b); b.bot.exit = null; b.bot.stay = rand(...r.kind.stay); b.bot.t = 0; b.bot.spot = null; r.add(b, side[Math.floor(Math.random() * side.length)]); r.calm = 0; r.due = rand(...r.kind.due);
      }
    });
  }
  map(d) { return this.rooms[d].map(r => r.ents.filter(e => !e.dead).length); } // how many mechs are in each arena of a division
  // The list of who destroyed whom: everything in your own arena, and whatever happens to players anywhere in your division.
  feed(r, k, q, w) { const face = e => ({ id: e.id, name: e.name, tag: e.tag, bot: e.bot ? 1 : 0 }), o = { t: 'feed', a: k && face(k), b: face(q), w }; for (const e of this.all(r.div)) if (e.conn && (e.room === r || q.conn || k?.conn)) e.conn.send(o); }
  count() { return this.rooms.map(list => { let h = 0, n = 0; for (const r of list) { h += r.humans; n += r.ents.length; } return [h, n - h]; }); }
}
