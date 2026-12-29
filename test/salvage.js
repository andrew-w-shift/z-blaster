// Plays whole Salvage Runs without a browser. A simple automatic player walks, aims, fires, picks upgrades and chooses gates.
import assert from 'node:assert';
import { TICK, W, H, WEAPONS } from '../public/shared/defs.js';
import { GATES, cast, wrap, UP, DOWN, LEFT, RIGHT, FIRE, AIM, SPECIAL } from '../public/shared/sim.js';
import { ROUTES, EXTRA, GOLD, PACT, DUO, paired, FIRST, WILD, BOSSES, HANDS, options, apply, newUp, tune, deal, label, steps, better } from '../public/shared/run.js';
import { newProfile, check, accept } from '../public/shared/profile.js';
process.env.BOTS = 0; const { World } = await import('../server/world.js'), { route } = await import('../server/bots.js');
const copy = o => JSON.parse(JSON.stringify(o)); let who = 0;
export function player(world, mech = 'scout', want = null) { // want: [weapon, route] to go for
  const pilot = newProfile('test-salvage-000000' + ++who, 'Tester' + who), P = { pilot, log: [], bytes: 0, n: 0, want, ev: {}, out: null };
  P.conn = { send(o) { P.log.push(o); }, raw(s) { P.bytes += s.length; if (s.startsWith('{"t":"s"')) { P.n++; for (const v of JSON.parse(s).ev) P.ev[v[0]] = (P.ev[v[0]] || 0) + 1; } }, leave() { const e = P.e, C = e.crew; P.out = C.bank(e, pilot); C.leave(e); } };
  P.e = world.salvage({ name: pilot.name, tag: '', mech, rating: 0, paint: 'steel', arms: pilot.arms, armor: 1, shield: 1, special: 3, conn: P.conn, pilot }); return P;
}
const BEST = { saw: 60, gun: 230, shotgun: 170, cannon: 240, flame: 125, arc: 200, gatling: 230, rocket: 260, laser: 300, sticky: 170, rail: 320, plasma: 250, harpoon: 240, tar: 200, mine: 90, shock: 140, coil: 150 }; // a good distance for every weapon
export function pickCard(P) {
  const e = P.e, q = e.offers[0], L = q?.list; if (!L) return; const fav = P.want, w = e.up.w, v = o => o.k === 'first' ? (fav && o.id === fav[0] ? 9 : ['gun', 'shotgun', 'gatling', 'flame', 'laser', 'rocket'].includes(o.id) ? 2 : 1) : o.k === 'route' ? 3 + o.n * .8 + w[o.id].reduce((a, b) => a + b, 0) * .2 + (fav && o.id === fav[0] && o.r === fav[1] ? 5 : 0) : o.k === 'gold' ? 7 : o.k === 'weapon' ? (Object.keys(w).length < 2 ? 3 : 1) : o.k === 'pact' ? (o.id === 'glass' ? 1 : 2) : o.id === 'armor' || o.id === 'shield' ? 3.4 : 3 + o.n * .2;
  if (q.type === 'swap') return e.crew.choose(e, -2); e.crew.choose(e, L.indexOf([...L].sort((a, b) => v(b) - v(a) + Math.random() * .8 - .4)[0]));
}
export function act(P, skill = 1) {
  const e = P.e, R = e.room; if (!R || e.down) return; const s = e.s; let mx = 0, my = 0, aim = P.aim || 0, k = AIM; const go = (x, y) => { const [a, b] = route(R.A, s.x, s.y, x, y), d = Math.hypot(a - s.x, b - s.y) || 1; mx = (a - s.x) / d; my = (b - s.y) / d; };
  if (R.phase !== 'fight') {
    if (e.offers.length && R.tick % 4 === 0) pickCard(P); const V = { repair: 5, fight: 3, hold: 2.5, elite: e.hp > e.max * .6 ? 4 : 1, hard: e.hp > e.max * .6 ? 3.5 : 1, vault: 4.5, pact: 3.2, shop: 1, boss: 3, on: P.stop ? 0 : 3, home: P.stop ? 9 : 1 };
    if (R.phase === 'clear') { const x = R.exits.map((q, i) => [q ? V[q.split(':')[0]] : -1, i]).sort((a, b) => b[0] - a[0])[0][1]; go(GATES[x].x, GATES[x].y); }
  } else {
    const foes = R.foes.map(q => [Math.hypot(q.s.x - s.x, q.s.y - s.y), q]).sort((a, b) => a[0] - b[0]), hurt = R.crew.find(q => q.down), can = foes.filter(([, q]) => !(q.shield > 0)); let f = can.find(([, q]) => q.kind === 'pylon' && !cast(R.A, s.x, s.y, q.s.x, q.s.y, 6)) || can.find(([, q]) => !cast(R.A, s.x, s.y, q.s.x, q.s.y)) || can[0];
    if (!f && R.crates.length) { const c = R.crates.map(c => [Math.hypot(c.x - s.x, c.y - s.y), c]).sort((a, b) => a[0] - b[0])[0]; f = [c[0], { s: { x: c[1].x, y: c[1].y, vx: 0, vy: 0 }, brain: {}, T: {}, kind: 'crate' }]; }
    if (f) { const [d, q] = f, own = e.slot, score = id => { const D = e.W[id]; if (D.mag && e.mag[id] <= 0 && id !== e.w) return -5; return (e.up.w[id].reduce((a, b) => a + b, 0) + 1) * (d <= (id === 'shock' ? D.range : D.range || 110) ? 1 : .1) - (e.rl > 0 && id === e.w ? 3 : 0); }; if (R.tick % 10 === 0) { const w = [...own].sort((a, b) => score(b) - score(a))[0]; if (w !== e.w && (P.sw || 0) < R.tick) { P.sw = R.tick + 30; R.pick(e, w); } }
      const D = R.D(e, e.w), lead = D.speed ? d / D.speed : 0; aim = Math.atan2(q.s.y + (q.s.vy || 0) * lead - s.y, q.s.x + (q.s.vx || 0) * lead - s.x) + (Math.random() - .5) * .5 * (1 - skill); const keep = Math.max(BEST[e.w] || 200, q.T.boss ? 170 : 0); if (Math.abs(wrap(aim - s.h)) < .3 && d < (D.range || 200) + 60) k |= FIRE; if (D.kind === 'lob' && e.charge > Math.min(.95, (d - D.near) / (D.range - D.near))) k &= ~FIRE;
      let ax = 0, ay = 0; for (const [g, o] of foes) if (g < 150) { ax -= (o.s.x - s.x) / g * (150 - g) / 60; ay -= (o.s.y - s.y) / g * (150 - g) / 60; } const t = Math.sin(R.tick / 70 + who) > 0 ? .8 : -.8, ux = (q.s.x - s.x) / d, uy = (q.s.y - s.y) / d; if (d > keep + 40) go(q.s.x, q.s.y); else { mx = ax - uy * t; my = ay + ux * t; } if (keep < 70) { mx = ux * (d > 50); my = uy * (d > 50); }
      for (const w of R.warns) { const g = Math.hypot(w.x - s.x, w.y - s.y) || 1; if (g < w.r + 40) { mx = (s.x - w.x) / g; my = (s.y - w.y) / g; } } for (const [g, o] of foes) { const B = o.brain; if ((B.lane > 0 || B.run || B.sight > 0) && g < 600) { const side = Math.sign(Math.cos(B.a) * (s.y - o.s.y) - Math.sin(B.a) * (s.x - o.s.x)) || 1, off = Math.abs(Math.cos(B.a) * (s.y - o.s.y) - Math.sin(B.a) * (s.x - o.s.x)); if (off < 90) { mx = -Math.sin(B.a) * side; my = Math.cos(B.a) * side; } } if (B.fuse > 0 && g < 170) { mx = (s.x - o.s.x) / g; my = (s.y - o.s.y) / g; } if (o.beams) for (let i = 0; i < o.beams; i++) { const a = o.s.h + i / o.beams * 6.283, rel = wrap(Math.atan2(s.y - o.s.y, s.x - o.s.x) - a); if (Math.sign(rel) === B.dir && Math.abs(rel) < 1) { mx = -uy * 0 + -(s.y - o.s.y) / g * B.dir; my = (s.x - o.s.x) / g * B.dir; } } }
      if (s.x < 60 && mx < 0 || s.x > W - 60 && mx > 0) { mx = 0; my ||= 1; } if (s.y < 60 && my < 0 || s.y > H - 60 && my > 0) { my = 0; mx ||= 1; } if (d < 120 && e.hp < e.max * .5) k |= SPECIAL; }
    for (const b of R.shots) if (b.o.side === 'wild') { const bx = s.x - b.x, by = s.y - b.y, g = Math.hypot(bx, by), v = Math.hypot(b.vx, b.vy), c = (bx * b.vy - by * b.vx) / v; if (g < 170 && bx * b.vx + by * b.vy > 0 && Math.abs(c) < 40) { mx = b.vy / v * (Math.sign(c) || 1); my = -b.vx / v * (Math.sign(c) || 1); break; } }
    const kit = e.hp < e.max * .6 && R.items.find(i => i.k === 1 && Math.hypot(i.x - s.x, i.y - s.y) < 260); if (kit) go(kit.x, kit.y); if (hurt && (!f || f[0] > 160)) go(hurt.s.x, hurt.s.y);
  }
  if (R.tick % 40 === 0) { if (P.was && Math.hypot(P.was[0] - s.x, P.was[1] - s.y) < 8 && (mx || my)) { P.free = 24; P.dir = Math.random() * 6.28; } P.was = [s.x, s.y]; } if (P.free > 0) { P.free--; mx = Math.cos(P.dir); my = Math.sin(P.dir); } // caught on a corner
  const n = Math.hypot(mx, my) || 1; mx /= n; my /= n; if (mx > .38) k |= RIGHT; else if (mx < -.38) k |= LEFT; if (my > .38) k |= DOWN; else if (my < -.38) k |= UP; P.aim = aim; R.input(e, [P.k = (P.k || 0) + 1, k, 0, 2, aim]);
}
// Plays until the run ends or this many rooms are done.
export function play(crew, { rooms = 6, secs = 900, skill = 1, want = null, stop = true, slow = null } = {}) {
  const w = new World(), L = crew.map((m, i) => player(w, m, Array.isArray(want?.[0]) ? want[i] : want)), run = w.runs[0]; for (const p of L) p.stop = stop; let t = 0, most = 0, hp = [], long = 0; const seen = new Set(), kinds = new Set(); let last = null;
  for (; t < secs * TICK && L.some(p => p.e.room); t++) { if (run.room !== last) { last = run.room; kinds.add(run.kind); hp.push([run.sector + '.' + run.n, run.kind, Math.round(t / TICK), L.map(p => Math.round(p.e.hp / p.e.max * 100)).join('/')]); if (hp.length > rooms) break; } for (const p of L) act(p, skill); const t0 = performance.now(); w.step(); long = Math.max(long, performance.now() - t0); most = Math.max(most, run.room.ents.length); for (const e of run.room.ents) { seen.add(e.kind); assert(Number.isFinite(e.s.x + e.s.y + e.hp), 'broken numbers for ' + (e.kind || e.name)); assert(e.s.x >= 0 && e.s.x <= W && e.s.y >= 0 && e.s.y <= H, 'out of the arena: ' + e.name); } }
  return { L, run, w, secs: t / TICK, most, hp, seen, kinds, long, won: run.sector > 1 || L.some(p => p.log.some(o => o.m?.startsWith('Boss destroyed'))) };
}

