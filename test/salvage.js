// Plays whole Salvage Runs without a browser. A simple automatic player walks, aims, fires, picks upgrades and chooses gates.
import assert from 'node:assert';
import { TICK, W, H, WEAPONS } from '../public/shared/defs.js';
import { GATES, cast, wrap, UP, DOWN, LEFT, RIGHT, FIRE, AIM, SPECIAL } from '../public/shared/sim.js';
import { ROUTES, options, apply, newUp, tune, deal } from '../public/shared/run.js';
import { newProfile, check, accept } from '../public/shared/profile.js';
process.env.BOTS = 0; const { World } = await import('../server/world.js'), { route } = await import('../server/bots.js');
const copy = o => JSON.parse(JSON.stringify(o)); let who = 0;
export function player(world, mech = 'scout', want = null) { // want: [weapon, route] to go for
  const pilot = newProfile('test-salvage-000000' + ++who, 'Tester' + who), P = { pilot, log: [], bytes: 0, n: 0, want, ev: {}, out: null };
  P.conn = { send(o) { P.log.push(o); }, raw(s) { P.bytes += s.length; if (s.startsWith('{"t":"s"')) { P.n++; for (const v of JSON.parse(s).ev) P.ev[v[0]] = (P.ev[v[0]] || 0) + 1; } }, leave() { const e = P.e, C = e.crew; P.out = C.bank(e, pilot); C.leave(e); } };
  P.e = world.salvage({ name: pilot.name, tag: '', mech, rating: 0, paint: 'steel', arms: pilot.arms, armor: 1, shield: 1, special: 3, conn: P.conn, pilot }); return P;
}
export function act(P, skill = 1) {
  const e = P.e, R = e.room; if (!R || e.down) return; const s = e.s; let mx = 0, my = 0, aim = P.aim || 0, k = AIM; const go = (x, y) => { const [a, b] = route(R.A, s.x, s.y, x, y), d = Math.hypot(a - s.x, b - s.y) || 1; mx = (a - s.x) / d; my = (b - s.y) / d; };
  if (R.phase === 'clear') {
    if (e.offers.length && e.offers[0]) { const L = e.offers[0], v = o => P.want && o.id === P.want[0] ? o.k === 'weapon' ? 9 : o.r === P.want[1] ? 8 : 1 : o.k === 'route' ? 2 + o.n + e.up.w[o.id].reduce((a, b) => a + b, 0) * .1 : o.k === 'extra' && o.id === 'armor' ? 2.5 : 1; e.crew.choose(e, L.indexOf([...L].sort((a, b) => v(b) - v(a))[0])); }
    const x = R.exits.map((q, i) => [{ repair: 5, fight: 3, hard: e.hp > e.max * .6 ? 4 : 1, boss: 3, on: P.stop ? 0 : 3, home: P.stop ? 9 : 1 }[q] || -1, i]).sort((a, b) => b[0] - a[0])[0][1]; go(GATES[x].x, GATES[x].y);
  } else {
    const foes = R.foes.map(q => [Math.hypot(q.s.x - s.x, q.s.y - s.y), q]).sort((a, b) => a[0] - b[0]), hurt = R.crew.find(q => q.down); let f = foes.find(([, q]) => !cast(R.A, s.x, s.y, q.s.x, q.s.y)) || foes[0];
    if (f) { const [d, q] = f, own = Object.keys(e.up.w), ready = id => own.includes(id) && (!e.W[id].mag || e.mag[id] > 0), fav = P.want?.[0]; let w = 'gun'; if (d < 95 && !(fav === 'gun')) w = 'saw'; if (ready('shotgun') && d < 210) w = 'shotgun'; if (fav && ready(fav) && d < (e.W[fav].range || 70) + (fav === 'saw' ? 40 : 0)) w = fav; if (R.tick % 6 === 0) R.pick(e, w);
      const D = R.D(e, e.w), lead = D.speed ? d / D.speed : 0; aim = Math.atan2(q.s.y + q.s.vy * lead - s.y, q.s.x + q.s.vx * lead - s.x) + (Math.random() - .5) * .5 * (1 - skill); const keep = e.w === 'saw' && D.kind !== 'blade' ? 52 : q.kind === 'crusher' ? 260 : 190; if (Math.abs(wrap(aim - s.h)) < .3) k |= FIRE; if (D.kind === 'lob' && e.charge > Math.min(.95, (d - D.near) / (D.range - D.near))) k &= ~FIRE;
      let ax = 0, ay = 0; for (const [g, o] of foes) if (g < 150) { ax -= (o.s.x - s.x) / g * (150 - g) / 60; ay -= (o.s.y - s.y) / g * (150 - g) / 60; } const t = Math.sin(R.tick / 70 + who) > 0 ? .8 : -.8, ux = (q.s.x - s.x) / d, uy = (q.s.y - s.y) / d; const near = q.kind === 'guard' ? 95 : keep; if (d > near + 40) go(q.s.x, q.s.y); else { mx = ax - uy * t; my = ay + ux * t; } if (e.w === 'saw' && D.kind !== 'blade') { mx = ux * (d > 50); my = uy * (d > 50); }
      for (const w of R.warns) { const g = Math.hypot(w.x - s.x, w.y - s.y) || 1; if (g < w.r + 40) { mx = (s.x - w.x) / g; my = (s.y - w.y) / g; } } const B = q.brain; if (B.act === 'charge') { const side = Math.sign(Math.cos(B.a) * (s.y - q.s.y) - Math.sin(B.a) * (s.x - q.s.x)) || 1; mx = -Math.sin(B.a) * side; my = Math.cos(B.a) * side; } if (q.brain.fuse > 0 && d < 170) { mx = -ux; my = -uy; }
      if (s.x < 60 && mx < 0 || s.x > W - 60 && mx > 0) { mx = 0; my ||= 1; } if (s.y < 60 && my < 0 || s.y > H - 60 && my > 0) { my = 0; mx ||= 1; } if (d < 120 && e.hp < e.max * .5) k |= SPECIAL; }
    for (const b of R.shots) if (b.o.side === 'wild') { const bx = s.x - b.x, by = s.y - b.y, g = Math.hypot(bx, by), v = Math.hypot(b.vx, b.vy), c = (bx * b.vy - by * b.vx) / v; if (g < 170 && bx * b.vx + by * b.vy > 0 && Math.abs(c) < 40) { mx = b.vy / v * (Math.sign(c) || 1); my = -b.vx / v * (Math.sign(c) || 1); break; } }
    if (hurt && (!f || f[0] > 160)) go(hurt.s.x, hurt.s.y);
  }
  const n = Math.hypot(mx, my) || 1; mx /= n; my /= n; if (mx > .38) k |= RIGHT; else if (mx < -.38) k |= LEFT; if (my > .38) k |= DOWN; else if (my < -.38) k |= UP; P.aim = aim; R.input(e, [P.k = (P.k || 0) + 1, k, 0, 2, aim]);
}
// Plays until the run ends or this many rooms are done.
export function play(crew, { rooms = 6, secs = 900, skill = 1, want = null, stop = true } = {}) {
  const w = new World(), L = crew.map((m, i) => player(w, m, Array.isArray(want?.[0]) ? want[i] : want)), run = w.runs[0]; for (const p of L) p.stop = stop; let t = 0, most = 0, hp = []; const seen = new Set(); let last = null;
  for (; t < secs * TICK && L.some(p => p.e.room); t++) { if (run.room !== last) { last = run.room; hp.push([run.n, run.kind, Math.round(t / TICK), L.map(p => Math.round(p.e.hp / p.e.max * 100)).join('/')]); if (hp.length > rooms) break; } for (const p of L) act(p, skill); w.step(); most = Math.max(most, run.room.ents.length); for (const e of run.room.ents) { seen.add(e.kind); assert(Number.isFinite(e.s.x + e.s.y + e.hp), 'broken numbers for ' + (e.kind || e.name)); assert(e.s.x >= 0 && e.s.x <= W && e.s.y >= 0 && e.s.y <= H, 'out of the arena: ' + e.name); } }
  return { L, run, w, secs: t / TICK, most, hp, seen, won: run.sector > 1 || hp.some(q => q[1] === 'boss') && L.some(p => p.log.some(o => o.m?.startsWith('Boss destroyed'))) };
}