// A quiet room without walls, with enemies that only stand there.
export function stage(id, lv, foes, more = {}) {
  const w = new World(), p = player(w, 'hunter'), e = p.e, R = e.room; R.flow = () => {}; R.phase = 'fight'; R.type = 'fight'; R.A.obs = more.obs || []; e.offers = []; e.up.w = { [id]: [...lv] }; Object.assign(e.up.x, more.x); e.crew.fit(e); e.mag[id] = e.W[id].mag; Object.assign(e.s, { x: 400, y: 380, h: 0 }); e.prot = 0; if (more.hp0) e.hp = more.hp0;
  const L = foes.map(([k, x, y, h = Math.PI]) => { const q = R.spawn(k, { x, y }); q.hp = q.max = more.hp || 900; q.prot = 0; if (!more.sh) q.sh = q.shMax = 0; Object.assign(q.s, { x, y, h }); return q; }); if (!more.brain) R.drive = q => { q.btn = 0; return true; }; let n = 0;
  return { w, p, e, R, L, run(t, b = FIRE, aim = 0) { for (let i = 0; i < t * TICK; i++) { R.input(e, [++n, AIM | (typeof b === 'function' ? b(e) : b), 0, 0, aim]); w.step(); } return this; } };
}


const part = process.argv[1]?.replace(/\\/g, '/').endsWith('test/salvage.js') ? process.argv[2] || 'all' : '';
const lost = q => q.max - q.hp + q.shMax - q.sh, held = far => e => e.charge > far ? 0 : FIRE;
if (part === 'all' || part === 'rules') {
  // the cards
  assert.equal(Object.keys(ROUTES).length, Object.keys(WEAPONS).length, 'a weapon has no routes');
  for (const [id, L] of Object.entries(ROUTES)) { assert.equal(L.length, 3); for (const R of L) { assert.equal(R.steps.length, 3); assert.equal(R.fn.length, 3); } assert(id in WEAPONS); }
  for (const G of Object.values(GOLD)) assert(G.needs.every(q => EXTRA[q]));
  for (let i = 0; i < 400; i++) {
    const up = newUp(), first = deal(up, 'first'); assert.equal(new Set(first.map(o => o.id)).size, 3); assert(first.every(o => FIRST.includes(o.id))); apply(up, first[0]); assert.deepEqual(Object.keys(up.w), [first[0].id]);
    for (let n = 0; n < 60; n++) {
      const type = ['', '', '', 'gold', 'pact', 'swap'][Math.floor(Math.random() * 6)], L = deal(up, type, 3); if (type !== 'pact') assert.equal(L.length, 3, 'too few cards: ' + type); assert.equal(new Set(L.map(o => JSON.stringify(o))).size, L.length, 'the same card twice'); if (!L.length) continue;
      for (const o of L) { const l = label(o); assert(l.name && l.text && l.sub, 'a card without words: ' + JSON.stringify(o)); if (o.k === 'gold') assert(GOLD[o.id].needs.every(q => up.x[q])); if (o.k === 'extra') assert(o.n <= EXTRA[o.id].max); } apply(up, L[Math.floor(Math.random() * L.length)]);
      assert(Object.keys(up.w).length <= HANDS, 'more weapons than you can carry'); for (const id in up.w) { assert(up.w[id].slice(0, 3).every(n => n >= 0 && n < 4)); const D = tune(id, up); for (const k of ['dmg', 'cd', 'range', 'splash', 'rl', 'mag', 'n', 'fan']) assert(D[k] === undefined || Number.isFinite(D[k]), id + ' has a broken ' + k); assert(D.cd > 0 || D.kind); }
    }
  }
  assert.deepEqual(better([1, 3, 20], [2, 1, 5]), [2, 1, 5]); assert.deepEqual(better([2, 1, 9], [2, 1, 5]), [2, 1, 9]); assert.deepEqual(better(null, [1, 1, 0]), [1, 1, 0]);

  // every route of every weapon hurts a group of enemies, and the last step more than the first weapon
  for (const id of Object.keys(ROUTES)) for (let r = 0; r < 3; r++) {
    const lv = [0, 0, 0]; lv[r] = 3; const D = tune(id, { w: { [id]: lv }, x: {} }), near = ['saw', 'shock', 'mine', 'coil', 'flame'].includes(id), d = near ? 62 : 150, foes = [['ram', 400 + d, 380], ['ram', 400 + d + 40, 440], ['ram', 400 + d + 40, 320]];
    const t = stage(id, lv, foes, { hp: 5e5 }); if (id === 'mine') t.e.s.h = Math.PI; for (let i = 0; i < 5; i++) t.run(1, D.kind === 'lob' ? held(.12) : FIRE, id === 'mine' ? Math.PI : 0); const sum = t.L.reduce((s, q) => s + lost(q), 0); assert(sum > 40, id + ' ' + ROUTES[id][r].name + ' does hardly anything: ' + Math.round(sum));
  }

  // what single steps promise
  { const t = stage('saw', [2, 0, 0], [['ram', 452, 380]], { hp: 5e4 }); t.e.hp = 40; t.run(2); assert(t.e.hp > 48, 'the saw does not repair'); }
  { const t = stage('saw', [0, 3, 0], [['ram', 330, 380], ['ram', 400, 310]], { hp: 5e4 }).run(2, 0); assert(t.L.every(q => lost(q) > 10), 'the blades of the saw do not circle'); }
  { const t = stage('saw', [0, 0, 3], [['ram', 560, 380], ['ram', 640, 384]], { hp: 5e4 }).run(1.6); assert(t.L.every(q => lost(q) > 40), 'the thrown blade misses'); t.run(2.5, 0); assert.equal(t.R.shots.length, 0, 'the blade never comes back'); }
  { const wall = { x: 600, y: 380, w: 13, h: 120, k: 'wall', g: 1, up: true }, t = stage('gun', [3, 0, 0], [['ram', 330, 200]], { hp: 5e4, obs: [wall] }).run(4); assert(t.p.ev.turn > 10 && lost(t.L[0]) > 25, 'bullets do not bounce to an enemy'); }
  { const n = lv => lost(stage('gun', lv, [['ram', 700, 380]], { hp: 5e5 }).run(8).L[0]), a = n([0, 0, 0]), b = n([0, 3, 0]); assert(b > a * 1.8, 'Spin-up is not faster: ' + a + ' ' + b); }
  { const t = stage('shotgun', [2, 0, 0], [['crawler', 1100, 380]], { hp: 5e4 }); t.e.s.x = 1000; t.run(1.2); assert(t.p.ev.slam > 0, 'no slam against the wall'); }
  { const t = stage('flame', [0, 0, 3], [['ram', 480, 380]], { hp: 5e4 }).run(3); assert(t.L[0].cold > 0 && t.R.row(t.L[0]) && t.L[0].mark & (128 | 256), 'the freezer does not cool'); let ice = false; for (let i = 0; i < 40 && !ice; i++) { t.run(.1); ice = t.L[0].frozen > 0; } assert(ice, 'the freezer does not freeze'); }
  { const t = stage('flame', [2, 0, 0], [['ram', 480, 380], ['ram', 560, 400], ['ram', 640, 420]], { hp: 5e4 }).run(6); assert(t.L[2].burnT > 0 || lost(t.L[2]) > 0, 'fire does not spread'); }
  { const t = stage('harpoon', [3, 0, 0], [['crawler', 560, 380], ['crawler', 620, 380], ['crawler', 680, 380]], { hp: 5e4 }).run(1.4); assert(t.L.every(q => Math.hypot(q.s.x - t.e.s.x, q.s.y - t.e.s.y) < 150), 'Chain leaves someone behind'); }
  { const t = stage('harpoon', [0, 3, 0], [['ram', 700, 380], ['crawler', 715, 440]], { hp: 5e4 }).run(1.2); assert(t.p.ev.land && t.e.s.x > 560 && lost(t.L[1]) > 20, 'no leap'); }
  { const t = stage('tar', [3, 0, 0], [['ram', 620, 380]], { hp: 5e4 }).run(5, held(.4)); assert(t.p.ev.lit && lost(t.L[0]) > 60, 'the tar does not burn'); }
  { const t = stage('plasma', [0, 3, 0], [['crawler', 600, 300], ['crawler', 600, 460], ['ram', 620, 380]], { hp: 5e4 }).run(2.2); assert(t.p.ev.hole && Math.hypot(t.L[0].s.x - t.L[1].s.x, t.L[0].s.y - t.L[1].s.y) < 110, 'the black hole does not pull'); }
  { const t = stage('coil', [3, 0, 0], [['ram', 700, 90]], { hp: 5e4 }); for (let i = 0; i < 8; i++) { t.e.s.x = 300 + i * 40; t.run(1.5); } assert(t.R.coils.length > 2, 'not enough coils'); }

  // upgrades that work on everything
  const idle = (x, foes, secs = 6, more = {}) => stage('gun', [0, 0, 0], foes, { x, hp: 5e4, ...more }).run(secs, 0);
  assert(lost(idle({ blades: 3 }, [['ram', 470, 380]]).L[0]) > 40, 'blades do nothing'); assert(lost(idle({ drone: 2 }, [['ram', 600, 380]]).L[0]) > 40, 'drones do nothing'); assert(lost(idle({ rack: 2 }, [['ram', 700, 380]], 9).L[0]) > 40, 'missiles do nothing'); assert(lost(idle({ storm: 1 }, [['ram', 700, 380]]).L[0]) > 60, 'no lightning'); assert.equal(lost(idle({}, [['ram', 700, 380]]).L[0]), 0);
  { const t = stage('gun', [0, 0, 0], [['ram', 560, 380], ['ram', 590, 420]], { x: { burn: 2, zap: 3 }, hp: 5e4 }).run(3); assert(t.L[0].burnT > 0, 'Hot rounds do not burn'); assert(t.p.ev.bolt > 1 && lost(t.L[1]) > 10, 'no sparks'); }
  { const t = stage('gun', [0, 0, 0], [['crawler', 560, 380], ['crawler', 590, 400]], { x: { bang: 3 }, hp: 9 }).run(2); assert(t.L.every(q => q.hp <= 0), 'Fuel leak does not explode'); }
  { const t = stage('gun', [0, 0, 0], [], { x: { spare: 1 } }), e = t.e; e.prot = 0; t.R.hurt(e, 1e4, null, ''); assert(!e.down && e.hp > 0, 'no spare mech'); e.prot = 0; t.R.hurt(e, 1e4, null, ''); assert(e.down); }

  // pairs: every weapon is in two of them, and each does something you do not get without it
  for (const id of Object.keys(ROUTES)) assert.equal(Object.values(DUO).filter(D => D.guns.includes(id)).length, 2, id + ' has the wrong number of pairs');
  { const up = newUp(); up.w = { flame: [2, 0, 0], tar: [1, 1, 0] }; assert(options(up).some(o => o.k === 'duo' && o.id === 'ground')); apply(up, { k: 'duo', id: 'ground' }); assert(paired(up, 'ground') && !options(up).some(o => o.k === 'duo')); apply(up, { k: 'swap', id: 'gun', old: 'tar', lv: [1, 1, 1] }); assert(!up.x.ground, 'a pair stays without its weapon'); }
  assert(!options(newUp('tank')).some(o => EXTRA[o.id]?.mech && EXTRA[o.id].mech !== 'tank')); assert(options(newUp('tank')).some(o => o.id === 'mirror'));
  const duo = (id, main, foes, secs = 4, btn = FIRE) => [0, 1].map(on => { const D = DUO[id], other = D.guns.find(q => q !== main), t = stage(main, [0, 0, 0], foes, { hp: 5e5 }); t.e.up.w[other] = [0, 0, 0]; if (on) t.e.up.x[id] = 1; t.e.crew.fit(t.e); if (id === 'grid') t.R.coils.push({ id: 5, o: t.e, x: 560, y: 330, r: 12, coil: true, hp: 1e9, t: 99, cd: 99, dmg: 5, s: { x: 560, y: 330 }, st: { r: 12 }, hist: [] }); t.run(secs, btn); return t; }), three = [['ram', 540, 380], ['ram', 570, 440], ['ram', 590, 330]], all = t => t.L.reduce((s, q) => s + lost(q), 0);
  for (const [id, main, foes, secs, btn] of [['ground', 'flame', [['ram', 480, 380]]], ['grid', 'arc', three], ['both', 'gun', three], ['bombs', 'rocket', three, 5], ['layer', 'cannon', three, 5, held(.2)], ['thunder', 'shotgun', [['ram', 500, 380], ['ram', 420, 300]]], ['lance', 'laser', three, 6], ['ball', 'plasma', three], ['tracer', 'gun', three], ['conductor', 'rail', three, 5], ['ringfire', 'rocket', three], ['belt', 'gatling', three], ['gravity', 'sticky', three, 5], ['pit', 'harpoon', [['ram', 640, 380]], 6], ['hook', 'harpoon', [['crawler', 640, 380]], 6]]) { let a = 0, b = 0; for (let i = 0; i < 3; i++) { const [x, y] = duo(id, main, foes, secs, btn); a += all(x); b += all(y); } assert(b > a * 1.12, DUO[id].name + ' adds nothing: ' + Math.round(a) + ' ' + Math.round(b)); }
  { const t = stage('mine', [0, 0, 0], [['ram', 330, 380]], { hp: 5e5 }); t.e.up.w.shock = [0, 0, 0]; t.e.up.x.after = 1; t.e.crew.fit(t.e); t.run(3); assert(t.e.dealt.shock > 0, 'no aftershock'); }
  { const t = stage('shotgun', [0, 0, 0], [['crawler', 460, 380]], { hp: 5 }); t.e.up.w.saw = [0, 0, 0]; t.e.up.x.butcher = 1; t.e.crew.fit(t.e); t.e.mag.shotgun = 1; t.e.hp = 50; t.run(.4); assert(t.e.hp > 52 && t.e.mag.shotgun >= t.e.W.shotgun.mag - 1, 'Butcher does nothing'); }
  // specials
  for (const [mech, x, btn] of [['scout', { trail: 1, bull: 2 }], ['hunter', { salvo: 2, warhead: 1 }], ['tank', { discharge: 2, mirror: 1 }]]) { const n = [0, 1].map(on => { const w = new World(), p = player(w, mech), e = p.e, R = e.room; R.flow = () => {}; R.phase = 'fight'; R.A.obs = []; e.offers = []; if (on) Object.assign(e.up.x, x); e.crew.fit(e); Object.assign(e.s, { x: 400, y: 380, h: 0 }); e.prot = 0; const q = R.spawn('ram', { x: 520, y: 380 }); q.hp = q.max = 5e5; R.drive = o => { o.btn = 0; return true; }; for (let i = 0; i < 5 * TICK; i++) { R.input(e, [i + 1, AIM | (i === 5 ? SPECIAL : 0) | (mech === 'scout' && i % 90 < 45 ? RIGHT : mech === 'scout' ? LEFT : 0), 0, 0, 0]); if (mech === 'tank' && i === 40) R.hurt(e, 20, q, 'shell'); w.step(); } return lost(q); }); assert(n[1] > n[0] + 60, 'the special of the ' + mech + ' gets no better: ' + n); }
  // the courier runs away. Destroy it for one more upgrade
  { const t = stage('gun', [0, 0, 0], [], { brain: true }); t.R.spawn('courier', { x: 700, y: 380 }); const hp = t.e.hp; t.run(26, 0); assert.equal(t.e.hp, hp); assert(t.p.ev.fled && !t.R.foes.length, 'the courier never leaves'); const c = t.R.spawn('courier', { x: 700, y: 380 }); c.prot = 0; t.R.hurt(c, 1e5, t.e, 'gun'); assert.equal(t.e.offers.length, 1, 'no upgrade for the courier'); }

  // shields: hold them down with fire and they break, wherever you stand
  for (const h of [Math.PI, 0]) { const t = stage('gun', [0, 0, 0], [['guard', 560, 380, h]], { hp: 5e4, sh: true }), q = t.L[0], full = q.sh; assert(full > 0); t.run(1); assert(q.sh < full, 'the shield does not wear down'); t.run(9); assert(q.hp < q.max, 'the shield never breaks'); }
  { const t = stage('gun', [0, 0, 0], [['guard', 560, 380]], { hp: 5e4, sh: true }), q = t.L[0]; t.R.hurt(q, q.sh, t.e, 'gun'); assert(q.sh === 0 && q.open > 5 && t.L[0].stun > 0); t.run(7, 0); assert.equal(q.sh, q.shMax, 'a broken shield never comes back'); }

  // every enemy comes at you and hurts you, alone and as an elite
  for (const [k, T] of Object.entries(WILD)) if (T.dmg && k !== 'wagon') for (const elite of T.boss ? [false] : [false, true]) { const t = stage('gun', [0, 0, 0], [], { brain: true }); t.e.max = t.e.hp = 1e6; t.e.sh = t.e.shMax = 0; if (k === 'tower') t.R.pylons(); for (let i = 0; i < (T.boss ? 1 : 2); i++) t.R.spawn(k, { x: 720, y: 330 + i * 100 }, { elite }); t.run(15, 0); assert(t.e.hp < 1e6, k + ' never hurts anyone'); assert(t.R.ents.every(e => Number.isFinite(e.s.x))); }
  { const t = stage('gun', [0, 0, 0], [['ram', 700, 380], ['mechanic', 800, 380]], { brain: true, hp: 5000 }); t.L[0].st.speed = t.L[0].base = 0; t.L[0].hp = 2000; t.e.max = t.e.hp = 1e6; t.run(3, 0); assert(t.L[0].hp > 2000, 'the mechanic repairs nobody'); }

  // a teammate gets you back up, nobody hurts a teammate, and someone who joins later catches up
  { const w = new World(), a = player(w), b = player(w, 'tank'), R = a.e.room; assert.equal(b.e.room, R); R.flow = () => {}; R.phase = 'fight'; Object.assign(a.e.s, { x: 400, y: 380 }); Object.assign(b.e.s, { x: 460, y: 380 }); a.e.prot = b.e.prot = 0; const hp = b.e.hp; R.hurt(b.e, 50, a.e, 'gun'); assert.equal(b.e.hp, hp); R.hurt(b.e, 1e4, null, ''); assert(b.e.down); for (let i = 0; i < 3.4 * TICK; i++) w.step(); assert(!b.e.down && b.e.hp > 1, 'nobody gets repaired'); w.runs[0].dealt = 6; assert.equal(player(w).e.offers.length, 6);
    a.e.carry = 100; a.e.scrap = 10; a.pilot.kills = 5; a.pilot.time = 1e4; for (const e of [...R.crew]) { e.prot = 0; R.hurt(e, 1e4, null, ''); } assert(w.runs[0].over); assert(a.log.some(o => o.t === 'end' && Array.isArray(o.dealt)), 'no summary at the end'); delete R.flow; for (let i = 0; i < 15 * TICK; i++) w.step(); assert.deepEqual(a.out, [100, 10], 'something was lost'); assert.equal(w.runs.length, 0); assert(a.pilot.run); }
  // new cards, and keeping your weapons in a trade
  { const w = new World(), p = player(w), e = p.e; const was = JSON.stringify(e.offers[0].list); assert.equal(e.rr, 2); e.crew.choose(e, -1); e.crew.choose(e, -1); e.crew.choose(e, -1); assert.equal(e.rr, 0); assert(e.offers.length === 1 && was); e.crew.choose(e, 0); e.crew.offer(e, ['swap', 'pact']); const own = JSON.stringify(e.up); e.crew.choose(e, -2); e.crew.choose(e, -2); assert.equal(JSON.stringify(e.up), own); assert.equal(e.offers.length, 0); }
  // best runs travel with a profile, and nonsense does not
  { const p = newProfile('test-salvage-0000best', 'Best'); p.run = [2, 3, 50]; assert.deepEqual(check(copy(p)).run, [2, 3, 50]); assert.equal(check({ ...copy(p), run: ['x', 1, 2] }).run, undefined); assert.deepEqual(accept(p, { ...copy(p), run: [1, 1, 1] }).run, [2, 3, 50]); }
  console.log('salvage: ' + Object.keys(ROUTES).length * 9 + ' weapon steps, ' + (Object.keys(EXTRA).length + Object.keys(GOLD).length + Object.keys(PACT).length) + ' other upgrades, ' + Object.keys(DUO).length + ' pairs, ' + Object.keys(WILD).length + ' enemies, shields, repairs and pay work');
}
if (part === 'all' || part === 'runs') {
  // every kind of room can be finished
  const doors = ['fight', 'hold', 'vault', 'repair', 'shop', 'pact', 'elite', ...['swarm', 'fast', 'shields', 'bombs', 'rain', 'big'].map(q => 'hard:' + q)];
  const finish = (kind, boss) => { const w = new World(), p = player(w, 'tank'), C = p.e.crew, e = p.e; C.choose(e, 0); e.up.x = { power: 8, drone: 5, blades: 4, rack: 4, armor: 6 }; e.up.w = { gun: [0, 3, 3], laser: [3, 0, 3], shotgun: [0, 3, 0] }; C.fit(e); e.max = e.hp = 5e4; e.offers = []; if (boss) C.bosses = Array(9).fill(boss); C.n = 2; const R = C.next(kind, 2); let t = 0, most = 0; for (; t < 240 * TICK && R.phase !== 'clear'; t++) { act(p); w.step(); most = Math.max(most, R.foes.length); } assert.equal(R.phase, 'clear', kind + ' ' + (boss || '') + ' never ends: ' + R.foes.map(q => q.kind + ' ' + Math.round(q.hp)).slice(0, 5)); assert(R.exits.some(Boolean), 'no way on'); assert(e.hp > 0); return [Math.round(t / TICK), most, e]; };
  const said = []; for (const k of doors) { const [t] = finish(k); said.push(k + ' ' + t + 's'); }
  for (const b of Object.keys(BOSSES)) { const [t, , e] = finish('boss', b); assert(e.carry > 0 && e.scrap > 0, 'the boss pays nothing'); assert.equal(e.offers.length, 4); said.push(b + ' ' + t + 's'); } console.log('  ' + said.join(', '));
  // whole runs, alone and as a team
  const kinds = new Set(); let slow = 0; for (const c of [['scout'], ['hunter'], ['tank'], ['scout', 'tank'], ['scout', 'hunter', 'tank', 'hunter']]) { const r = play(c, { rooms: 16, secs: 700, stop: false }); slow = Math.max(slow, r.long); console.log('  ' + c.join(' + ').padEnd(32) + 'sector ' + r.run.sector + ', room ' + r.run.n + ' after ' + Math.round(r.secs) + 's, up to ' + r.most + ' mechs, ' + Math.round(r.L[0].bytes / r.secs / 102.4) / 10 + ' KB/s'); for (const k of r.seen) kinds.add(k); for (const p of r.L) { if (!p.out) p.conn.leave(); assert(check(copy(p.pilot)), 'the profile is refused after a run'); assert(accept(newProfile(p.pilot.id, p.pilot.name), copy(p.pilot))); assert.equal(p.pilot.deaths, 0); assert.equal(p.pilot.special, 3); assert(Array.isArray(p.pilot.run)); } }
  assert(kinds.has('crawler') && kinds.has('gunner')); console.log('salvage: every room and every boss can be finished. Slowest tick ' + slow.toFixed(1) + ' ms');
}