if (process.argv[1]?.endsWith('salvage.js')) {
  // upgrades: every route can be finished, only one per weapon, and there are always three different ones to choose from
  for (const id of Object.keys(ROUTES)) for (let r = 0; r < ROUTES[id].length; r++) { const up = newUp(); up.w[id] ||= ROUTES[id].map(() => 0); for (let n = 1; n < 4; n++) { const o = options(up).find(o => o.k === 'route' && o.id === id && o.r === r); assert.equal(o.n, n); apply(up, o); assert(tune(id, up).dmg > 0); } for (let q = 0; q < ROUTES[id].length; q++) if (q !== r) up.w[id][q] = 2; assert(!options(up).some(o => o.k === 'route' && o.id === id), id + ' can finish two routes'); }
  for (let i = 0; i < 300; i++) { const up = newUp(); for (let n = 0; n < 40; n++) { const L = deal(up); assert(L.length === 3 && new Set(L.map(o => JSON.stringify(o))).size === 3 || n > 20); if (n < 1) assert(L.some(o => o.k === 'weapon')); if (!L.length) break; apply(up, L[Math.floor(Math.random() * L.length)]); } }
  // what the last steps do. A quiet room without walls, and enemies that only stand there
  const set = (id, lv, foes, more = {}) => { const w = new World(), p = player(w, 'hunter'), e = p.e, R = e.room; R.flow = () => {}; R.A.obs = more.obs || []; e.up.w[id] = lv; e.crew.fit(e); for (const k in e.up.w) e.mag[k] = e.W[k].mag; Object.assign(e.s, { x: 400, y: 380, h: 0 }); e.prot = 0; const L = foes.map(([k, x, y, h = Math.PI]) => { const q = R.spawn(k, 1); q.hp = q.max = more.hp || 900; q.prot = 0; Object.assign(q.s, { x, y, h }); return q; }); if (!more.brain) R.drive = q => { q.btn = 0; return true; }; R.pick(e, id); let n = 0; return { w, p, e, R, L, run(t, b = FIRE, aim = 0) { for (let i = 0; i < t * TICK; i++) { R.input(e, [++n, AIM | (typeof b === 'function' ? b(e) : b), 0, 0, aim]); w.step(); } return this; } }; };
  const lost = q => q.max - q.hp, throwTar = e => e.charge > .4 ? 0 : FIRE;
  { const t = set('saw', [3, 0, 0], [['crawler', 452, 380]]); t.e.hp = 40; t.run(2); assert(t.e.hp > 48, 'the saw does not repair'); }
  { const t = set('saw', [0, 3, 0], [['crawler', 340, 380], ['crawler', 400, 320]]); t.R.pick(t.e, 'gun'); t.run(2, 0); assert(t.L.every(q => lost(q) > 20), 'the blades do not circle'); }
  { const t = set('saw', [0, 0, 3], [['crawler', 560, 380], ['crawler', 640, 384]]).run(1.6); assert(t.L.every(q => lost(q) > 40), 'the thrown blade misses'); t.run(2, 0); assert.equal(t.R.shots.length, 0, 'the blade never comes back'); }
  { const wall = { x: 600, y: 380, w: 13, h: 120, k: 'wall', g: 1, up: true }, t = set('gun', [3, 0, 0], [['crawler', 330, 200]], { obs: [wall] }).run(4); assert(t.p.ev.turn > 10 && lost(t.L[0]) > 25, 'bullets do not bounce to an enemy'); const u = set('gun', [0, 0, 0], [['crawler', 330, 200]], { obs: [{ ...wall }] }).run(4); assert.equal(lost(u.L[0]), 0); }
  { const n = lv => { const t = set('gun', lv, [['crawler', 700, 380]], { hp: 9999 }).run(8); return lost(t.L[0]); }, a = n([0, 0, 0]), b = n([0, 3, 0]); assert(b > a * 2.2, 'Spin-up is not faster: ' + a + ' ' + b); }
  { const n = hp => set('gun', [0, 0, 3], [['crawler', 600, 380], ['crawler', 625, 425], ['crawler', 680, 425]], { hp }).run(4).L.filter(q => q.hp <= 0).length; assert.equal(n(14), 3, 'explosions do not spread'); assert.equal(n(8), 1, 'an ordinary bullet set off an explosion'); }
  { const t = set('shotgun', [2, 0], [['crawler', 1100, 380]]); t.e.s.x = 1000; t.run(1); assert(t.p.ev.slam > 0, 'no slam against the outer wall'); const v = set('shotgun', [2, 0], [['crawler', 520, 380]], { obs: [{ x: 600, y: 380, w: 13, h: 120, k: 'wall', g: 1, up: true }] }).run(1); assert(v.p.ev.slam > 0, 'no slam against a wall inside'); const u = set('shotgun', [3, 0], [['crawler', 520, 380], ['crawler', 575, 380]]).run(1); assert(u.p.ev.slam > 0 && lost(u.L[1]) >= 24, 'enemies do not crash into each other'); }
  { const n = lv => lost(set('shotgun', lv, [['guard', 500, 380, 0]], { hp: 9999 }).run(.4).L[0]), a = n([0, 0]), b = n([0, 3]); assert(b > a * 2.5, 'Double barrel is weak: ' + a + ' ' + b); }
  { const t = set('harpoon', [3, 0], [['crawler', 560, 380], ['crawler', 620, 380], ['crawler', 680, 380]]).run(1.4); assert(t.L.every(q => Math.hypot(q.s.x - t.e.s.x, q.s.y - t.e.s.y) < 150), 'Chain leaves someone behind'); }
  { const t = set('harpoon', [0, 3], [['guard', 700, 380], ['crawler', 715, 440]]).run(1.2); assert(t.p.ev.land && t.e.s.x > 560 && lost(t.L[1]) > 20, 'no leap'); }
  { const t = set('tar', [3, 0], [['guard', 620, 380]]).run(5, throwTar); assert(t.p.ev.lit && lost(t.L[0]) > 60, 'the tar does not burn'); }
  { const t = set('tar', [0, 3], [['crawler', 620, 380]], { brain: true }); t.e.max = t.e.hp = 1e4; t.L[0].st.speed = 0; t.run(1.4, throwTar).run(1.6, 0); assert(t.L[0].held > 0 && t.p.ev.stuck, 'hard tar does not hold'); const x = t.L[0].s.x; t.L[0].st.speed = 150; t.run(.5, 0); assert(Math.abs(t.L[0].s.x - x) < 6); }
  // a shield stops shots from the front, but not from behind
  { const n = h => lost(set('gun', [0, 0, 0], [['guard', 560, 380, h]]).run(2).L[0]); assert.equal(n(Math.PI), 0); assert(n(0) > 30); }
  // a teammate gets you back up, nobody hurts a teammate, and someone who joins later catches up
  { const w = new World(), a = player(w), b = player(w, 'tank'), R = a.e.room; assert.equal(b.e.room, R); R.flow = () => {}; Object.assign(a.e.s, { x: 400, y: 380 }); Object.assign(b.e.s, { x: 460, y: 380 }); a.e.prot = b.e.prot = 0; const hp = b.e.hp; R.hurt(b.e, 50, a.e, 'gun'); assert.equal(b.e.hp, hp); R.hurt(b.e, 1e4, null, ''); assert(b.e.down); for (let i = 0; i < 3.4 * TICK; i++) w.step(); assert(!b.e.down && b.e.hp > 1); w.runs[0].dealt = 4; assert.equal(player(w).e.offers.length, 3);
    a.e.carry = 100; a.e.scrap = 10; a.pilot.kills = 5; assert(b.e.prot > 0, 'a repaired mech gets no protection'); const h = b.e.hp; R.hurt(b.e, 1e4, null, ''); assert.equal(b.e.hp, h); b.e.prot = 0; R.hurt(b.e, 1e4, null, ''); R.hurt(a.e, 1e4, null, ''); const c = w.runs[0].crew[2]; c.prot = 0; R.hurt(c, 1e4, null, ''); assert(w.runs[0].over); delete R.flow; for (let i = 0; i < 6 * TICK; i++) w.step(); assert.deepEqual(a.out, [50, 5]); assert.equal(w.runs.length, 0); }
  // whole runs, alone and as a team
  const show = (n, r) => console.log('  ' + n.padEnd(26) + (r.won ? 'won ' : 'lost') + ' after ' + Math.round(r.secs) + 's, room ' + r.run.n + ', up to ' + r.most + ' mechs, ' + Math.round(r.L[0].bytes / r.secs / 102.4) / 10 + ' KB/s, took home ' + r.L.map(p => p.out ? p.out.join('+') : '-').join(' / '));
  const kinds = new Set(); for (const c of [['scout'], ['hunter'], ['tank'], ['scout', 'tank'], ['scout', 'hunter', 'tank', 'hunter']]) { const r = play(c); show(c.join(' + '), r); for (const k of r.seen) kinds.add(k); for (const p of r.L) { assert(check(copy(p.pilot)), 'the profile is refused after a run'); assert(accept(newProfile(p.pilot.id, p.pilot.name), copy(p.pilot))); assert.equal(p.pilot.hp.scout, 1); assert.equal(p.pilot.deaths, 0); assert.equal(p.pilot.special, 3); } }
  assert(kinds.has('crawler') && kinds.has('bomber'));
  console.log('salvage: upgrades, waves, gates, repairs and pay work');
}
