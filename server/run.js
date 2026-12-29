// Salvage Run: up to four players clear one room after another and pick upgrades on the way.
// A Run is one team and its journey. A RunRoom is the room they are in. Normal arenas know nothing about any of this.
import { TICK, DT, W, H, GATE, SNAP_EVERY, MECHS, WEAPONS, ITEMS, divOf, divLevel, salvageOf, cashOf, SP_CARRY } from '../public/shared/defs.js';
import { makeArena, GATES, cast, pushOut, bounce, wrap, FIRE } from '../public/shared/sim.js';
import { CREW, ROOMS, SECTORS, REVIVE, HELP, REST, WILD, BOSSES, MODS, SQUADS, BOMB_R, OPEN, MOST, HOLD, HUNT, PREY, VAULT, CRATES, DOORS, TWISTS, PACT, AMMO, HOT, COLD, ICE, WEAK, SIGHT, BARE, DUO, APEX, PLACES, CALM, TOOLS, REACH, CART, cartAt, ventsOf, paired, crowned, newUp, kit, speedOf, might, pace, warm, steps, deal, apply, tough, budget, payOf, better } from '../public/shared/run.js';
import { bring } from '../public/shared/profile.js';
import { KITS, GOALS, RISKS, GIFTS, dayOf, newBook, note, reached } from '../public/shared/book.js';
import { Room, makeEnt } from './room.js';
import { fitted, makeWild, edge, think, r1, r3, rand, any, far } from './wild.js';
import { mate, choice } from './mate.js';

const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NORMAL = Object.keys(BOSSES).filter(id => !BOSSES[id].last); // the bosses that can be anywhere
const plain = up => (1 + .05 * steps(up)) * might(up); // how hard everything hits that is not one of your weapons

export class Run {
  constructor(world, risk = 0, day = '') { this.world = world; this.day = day; this.rules = day ? dayOf(day) : null; this.risk = day ? 0 : risk; this.sector = 1; this.n = 0; this.crew = []; this.div = 0; this.dealt = 0; this.over = 0; this.kills = 0; this.time = 0; this.bosses = this.rules?.bosses || mix(NORMAL); this.places = this.rules ? [this.rules.place] : mix(Object.keys(PLACES)); this.mods = this.rules?.mods || mix(Object.keys(MODS)); this.shops = 0; this.next('start', -1); }
  // the parts of a World that a room asks for
  at() { return null; } map() { return undefined; } move() {} home() {}
  get people() { return this.crew.filter(e => !e.pal); } get mate() { return this.crew.find(e => e.pal); }
  get open() { return !this.over && this.people.length < CREW; }
  get boss() { const i = this.sector - 1, L = this.bosses; if (this.sector % SECTORS === 0 && NORMAL.includes(L[0]) && new Set(L).size > 2) return 'foreman'; return L[i % L.length]; }
  get second() { if (this.sector <= SECTORS) return ''; const L = this.bosses, i = this.sector % L.length; for (let k = 0; k < L.length; k++) { const q = L[(i + k) % L.length]; if (q !== this.boss && !['tower', 'train', 'twins'].includes(q)) return q; } return ''; } // later sectors have two bosses at once
  // What the bosses of this sector are fitted with: nothing in sector 1, one thing each after that, two from sector 6 on
  extras(kind, i = 0) { const s = this.sector, L = this.mods, n = s < 2 ? this.risk > 1 ? 1 : 0 : s > 5 ? 2 : 1, out = []; for (let k = 0; out.length < n && k < L.length; k++) { const m = L[((s - 1) * 2 + i * n + k) % L.length]; if (!MODS[m].not?.includes(kind) && !out.includes(m)) out.push(m); } return out; }
  get lineup() { const b = this.second; return [...BOSSES[this.boss].list, ...(b ? BOSSES[b].list : [])].map((k, i) => ({ k, half: !!b, mods: k === 'needle' ? [] : this.extras(k, i) })); }
  place(next = 0) { return this.places[(this.sector - 1 + next) % this.places.length]; }
  enter(o) {
    if (this.crew.length >= CREW && this.mate) this.leave(this.mate); const e = this.make(o), K = this.rules ? GIFTS[this.rules.gift] : o.kit && e.book?.f.some(f => GOALS[f].kit === o.kit) ? KITS[o.kit] : {}, late = Math.max(0, this.dealt - 1); this.room.add(e); e.rr += K.rr || 0; if (this.rules) this.take(e, { k: 'first', id: this.rules.gun }); for (const id of K.give || []) this.take(e, { k: 'extra', id });
    this.offer(e, [this.rules ? '' : 'first', ...(K.offers || []), ...Array(late).fill('')]); if (this.rules?.gift === 'mate' && !this.mate) this.recruit({ x: e.s.x + 80, y: e.s.y }, this.captive()); return e; // someone who joins later catches up
  }
  // Someone who fights with you from here on
  captive() { const taken = new Set(this.crew.map(e => e.name)); return { name: any(['Wrench', 'Bolt', 'Sprocket', 'Rivet', 'Piston', 'Gasket', 'Clutch', 'Diesel'].filter(n => !taken.has(n))), mech: any(Object.keys(MECHS)), paint: any(['sand', 'olive', 'blue', 'yellow', 'white']) }; }
  recruit(at, who) {
    if (this.mate || this.crew.length >= CREW) return null; const e = this.make({ ...who, tag: 'BOT', rating: 0, conn: null, pilot: null, pal: true }); this.room.add(e); Object.assign(e.s, { x: at.x, y: at.y }); pushOut(this.room.A, e.s, e.st.r); this.offer(e, ['first', ...Array(Math.ceil(this.dealt * .6)).fill('')]); this.room.tellAll(true); return e;
  }
  make(o) {
    const e = makeEnt({ ...o, div: divOf(o.rating), pilot: null, inf: true, low: false, slot: ['gun'], arms: { gun: { p: 1, m: 1, a: 0 } }, armor: 5, shield: 4, special: 2 });
    Object.assign(e, { crew: this, owner: o.pilot, side: 'crew', up: newUp(o.mech), offers: [], down: false, help: 0, heat: 0, nb: 0, nz: 0, fr: 0, frT: 0, rr: 2, dealt: {}, lives: 0, at0: this.time, lost: 0, news: { f: [], n: 0 } }); if (o.pilot) e.book = o.pilot.book ||= newBook(); e.st.id = -1; this.crew.push(e); this.fit(e); return e;
  }
  fit(e) {
    e.W = kit(e.up); e.P = Object.fromEntries(Object.keys(DUO).filter(id => paired(e.up, id)).map(id => [id, true])); for (const id in APEX) if (crowned(e.up, id)) e.P[id] = true; e.slot = Object.keys(e.up.w); for (const id of e.slot) { e.arms[id] ||= { p: 1, m: 1, a: 0 }; if (e.mag[id] === undefined || e.mag[id] > e.W[id].mag) e.mag[id] = e.W[id].mag; } if (!e.slot.includes(e.w)) { e.w = e.slot[0]; e.rl = 0; e.charge = 0; e.cd = Math.max(e.cd || 0, .25); }
    e.st.speed = MECHS[e.mech].speed * speedOf(e.up) * (this.room?.twist === 'turbo' ? 1.35 : 1);
  }
  offer(e, types) { for (const type of types) e.offers.push({ type, list: null }); this.show(e); for (let i = 0; e.pal && e.offers.length && i < 99; i++) this.choose(e, choice(e.up, e.offers[0].list)); }
  show(e) {
    for (;;) { const q = e.offers[0]; if (!q) return e.conn?.send({ t: 'pick', list: null }); q.list ||= deal(e.up, q.type, 3 + (e.up.x.magnet && q.type !== 'swap' ? 1 : 0) - (this.risk > 6 && q.type !== 'first' ? 1 : 0)); if (q.list.length) return e.conn?.send({ t: 'pick', list: q.list, type: q.type, more: e.offers.length - 1, rr: e.rr }); e.offers.shift(); }
  }
  choose(e, i) { // i: a card. -1 deals new ones, -2 leaves things as they are
    const q = e.offers[0], o = q?.list?.[i]; if (!q) return; if (i === -1) { if (e.rr > 0) { e.rr--; q.list = null; this.show(e); } return; } if (i === -2) { if (q.type === 'swap' || q.type === 'pact') { e.offers.shift(); this.show(e); e.room.tellAll(true); } return; }
    if (!o) return; e.offers.shift(); this.take(e, o); this.show(e); e.room.tellAll(true);
  }
  take(e, o) {
    apply(e.up, o); e.rl = 0; const x = e.up.x, more = (n, heal = n) => { e.max = Math.max(20, Math.round(e.max + n)); if (!e.down) e.hp = Math.max(1, Math.min(e.max, e.hp + Math.max(0, heal))); };
    if (o.id === 'armor' && o.k === 'extra') more(25); if (o.id === 'shield' && o.k === 'extra' && !x.core) { e.shMax += 15; e.sh = Math.min(e.shMax, e.sh + 15); }
    if (o.k === 'pact') { if (o.id === 'weight') more(90); if (o.id === 'glass') more(-e.max / 3, 0); if (o.id === 'core') e.shMax = e.sh = 0; }
    this.fit(e); const g = APEX[o.id]?.gun || o.id; if (e.up.w[g]) e.mag[g] = e.W[g].mag; e.room.ev.push(['U', e.id, e.up, o.k === 'gold' || o.k === 'duo' || o.k === 'apex' || o.k === 'route' && o.n > 2 ? 1 : 0]); if (e.book) { const n = note(e.book, e.up); if (n) { e.news.n += n; e.unsaved = true; } this.goals(e, 'pick'); }
  }
  // On to the next room. side: the gate everyone comes through
  next(kind, side) {
    if (kind === 'on') { this.sector++; this.n = 0; this.shops = 0; kind = 'fight'; if ((this.sector - 1) % this.bosses.length === 0) this.bosses = mix(this.bosses); } this.n++; this.kind = kind; const from = this.room, to = this.room = new RunRoom(this, kind);
    for (const e of [...this.crew]) { from?.remove(e, true); e.fling = e.tow = null; e.lost = 0; e.row_ = e.up.x.rampage ? Math.floor((e.row_ || 0) / 2) : 0; if (e.down) to.stand(e, .35); this.fit(e); to.add(e, side); } to.line(side); return to;
  }
  // Has this player reached a goal? at: 'pick' an upgrade, 'clear' a room, 'end' of the run
  goals(e, at) {
    const b = e.book; if (!b) return; const R = e.room, s = { at, type: R.type, sector: this.sector, n: this.n, up: e.up, kills: e.kills, lost: e.lost, hp: e.down ? 0 : e.hp, secs: this.time - e.at0, risk: this.risk, broken: R.broken, stops: R.stops, day: this.day, mate: !!this.mate && !this.mate.down };
    for (const id in GOALS) if (!b.f.includes(id) && reached(id, b, s)) { b.f.push(id); e.news.f.push(id); e.unsaved = true; e.conn?.send({ t: 'goal', id }); }
    if (at === 'clear' && s.type === 'boss' && s.sector === SECTORS) { b.win++; e.unsaved = true; if (this.risk >= b.r && b.r < RISKS.length) { b.r = this.risk + 1; e.conn?.send({ t: 'goal', risk: b.r }); } }
  }
  leave(e) { this.record(e); const i = this.crew.indexOf(e); if (i >= 0) this.crew.splice(i, 1); e.room?.remove(e); if (!e.pal && this.mate && !this.people.length) this.leave(this.mate); }
  record(e) { const p = e.owner; if (!p) return false; const was = p.run, now = [this.sector, this.n, e.kills]; p.run = better(was, now); e.unsaved = true; return p.run === now && !!was; }
  bank(e, pilot) { this.record(e); const n = e.carry, s = e.scrap; e.carry = e.scrap = 0; return bring(pilot, n, s); } // everything the bosses paid. Nothing is ever lost here
  step() { this.time += DT; this.room.step(); }
}

const HARM = { jet: 60, ice: 45, load: 190, volt: 60, round: 60 }; // what the dangers of a sector do to enemies
export class RunRoom extends Room {
  constructor(run, kind) {
    const [type, own] = kind.split(':'), twist = own || (run.rules && ['fight', 'hard', 'elite', 'hold', 'pads', 'cart', 'free'].includes(type) ? run.rules.twist : ''); super(run, 0, 1, 1, makeArena(0, 1, 1, 1 + Math.floor(Math.random() * 1e6), type === 'boss' || type === 'cart')); Object.assign(this, { run, type, twist: twist || '', phase: type === 'start' ? 'start' : 'fight', wait: type === 'boss' || type === 'duel' ? 2.5 : 1.8, back: 0, stops: 0, spoil: null, ring: twist === 'close' ? 720 : 0, waves: null, queue: [], exits: [0, 0, 0, 0], go: 0, from: -1, warns: [], said: '', paid: 0, soon: [], fires: [], holes: [], dm: new Map(), bangs: 0, clock: type === 'hold' ? HOLD : type === 'hunt' ? HUNT : type === 'vault' ? VAULT : 0, broken: 0, nextT: 0, danger: 5 });
    if (type === 'pads') this.pads = [[.22, .27], [.78, .27], [.78, .73], [.22, .73]].map(([x, y]) => { const p = { x: W * x, y: H * y, p: 0 }; pushOut(this.A, p, 34); return p; });
    if (['fight', 'hard', 'elite', 'hold', 'pads'].includes(type) && (run.rules?.gift === 'tools' || run.n + run.sector > 2 && Math.random() < .5)) { let p; for (let i = 0; i < 20; i++) { p = { x: rand(170, W - 170), y: rand(140, H - 140) }; pushOut(this.A, p, 60); if (!this.pads?.some(q => far(q, p) < 150)) break; } this.tool = { k: any(Object.keys(TOOLS)), x: Math.round(p.x), y: Math.round(p.y), p: 0, t: 0 }; }
    if (type === 'free') { const p = { x: W / 2, y: H / 2 - 30 }; pushOut(this.A, p, 40); this.cage = { x: Math.round(p.x), y: Math.round(p.y), who: run.captive() }; }
    if (type === 'cart') this.cart = { ...cartAt(0), p: 0, on: 0 };
    if (type === 'luck') for (const i of [-1, 0, 1]) { const p = { x: W / 2 + i * 190, y: H / 2 - 40 }; pushOut(this.A, p, 30); const c = { id: this.nid++, x: Math.round(p.x), y: Math.round(p.y), r: 20, big: 1, box: true, hp: 30, hist: [] }; c.s = c.st = c; this.crates.push(c); }
    if (type === 'vault') for (let i = 0; i < CRATES; i++) { this.newCrate(); const c = this.crates[i]; c.hp = (c.big ? 95 : 48) * tough(run.sector, run.n); }
  }
  D(e, id) { return e.W?.[id] || WEAPONS[id]; }
  full(e, id) { return this.D(e, id).mag; }
  mates(a, b) { const s = a?.side; return !!s && s === (b?.side || b?.o?.side); }
  info(e) { return { ...Room.info(e), side: e.side, bot: e.pal ? 1 : 0, gun: e.gun, up: e.up, z: e.z === 1 ? undefined : e.z, el: e.el || undefined, mods: e.mods, sm: e.T && e.shMax ? 1 : undefined }; }
  extra() { return { salt: this.A.salt, bare: this.A.bare, run: this.state(), fires: this.fires.map(f => [f.id, r1(f.x), r1(f.y), r1(f.r), r1(f.t), f.bad ? 1 : 0]) }; }
  own(e) { return e.up ? { fr: r1(e.fr), rr: e.rr } : null; }
  row(e) { if (!e.T) return super.row(e); e.mark = (e.burnT > 0 ? HOT : 0) | (e.cold > 0 ? COLD : 0) | (e.frozen > 0 ? ICE : 0) | (e.weak > 0 ? WEAK : 0) | (e.brain.sight > 0 || e.beams > 0 ? SIGHT : 0) | (e.open > 0 ? BARE : 0); return e.T.boss ? super.row(e) : [Math.round(e.s.x), Math.round(e.s.y), Math.round(e.s.h * 100) / 100]; }
  get foes() { return this.ents.filter(e => e.side === 'wild' && !e.dead); }
  get crew() { return this.ents.filter(e => e.side === 'crew'); }
  get up() { return this.crew.filter(e => !e.down); } get people() { return this.crew.filter(e => !e.pal); }
  line(side) { const g = GATES[side], L = this.crew; if (g) L.forEach((e, i) => { const o = (i - (L.length - 1) / 2) * 62; e.s.x += g.dy * o; e.s.y += g.dx * o; }); this.from = side; if (this.type === 'repair') { for (const e of L) { e.hp = e.max; e.sh = e.shMax; this.ev.push(['fix', e.id]); } } if (CALM.includes(this.type)) this.clear(); }
  add(e, side) { super.add(e, side); if (e.side === 'crew') { if (e.conn && e.offers?.length) this.run.show(e); this.tellAll(true); } }
  state() {
    const B = this.ents.filter(e => e.T?.boss), Q = this.queue.length + (this.waves || []).reduce((s, w) => s + w.length, 0); if (B.length) this.bossed = B.map(e => e.id);
    return { risk: this.run.risk || undefined, day: this.run.day || undefined, cage: this.cage && [this.cage.x, this.cage.y, this.cage.who.mech, this.cage.who.paint, this.cage.who.name], sector: this.run.sector, n: this.run.n, kind: this.type, at: this.run.place(), nx: this.run.place(1), tw: this.twist, st: this.run.over ? 'over' : this.phase, home: this.run.home, left: this.foes.length + Q, sec: this.clock > 0 && this.phase === 'fight' ? Math.ceil(this.clock) : 0, got: this.broken, pads: this.pads?.map(p => [Math.round(p.x), Math.round(p.y), Math.round(p.p * 100)]), cart: this.cart && [Math.round(this.cart.x), Math.round(this.cart.y), Math.round(this.cart.p * 100), this.cart.on], ring: this.ring ? Math.round(this.ring) : undefined, tool: this.tool && [this.tool.k, this.tool.x, this.tool.y, Math.round(this.tool.p * 20) * 5, this.tool.t > 0 ? 1 : 0], ex: this.exits, wait: this.up.filter(e => e.offers.length).map(e => e.name), go: Math.ceil(this.go), boss: (this.type === 'boss' || this.type === 'duel') && this.phase === 'fight' ? { name: this.type === 'duel' ? 'Rival' : BOSSES[this.run.boss].name + (this.run.second ? ' and ' + BOSSES[this.run.second].name : ''), ids: this.bossed || [], k: this.type === 'duel' ? ['rival'] : this.run.lineup.map(q => q.k), fit: this.type === 'boss' ? this.run.lineup.map(q => q.mods) : undefined, more: this.foes.some(q => q.kind === 'pylon') ? 1 : this.foes.some(q => q.kind === 'wagon') ? 2 : 0 } : 0 };
  }
  tellAll(now) { if (!now && this.tick % 6) return; const s = JSON.stringify(this.state()); if (s === this.said && !now) return; this.said = s; for (const e of this.crew) e.conn?.raw('{"t":"run","s":' + s + '}'); }

  /* ---------- waves ---------- */
  pack(left) { // a list of enemies worth this much. Every room has two to four kinds that it is about
    const { sector, n } = this.run, at = n + (sector - 1) * ROOMS, can = Object.keys(WILD).filter(k => WILD[k].cost && WILD[k].from <= at && k !== 'crawler'), L = []; this.about ||= mix(can).sort((a, b) => (Math.random() < .5) * (WILD[b].from - WILD[a].from)).slice(0, Math.min(4, 1 + Math.ceil(at / 3)));
    const share = Math.max(.28, .55 - at * .025); while (left >= 1) { const k = !this.about.length || Math.random() < share ? 'crawler' : any(this.about), T = WILD[k]; if (T.cost > left || T.most && L.filter(q => q === k).length >= T.most + sector - 1) { L.push('crawler'); left--; } else { L.push(k); left -= T.cost; } } return L;
  }
  worth() { const { sector, n } = this.run, crew = Math.max(1, this.people.length); return budget(sector, n, crew) * (this.run.mate ? 1.35 : 1) * (this.run.day && n + sector > 3 ? 1.25 : 1) * (this.crew.some(e => e.up.x.magnet) ? 1.3 : 1) * (this.run.risk > 7 ? 1.25 : 1); }
  plan() {
    const { n, sector } = this.run; if (this.type === 'duel') return [[{ k: 'rival' }]]; if (this.type === 'boss') return [this.run.lineup]; let c = this.worth(); if (this.type === 'hard') c *= 1.25; if (this.type === 'elite' || this.type === 'free') c *= .7; if (this.twist === 'swarm') c *= 1.7; if (this.twist === 'big') c *= .5;
    const L = mix(this.pack(c)).map(k => ({ k })), waves = Math.min(4, 2 + Math.floor((n + sector - 1) / 3)), out = Array.from({ length: waves }, () => []); L.forEach((q, i) => out[i % waves].push(q));
    if (this.type === 'elite' || this.type === 'free') for (let i = 0, m = 1 + (this.people.length > 2 ? 1 : 0) + (sector > 2 ? 1 : 0); i < m; i++) out[Math.max(0, waves - 1 - i)].push({ k: this.about.length ? any(this.about) : 'gunner', elite: true }); else if (this.run.risk > 1 && n + sector > 3 || sector > 1 && Math.random() < .25 * (sector - 1)) any(out).push({ k: any(this.about), elite: true }); return this.squads(out);
  }
  // Some waves are a squad instead of a mix. It is worth as much as the wave it takes the place of
  squads(out) {
    const at = this.run.n + (this.run.sector - 1) * ROOMS, can = mix(Object.keys(SQUADS).filter(k => SQUADS[k].from <= at)); if (this.twist === 'swarm') return out;
    return out.map((w, i) => { if (!can.length || w.some(q => q.elite) || Math.random() > (at < 4 ? .4 : .55)) return w; const S = SQUADS[can.pop()], L = S.lead ? [{ k: S.lead }] : [], bag = Object.entries(S.of).flatMap(([k, n]) => Array(n).fill(k)), n = {}; let left = w.reduce((s, q) => s + (WILD[q.k].cost || 0), 0) - (S.lead ? WILD[S.lead].cost || 2 : 0);
      for (let j = 0; left >= Math.min(...bag.map(k => WILD[k].cost)) && j < 80; j++) { const k = any(bag), T = WILD[k]; if (T.cost > left || n[k] >= (T.most || 99) * 1.6 + this.run.sector) { if (n[k] >= (T.most || 99) * 1.6 + this.run.sector) { if (!bag.includes('crawler')) bag.push('crawler'); bag.splice(bag.indexOf(k), 1); } continue; } n[k] = (n[k] || 0) + 1; left -= T.cost; L.push({ k }); }
      return L.length < 2 ? w : Object.assign(L, { squad: S }); });
  }
  gate() { const g = [0, 1, 2, 3].filter(i => !this.up.some(e => far(e.s, GATES[i]) < 190)); return g.length ? any(g) : Math.floor(rand(0, 4)); }
  wave(list) { const S = list.squad, a = this.gate(), b = S?.by === 'one' ? a : S ? (a + 2) % 4 : this.gate(), L = list.map(q => typeof q === 'string' ? { k: q } : q), all = S?.by === 'all'; if (S) this.ev.push(['squad', S.name]); L.forEach((q, i) => this.queue.push({ ...q, g: all ? i % 4 : i % 2 ? a : b, t: .9 + i * Math.min(.22, 4 / L.length) })); for (const i of all ? [0, 1, 2, 3] : new Set([a, b])) this.ev.push(['horn', i]); }
  spawn(k, g, o = {}) { // g: a gate, or a point on the floor
    const e = makeWild(k, this.run.sector, this.run.n, Math.max(1, this.people.length), { twist: this.twist, risk: this.run.risk, more: (this.run.mate ? 1.2 : 1) * (this.run.day ? 1.15 : 1), ...o }); this.add(e, typeof g === 'number' ? g : undefined); if (typeof g === 'number') { const G = GATES[g], f = rand(-46, 46); e.s.x += G.dy * f; e.s.y += G.dx * f; } else { e.s.x = g.x; e.s.y = g.y; if (!e.T.speed) e.fix = g; } e.prot = typeof g === 'number' ? .5 : .25; if (e.T.boss && typeof g === 'number' && !['engine', 'digger'].includes(k)) { const G = GATES[g]; e.s.x += (W / 2 - G.x) * .34; e.s.y += (H / 2 - G.y) * .34; e.s.h = Math.atan2(H / 2 - e.s.y, W / 2 - e.s.x); e.prot = 1.1; e.stun = .9; this.ev.push(['arrive', e.id]); } pushOut(this.A, e.s, e.st.r); return e;
  }
  hatch(k, x, y) { return this.foes.length > MOST + 12 ? null : this.spawn(k, { x: Math.max(30, Math.min(W - 30, x)), y: Math.max(30, Math.min(H - 30, y)) }, { twist: '' }); }
  pylons() { for (const [x, y] of [[.2, .24], [.8, .24], [.8, .76], [.2, .76]]) { const p = { x: W * x, y: H * y }; pushOut(this.A, p, 30); this.spawn('pylon', p); this.ev.push(['hatch', r1(p.x), r1(p.y)]); } }
  flow() {
    const { run } = this; if (run.over) { run.over -= DT; if (run.over <= 0) for (const e of [...this.crew]) e.conn ? e.conn.leave() : run.leave(e); return; }
    if (this.phase === 'start') { const L = this.people, busy = L.filter(e => e.offers.length); if (!L.length) return; if (busy.length && L.length > 1) { this.go ||= 25; this.go -= DT; if (this.go <= 0) for (const e of busy) this.auto(e); } if (!L.some(e => e.offers.length)) { this.phase = 'fight'; this.go = 0; this.wait = 1; this.type = 'fight'; if (run.rules) { this.twist = run.rules.twist; for (const e of this.crew) run.fit(e); } this.tellAll(true); } return; }
    if (this.phase !== 'fight') return; if (this.wait > 0) { this.wait -= DT; if (this.wait > 0) return; this.waves = this.clock || this.pads || this.cart || this.type === 'luck' ? [] : this.plan(); if (this.type === 'hunt') for (let i = 0; i < PREY; i++) this.later(i * .35, () => { if (this.phase === 'fight') this.spawn('courier', i % 4).brain.life = 999; }); this.size = 0; if (this.type === 'boss' && run.risk > 5) this.later(9, () => { if (this.phase === 'fight') this.spawn(any(['gunner', 'jumper', 'ram', 'sniper', 'burner']), this.gate(), { elite: true }); }); if (['fight', 'hard', 'elite'].includes(this.type) && run.n + run.sector > 2 && Math.random() < .17) this.later(rand(5, 11), () => { if (this.phase === 'fight') this.ev.push(['courier', this.spawn('courier', this.gate()).id]); }); }
    for (const q of [...this.queue]) if ((q.t -= DT) <= 0 && this.foes.length < MOST) { this.queue.splice(this.queue.indexOf(q), 1); q.k === 'tower' ? (this.spawn('tower', { x: W / 2, y: H / 2 }, q), this.pylons()) : this.spawn(q.k, q.g, q); }
    if (this.twist === 'rain' && (this.nextT -= DT) <= 0) { this.nextT = Math.max(.5, 1.5 - .15 * run.sector); const q = any(this.up); for (const p of [q && { x: q.s.x + q.s.vx * .7 + rand(-50, 50), y: q.s.y + q.s.vy * .7 + rand(-50, 50) }, { x: rand(60, W - 60), y: rand(60, H - 60) }]) if (p) this.unsafe(p.x, p.y, 64, 1.3, null, 11 * (1 + .3 * run.sector), 'shell'); }
    if (this.ring) { this.ring = Math.max(250, this.ring - DT * 11); if (this.tick % 20 === 0) for (const e of this.up) if (far(e.s, { x: W / 2, y: H / 2 }) > this.ring + 8) this.soft(() => this.hurt(e, 3 * (1 + .25 * run.sector), null, 'burn')); }
    if (this.type === 'luck' && !this.spoil) return;
    if (this.type !== 'vault' && run.n + run.sector > 3 && (this.danger -= DT) <= 0) { this.danger = PLACES[run.place()].every * rand(.85, 1.15) * (this.type === 'boss' ? 1.5 : 1) * (run.sector > 2 ? .8 : 1); this.hazard(run.place()); }
    if (this.pads) { // four switches, and no end of enemies until all of them are on
      for (const p of this.pads) if (p.p < 1) { const n = this.up.filter(e => far(e.s, p) < 62).length; p.p = Math.max(0, Math.min(1, p.p + (n ? DT / 3.2 * n : -DT * .06))); if (p.p >= 1) this.ev.push(['pad', Math.round(p.x), Math.round(p.y)]); }
      if (this.pads.every(p => p.p >= 1)) { this.queue = []; for (const e of this.foes) this.kill(e, null, 'end'); return this.clear(); } if ((this.nextT -= DT) <= 0 && this.foes.length + this.queue.length < MOST * .5) { this.nextT = 3.6; this.wave(this.pack(this.worth() * .17)); } return;
    }
    if (this.cart) { // push the cart across. It stands still while an enemy is next to it
      const c = this.cart, n = this.up.filter(e => far(e.s, c) < CART).length, stop = this.foes.some(q => far(q.s, c) < 58 + q.st.r && !(q.stun > 0)), on = n ? stop ? 2 : 1 : 0; if (on === 2 && c.on !== 2) this.stops++; c.on = on; if (on === 1) { c.p = Math.min(1, c.p + DT / 26 * [0, 1, 1.4, 1.7, 2][n]); Object.assign(c, cartAt(c.p)); pushOut(this.A, c, 40); }
      if (c.p >= 1) { this.queue = []; for (const e of this.foes) this.kill(e, null, 'end'); return this.clear(); } if ((this.nextT -= DT) <= 0 && this.foes.length + this.queue.length < MOST * .5) { this.nextT = 3.8; this.wave(this.pack(this.worth() * .16)); } return;
    }
    if (this.clock > 0) { // against the clock
      this.clock -= DT; const n = this.foes.length + this.queue.length, vault = this.type === 'vault'; if (this.clock <= 0 || vault && !this.crates.length || this.type === 'hunt' && this.broken >= PREY) { this.clock = 0; this.queue = []; for (const e of this.foes) this.kill(e, null, 'end'); return this.clear(); }
      if ((this.nextT -= DT) <= 0 && n < MOST * .7) { this.nextT = this.type === 'hold' ? 2.6 : 6; this.wave(this.pack(this.worth() * (this.type !== 'hold' ? .14 : .13 + .05 * (1 - this.clock / HOLD)))); } return;
    }
    if (this.queue.length) return; const n = this.foes.length; if (this.waves.length) { if (n <= this.size * .5) { const w = this.waves.shift(); this.size = w.length; this.wave(w); } } else if (!n && !this.back) this.clear();
  }
  // What the place itself does. A red circle shows it first, and it hits both sides.
  hazard(at) {
    const { sector } = this.run, more = sector > 2 ? 1 : 0, foe = this.foes.filter(q => !q.T.boss && !q.fix), near = (q, d) => ({ x: Math.max(40, Math.min(W - 40, q.s.x + q.s.vx * .6 + rand(-d, d))), y: Math.max(40, Math.min(H - 40, q.s.y + q.s.vy * .6 + rand(-d, d))) }), hit = 9 * (1 + .25 * sector), put = (x, y, r, t, k, w) => { if (x > 10 && x < W - 10 && y > 10 && y < H - 10) this.unsafe(x, y, r, r1(t), null, hit * k, w); };
    if (at === 'foundry') for (const [x, y] of mix(ventsOf(this.A.salt)).slice(0, 3 + more)) put(x, y, 84, 1.3, 1.1, 'jet');
    if (at === 'cold') { const L = [any(this.up), foe.length && any(foe), foe.length && any(foe)].filter(Boolean).map(q => near(q, 50)); while (L.length < 5 + more * 2) L.push({ x: rand(60, W - 60), y: rand(60, H - 60) }); L.forEach((p, i) => put(p.x, p.y, 64, 1.2 + i * .09, 1, 'ice')); }
    if (at === 'yard') for (let i = 0; i <= more; i++) { const q = foe.length && Math.random() < .55 ? any(foe) : any(this.up), p = q ? near(q, 70) : { x: W / 2, y: H / 2 }; put(p.x, p.y, 125, 1.7 + i * .5, 2.2, 'load'); }
    if (at === 'power') for (let i = 0; i <= more; i++) { const q = any(this.up), a = rand(0, Math.PI), c = Math.cos(a), s = Math.sin(a), x = Math.max(40, Math.min(W - 40, q.s.x + rand(-60, 60))), y = Math.max(40, Math.min(H - 40, q.s.y + rand(-60, 60))); for (let j = -14; j < 15; j++) put(x + c * j * 88, y + s * j * 88, 46, 1.3 + i * .6, 1.2, 'volt'); }
    if (at === 'range') { const back = Math.random() < .5; for (let c = 0; c < 8; c++) { const f = () => { for (const y of mix([0, 1, 2, 3, 4, 5]).slice(0, 3)) put(75 + 150 * (back ? 7 - c : c), 64 + y * 126, 60, 1.3, 1.2, 'round'); }; c ? this.later(c * .34, f) : f(); } }
  }
  auto(e) { for (let i = 0; e.offers.length && i < 40; i++) this.run.choose(e, Math.floor(rand(0, e.offers[0].list?.length || 1))); }
  clear() {
    const { run } = this, calm = CALM.includes(this.type); if (this.cage) { const C = this.cage; this.cage = null; this.ev.push(['freed', C.x, C.y, C.who.name]); run.recruit(C, C.who); } this.phase = 'clear'; this.warns = []; this.soon = []; this.holes = []; this.shots = this.shots.filter(b => b.o.side === 'crew'); for (const e of this.crew) run.goals(e, 'clear'); let picks = [...(this.spoil || DOORS[this.type].picks)]; if (this.type === 'vault') picks = Array(Math.min(3, Math.floor(this.broken / 4))).fill(''); if (this.type === 'hunt') picks = Array(Math.min(3, Math.floor(this.broken / 2))).fill('');
    if (run.rules?.gift === 'gold' && !calm && picks[0] === '') picks[0] = 'gold';
    for (const e of this.crew) { if (e.down) this.stand(e, .35); if (!calm) { e.special = Math.min(SP_CARRY, e.special + 1); if (!e.up.x.hunger && run.risk < 5) e.hp = Math.min(e.max, e.hp + e.max * REST); } run.record(e); if (this.type === 'boss') { e.rr++; if (run.sector > SECTORS) picks = ['gold', '', '', '']; } run.offer(e, e.pal ? picks.slice(0, 1) : picks); }
    if (!calm && this.type !== 'vault') run.dealt += picks.length; else if (this.type === 'vault') run.dealt += picks.length;
    // Only bosses pay, and only in the first sectors.
    const k = this.type === 'boss' ? payOf(run.sector) : 0; if (k) for (const e of this.crew) { const d = divOf(e.rating), c = Math.round((30 + divLevel(d) * 7 + cashOf(d)) * k), s = Math.round(salvageOf(d) * k); e.carry += c; e.scrap += s; e.conn?.send({ t: 'gain', m: 'Boss destroyed: +' + c + ' credits and ' + s + ' salvage', c, s, room: 1 }); }
    // Gates lead on, never the one you came through. The way home is open after a boss.
    const free = mix([0, 1, 2, 3].filter(i => i !== this.from)); this.exits = [0, 0, 0, 0]; if (this.type === 'boss') { this.exits[free[0]] = 'on'; this.exits[free[1]] = 'home'; } else if (run.n >= ROOMS) this.exits[free[0]] = 'boss'; else {
      const worn = this.type !== 'repair' && this.crew.some(e => e.hp < e.max * .6), bold = mix([['hard:' + any(Object.keys(TWISTS))], [!run.mate && this.people.length < CREW && run.n + run.sector > 2 && Math.random() < .4 ? 'free' : any(['hold', 'pads', 'cart'])], run.n + run.sector > 2 ? [run.n + run.sector > 4 && this.type !== 'duel' && Math.random() < .5 ? 'duel' : 'elite'] : ['hard:' + any(Object.keys(TWISTS))]]).flat(), calmer = mix([any(['vault', 'hunt']), 'pact', 'luck', ...(run.n + run.sector > 3 && !calm ? [Math.random() < .4 ? 'shop' : 'bench'] : [])]).filter(q => q !== this.type), k = [Math.random() < .6 ? 'fight' : bold[1], bold[0], worn && run.risk < 8 ? 'repair' : Math.random() < .7 && !calm ? calmer[0] : bold[1]]; [...new Set(k)].forEach((q, i) => { this.exits[free[i]] = q; });
    } this.tellAll(true);
  }
  doors() {
    if (this.phase !== 'clear' || this.run.over) return; const up = this.people, on = [0, 0, 0, 0]; for (const e of up) for (let i = 0; i < 4; i++) if (this.exits[i] && Math.abs(e.s.x - GATES[i].x) < GATE + 26 && Math.abs(e.s.y - GATES[i].y) < GATE + 26) { if (this.exits[i] === 'home') { if (up.length === 1) this.end(1); else if (e.conn) e.conn.leave(); else this.run.leave(e); return; } on[i]++; }
    const n = Math.max(...on), i = on.indexOf(n); if (!n) { this.go = 0; return; } const busy = this.crew.filter(e => e.offers.length); if (busy.length && up.length === 1) return; // on your own you have all the time you need
    if (!this.go) this.go = busy.length ? 20 : 6; this.go -= DT; if (n === up.length && !busy.length || this.go <= 0) { for (const e of busy) this.auto(e); this.run.next(this.exits[i], (i + 2) % 4); }
  }

  /* ---------- one tick ---------- */
  step() {
    super.step(); if (this.run.room !== this) return; const A = this.A;
    for (const q of [...this.soon]) if ((q.t -= DT) <= 0) { this.soon.splice(this.soon.indexOf(q), 1); q.f(); }
    for (const e of [...this.ents]) {
      for (const k of ['stun', 'held', 'weak', 'cold', 'frozen']) if (e[k] > 0) e[k] -= DT; if (e.fix && !e.dead) { e.s.x = e.fix.x; e.s.y = e.fix.y; e.fling = e.tow = null; } if (e.T && !e.dead) this.suffer(e); const F = e.fling; if (!F || e.dead) continue; F.t -= DT; const dx = F.x * DT, dy = F.y * DT, c = edge(e.s.x + dx, e.s.y + dy, e.st.r, F.x, F.y, 60) || cast(A, e.s.x, e.s.y, e.s.x + dx, e.s.y + dy, e.st.r * .7);
      const hit = F.crash && this.ents.find(q => q !== e && q.side === e.side && !q.dead && !q.T?.boss && !F.hits.has(q) && far(q.s, e.s) < q.st.r + e.st.r + 4); if (c) { e.fling = null; if (F.slam) { this.ev.push(['slam', r1(e.s.x), r1(e.s.y)]); this.stun(e, .5); this.soft(() => this.hurt(e, F.slam * plain(F.by.up), F.by, 'slam')); } } else { e.s.x += dx; e.s.y += dy; pushOut(A, e.s, e.st.r); if (F.t <= 0) e.fling = null; }
      if (hit) { F.hits.add(hit); this.ev.push(['slam', r1(hit.s.x), r1(hit.s.y)]); this.stun(hit, 1); this.stun(e, 1); this.soft(() => { this.hurt(hit, 26 * plain(F.by.up), F.by, 'slam'); this.hurt(e, 26 * plain(F.by.up), F.by, 'slam'); }); }
    }
    for (const w of [...this.warns]) if ((w.t -= DT) <= 0) { this.warns.splice(this.warns.indexOf(w), 1); this.strike(w.x, w.y, w.r, w.dmg, w.o, w.w); }
    for (const e of this.crew) if (e.down) { const L = this.up.filter(q => far(q.s, e.s) < HELP), near = L.length > 0, slow = L.every(q => q.pal) ? .55 : 1; e.help = Math.max(0, Math.min(1, e.help + (near ? DT * slow : -DT * .5) / REVIVE)); e.carryBar = Math.round(e.help * 100); if (e.help >= 1) { for (const q of this.up) if (q.book && far(q.s, e.s) < HELP) { q.book.k.help = (q.book.k.help || 0) + 1; q.unsaved = true; } this.stand(e, .4); } } else { if (e.wasS && !(e.shield > 0) && e.up.x.discharge) this.pulse(e, 260, 55 * e.up.x.discharge * plain(e.up), 'wave', 580); e.wasS = e.shield > 0; if ((e.frT -= DT) <= 0) e.fr = 0; if (this.phase === 'fight') this.gadgets(e); }
    if (this.phase === 'fight') { if (this.tool) this.use(this.tool); for (const q of this.foes) if (q.mods) fitted(this, q); else if (q.el && !(q.frozen > 0)) this.style(q); }
    this.flames(); this.pits(); this.flow(); if (this.run.room === this) this.tellAll();
  }
  // Whatever stands in the room for you to use
  use(T) {
    const { run } = this, k = tough(run.sector, run.n); if (T.t > 0) { T.t -= DT; if ((T.cd = (T.cd || 0) - DT) <= 0 && T.by) { const q = this.foes.filter(q => !(q.shield > 0) && !cast(this.A, T.x, T.y, q.s.x, q.s.y)).sort((a, b) => far(a.s, T) - far(b.s, T))[0]; if (q && far(q.s, T) < 560) { T.cd = .13; this.dart(T.by, T.x, T.y, Math.atan2(q.s.y + q.s.vy * .2 - T.y, q.s.x + q.s.vx * .2 - T.x) + rand(-.05, .05), 11 * k, 'turret'); } } return; }
    if (T.p >= 1) return; const L = this.up.filter(e => far(e.s, T) < REACH); T.p = Math.max(0, Math.min(1, T.p + (L.length ? DT / .9 : -DT))); if (T.p < 1) return; const e = L[0] || this.up[0]; this.ev.push(['tool', T.k, T.x, T.y]); T.by = e;
    if (T.k === 'turret') T.t = 20; if (T.k === 'medic') for (const q of this.up) { q.hp = Math.min(q.max, q.hp + q.max / 3); this.ev.push(['fix', q.id]); } if (T.k === 'freezer') for (const q of this.foes) { q.cold = 5; if (!q.T.boss && !q.fix) { q.frozen = 3; q.fling = null; } }
    if (T.k === 'button') for (let i = 0; i < 12; i++) this.later(.5 + i * .13, () => { const q = any(this.foes), p = q ? { x: q.s.x + q.s.vx * .5, y: q.s.y + q.s.vy * .5 } : { x: rand(80, W - 80), y: rand(80, H - 80) }; this.ev.push(['raid', r1(p.x), r1(p.y)]); this.later(.55, () => this.bang(p.x, p.y, 105, 70 * k, e)); });
  }
  // What makes an elite special while it lives
  style(q) {
    const { K, s } = q; if (!K) return; q.kt = (q.kt ?? 1.5) - DT; if (K.heals) q.hp = Math.min(q.max, q.hp + q.max * .022 * DT); if (q.kt > 0) return;
    if (K.fire) { q.kt = .45; this.patch(s.x, s.y, 34, q.hit * .7, null, 2.6); } else if (K.volt) { q.kt = 3.4; for (let i = 0; i < 6; i++) this.unsafe(s.x + Math.cos(i * 1.047) * 96, s.y + Math.sin(i * 1.047) * 96, 46, 1, q, Math.max(6, q.hit * .8), 'volt'); } else if (K.calls) { q.kt = 5; for (const a of [-1, 1]) this.hatch('crawler', s.x + Math.cos(s.h + a * 2) * 34, s.y + Math.sin(s.h + a * 2) * 34); this.ev.push(['hatch', r1(s.x), r1(s.y)]); }
  }
  snap() { this.bangs = 0; for (const [id, m] of this.dm) this.ev.push(['d', id, m[0], Math.max(1, Math.round(m[1])), m[2]]); this.dm.clear(); super.snap(); }
  gone(e) { e.inq.length = 0; if (e.side === 'crew') { e.s.vx = e.s.vy = 0; return; } e.dead -= DT; if (e.dead <= 0) this.remove(e, true); }
  stand(e, part) { e.down = false; e.dead = 0; e.help = 0; e.hp = Math.max(1, Math.round(e.max * part)); e.sh = 0; e.prot = 2; e.btn = 0; e.room?.ev.push(['fix', e.id]); }
  later(t, f) { this.soon.push({ t, f }); }
  soft(f) { const was = this.quiet; this.quiet = true; f(); this.quiet = was; } // damage that must not set off anything else
  arms(e) {
    if (e.side !== 'crew') return; const D = this.D(e, e.w); e.heat = warm(e.heat, !!D.rev && !!(e.btn & FIRE) && e.rl <= 0, DT); super.arms(e); if (e.cd === D.cd && e.w in e.W) { e.cd = pace(D, e.heat) / (1 + e.fr); e.over = Math.max(1, DT / e.cd); } // over: faster than one shot a tick becomes harder hits
  }
  drive(e) { return e.pal ? mate(this, e) : think(this, e); }

  /* ---------- weapons ---------- */
  fire(e, id, D, dmg) {
    const { x, y, h } = e.s; dmg *= e.over || 1;
    if (D.kind === 'blade') { if (this.shots.some(b => b.blade && b.o === e)) { e.cd = .05; return; } const n = D.n || 1; for (let i = 0; i < n; i++) { const a = n > 1 ? h + D.fan * (i / (n - 1) - .5) : h, k = this.nid++; this.ev.push(['f', k, e.id, 'saw', r1(x), r1(y), r3(a)]); this.shots.push({ id: k, o: e, w: 'saw', blade: true, x, y, vx: Math.cos(a) * D.speed, vy: Math.sin(a) * D.speed, left: D.range, r: D.r, dmg, cuts: new Map() }); } return; }
    const P = e.P, D0 = WEAPONS[id];
    if (P.top_flame && id === 'flame' && this.tick - (e.fb || 0) > 26) { e.fb = this.tick; for (const a of [h - .16, h + .16]) { const k = this.nid++, A = AMMO.fireball; this.ev.push(['f', k, e.id, 'fireball', r1(x), r1(y), r3(a)]); this.shots.push({ id: k, o: e, w: 'flame', x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg: dmg * 6, splash: 84 * (1 + .18 * (e.up.x.wide || 0)), quiet: true, T: { patch: 58, burn: 16 } }); } }
    if (P.top_shotgun && id === 'shotgun') this.scatter(e, 'pellet', x, y, 24, { dmg: dmg * 1.3, w: 'shotgun' });
    if (P.top_arc && id === 'arc' && this.tick - (e.ts || 0) > 19) { e.ts = this.tick; for (const q of mix(this.foes).slice(0, 5)) { this.ev.push(['sky', q.id]); this.soft(() => this.hurt(q, dmg * 2.2, e, 'zap')); } }
    if (P.top_rocket && id === 'rocket' && (e.rk = (e.rk || 0) + 1) % 3 === 0) { const c = Math.cos(h), s = Math.sin(h), px = x, py = y; for (let i = 0; i < 14; i++) { const X = px + c * (110 + i * 72), Y = py + s * (110 + i * 72); if (X < 0 || Y < 0 || X > W || Y > H) break; this.later(.1 + i * .06, () => this.blast(X, Y, 88 * (1 + .18 * (e.up.x.wide || 0)), D0.dmg * 1.3 * plain(e.up), e, 'boom2')); } }
    if (P.top_harpoon && id === 'harpoon') for (const q of this.foes.filter(q => !(q.shield > 0)).sort((a, b) => far(a.s, e.s) - far(b.s, e.s)).slice(0, 6)) { const a = Math.atan2(q.s.y - y, q.s.x - x), k = this.nid++, A = AMMO.spear; this.ev.push(['f', k, e.id, 'spear', r1(x), r1(y), r3(a)]); this.shots.push({ id: k, o: e, w: 'harpoon', x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg, drag: 1, hits: new Set(), T: { ...D, leap: false } }); }
    if (D.kind === 'arc') return this.lightning(e, D, dmg);
    if (D.kind === 'shock') { for (let i = 0; i <= (D.echo || 0); i++) this.later(i * .3, () => !e.down && this.pulse(e, D.range, dmg, 'shock', 460, false)); return; }
    if (e.P.thunder && id === 'shotgun') this.pulse(e, e.W.shock.range * .75, e.W.shock.dmg * .4, 'shock', 240); if (e.P.lance && id === 'laser' && (e.nl = (e.nl || 0) + 1) % 5 === 0) this.beam(e, 'lance', h, e.W.rail.dmg * .9, 'rail'); if (e.P.tracer && id === 'gun' && (e.nq = (e.nq || 0) + 1) % 8 === 0) this.beam(e, 'ray', h, e.W.laser.dmg * 1.2, 'laser');
    if (D.kind === 'mine') return this.sow(e, D, dmg, D.n || 1);
    if (D.kind !== 'shot') return super.fire(e, id, D, dmg);
    const n = this.shots.length; super.fire(e, id, D, dmg); const boom = D.boom && ++e.nb % D.boom === 0;
    for (const b of this.shots.slice(n)) {
      b.T = D; if (D.hop) { b.hop = D.hop; b.seek2 = D.seek; } if (D.push) b.push = D.push / (D.n * .55); if (!D.splash && !D.fuse && D.cd < .3) b.quiet = true;
      if (D.drag) { b.drag = D.drag; b.hits = new Set(); } else if (D.pierce || D.shard || D.storm) { b.pierce = D.pierce || 0; b.hits = new Set(); if (D.storm) b.zt = .1; } if (boom) { b.splash = 62 * (1 + .18 * (e.up.x.wide || 0)); b.dmg = dmg * 4.5; b.w = 'boom'; } if (e.P.belt && id === 'gatling' && (e.nt = (e.nt || 0) + 1) % 15 === 0) { b.splash = e.W.cannon.splash * .85; b.dmg = e.W.cannon.dmg * .8; b.w = 'cannon'; } if (D.home) { b.seek = true; b.sp = D.speed; b.turn = D.home; b.off = Math.floor(rand(0, 8)); }
    }
  }
  lob(e, D, dmg, c) { const h = e.s.h, n = D.n || 1, k = this.shots.length; for (let i = 0; i < n; i++) { if (n > 1) e.s.h = h + D.fan * (i / (n - 1) - .5); super.lob(e, D, dmg, c); } e.s.h = h; for (const b of this.shots.slice(k)) b.T = D; }
  // Several pieces flying apart from one point.
  scatter(o, kind, x, y, n, { a0 = Math.random() * 6.28, dmg, w = kind, splash = 0, far = 0, T = null, gen = 1, skip = null } = {}) {
    const A = AMMO[kind], id = this.nid++; this.ev.push(['burst', id, o.id, kind, r1(x), r1(y), r3(a0), n, Math.round(far)]);
    for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; this.shots.push({ id: id + '.' + i, o, w, k: kind, x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: far || A.range, r: A.r, dmg, splash, lob: !!far, T, gen, quiet: true, hits: skip ? new Set([skip]) : null, pierce: 0 }); }
  }
  beam(e, kind, a, dmg, w) { const A = AMMO[kind], id = this.nid++, x = e.s.x, y = e.s.y; this.ev.push(['f', id, e.id, kind, r1(x), r1(y), r3(a)]); this.shots.push({ id, o: e, w, x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg, pierce: 99, hits: new Set(), quiet: true }); }
  dart(e, x, y, a, dmg, w, skip) { const id = this.nid++, A = AMMO.drone; this.ev.push(['f', id, e.id, 'drone', r1(x), r1(y), r3(a)]); this.shots.push({ id, o: e, w, quiet: true, x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg, ...(skip && { hits: new Set([skip]), pierce: 0 }) }); }
  shell(e, kind, a, dmg) { const A = AMMO[kind], id = this.nid++, r = e.st.r + 12, x = e.s.x + Math.cos(e.s.h) * r, y = e.s.y + Math.sin(e.s.h) * r; if (cast(this.A, e.s.x, e.s.y, x, y)) return; this.ev.push(['f', id, e.id, kind, r1(x), r1(y), r3(a)]); this.shots.push({ id, o: e, w: kind, x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg }); }
  missile(e, x, y, a, dmg) { const A = AMMO.missile, id = this.nid++; this.ev.push(['f', id, e.id, 'missile', r1(x), r1(y), r3(a)]); this.shots.push({ id, o: e, w: 'missile', x, y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg, splash: 56 * (1 + .18 * (e.up.x.wide || 0)), seek: true, sp: A.speed, turn: 5, off: Math.floor(rand(0, 8)) }); }
  // Lightning: the first enemy in front of you, then from one to the next.
  lightning(e, D, dmg) {
    const F = this.front(e, D.range, D.cone), first = D.all ? F.slice(0, 14) : F.slice(0, 1), ids = [], seen = new Set(first); for (const q of first) { ids.push(q.id); this.hurt(q, dmg, e, 'arc'); }
    let q = first[0], k = D.full ? 1 : D.jump ? .8 : .5, v = dmg; for (let i = 0; q?.s && i < (D.jump || 1); i++) { let b = null, bd = D.jump ? 190 : 130; for (const o of this.foes) if (!seen.has(o)) { const d = far(o.s, q.s); if (d < bd) { bd = d; b = o; } } if (!b) break; v *= k; seen.add(b); ids.push(b.id); this.hurt(b, v, e, 'arc'); q = b; } this.ev.push(['arcs', e.id, D.all ? 1 : 0, ...ids]); if (e.P.grid && this.tick - (e.gz || 0) > 8) { e.gz = this.tick; for (const c of this.coils) if (c.o === e) this.zap(c, 3, dmg * 1.1, e, null, 260); }
  }
  zap(from, n, dmg, by, skip = null, r = 230) { // lightning from one point to the enemies nearest to it
    const L = this.foes.filter(q => q !== skip).map(q => [far(q.s, from), q]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0]).slice(0, n); if (!L.length) return; this.ev.push(['bolt', r1(from.x), r1(from.y), ...L.map(q => q[1].id)]); this.soft(() => { for (const [, q] of L) this.hurt(q, dmg, by, 'zap'); });
  }
  pulse(e, range, dmg, w, push, soft = true) { this.ev.push(['w', e.id, Math.round(range)]); const f = () => { for (const q of this.foes) { const d = far(q.s, e.s) || 1; if (d > range + q.st.r) continue; this.hurt(q, dmg, e, w); if (!q.dead && !q.T.boss && !q.fix) { const k = push * (1 - .4 * d / range); q.fling = { x: (q.s.x - e.s.x) / d * k, y: (q.s.y - e.s.y) / d * k, t: .26, by: e, hits: new Set() }; q.tow = null; } } for (const c of [...this.crates]) if (far(c, e.s) < range) this.hurt(c, dmg, e, w); }; soft ? this.soft(f) : f(); this.pop(e.s.x, e.s.y, range, dmg, e); }
  // A shockwave from a point on the floor.
  surge(x, y, range, dmg, by, push = 380) { this.ev.push(['x', r1(x), r1(y), Math.round(range), 'shock']); this.soft(() => { for (const q of this.foes) { const d = far(q.s, { x, y }) || 1; if (d > range + q.st.r) continue; this.hurt(q, dmg, by, 'shock'); if (!q.dead && !q.T.boss && !q.fix) { q.fling = { x: (q.s.x - x) / d * push, y: (q.s.y - y) / d * push, t: .24, by, hits: new Set() }; q.tow = null; } } }); }
  lay(o, x, y, n) { const D = o.W.mine; for (let i = 0; i < n; i++) { const own = this.mines.filter(q => q.o === o); if (own.length >= Math.max(14, D.most || 6)) this.unmine(own[0]); const a = Math.random() * 6.28, p = { x: x + Math.cos(a) * 26, y: y + Math.sin(a) * 26 }; pushOut(this.A, p, 10); const m = { id: this.nid++, x: r1(p.x), y: r1(p.y), o, dmg: D.dmg, t: 0, T: D, splash: D.splash }; this.mines.push(m); this.ev.push(['m', m.id, m.x, m.y, o.id]); } }
  sow(e, D, dmg, n) { for (let i = 0; i < n; i++) { const own = this.mines.filter(q => q.o === e); if (own.length >= (D.most || 6)) this.unmine(own[0]); const a = e.s.h + Math.PI + (n > 1 ? (i / (n - 1) - .5) * 2.6 : 0), p = { x: e.s.x + Math.cos(a) * (e.st.r + 14 + (n > 2 ? 16 : 0)), y: e.s.y + Math.sin(a) * (e.st.r + 14 + (n > 2 ? 16 : 0)) }; pushOut(this.A, p, 10); const m = { id: this.nid++, x: r1(p.x), y: r1(p.y), o: e, dmg, t: 0, T: D, splash: D.splash }; this.mines.push(m); this.ev.push(['m', m.id, m.x, m.y, e.id]); } }
  boom() {
    for (const m of [...this.mines]) {
      m.t += DT; if (m.t > 60 || !this.ents.includes(m.o)) { this.unmine(m); continue; }
      if (m.o.P?.alt_mine && m.t > .5 && !m.set) { if (this.tick % 10 === m.id % 10 || !m.prey || m.prey.dead) m.prey = this.foes.filter(q => far(q.s, m) < 460).sort((a, b) => far(a.s, m) - far(b.s, m))[0]; const q = m.prey, d = q && far(q.s, m); if (q && d > 6) { m.x += (q.s.x - m.x) / d * 165 * DT; m.y += (q.s.y - m.y) / d * 165 * DT; pushOut(this.A, m, 8); if (this.tick % 4 === m.id % 4) this.ev.push(['mv', m.id, Math.round(m.x), Math.round(m.y)]); } } if (m.set) { if ((m.set -= DT) > 0) continue; } else { if (m.t < .6 || !this.foes.some(e => far(e.s, m) < e.st.r + 24)) continue; if (m.T.gulp) { m.set = .4; this.gulp(m.x, m.y, m.T.gulp); continue; } }
      this.unmine(m); this.blast(m.x, m.y, m.splash, m.dmg, m.o, 'mine'); this.landed({ T: m.T, o: m.o, dmg: m.dmg, splash: m.splash, w: 'mine' }, m.x, m.y, null); if (m.o.P?.after) this.surge(m.x, m.y, m.o.W.shock.range * .8, m.o.W.shock.dmg * .6, m.o);
    }
  }
  coiling() {
    for (const c of [...this.coils]) {
      const D = this.D(c.o, 'coil'); c.t -= DT; c.cd -= DT; if (c.t <= 0 || c.o.room !== this || !c.o.up.w.coil) { this.uncoil(c); continue; } if (this.phase !== 'fight') continue;
      if (D.mend && this.tick % 10 === 0) for (const e of this.up) if ((e === c.o || D.mend > 4) && far(e.s, c) < 115 && e.hp < e.max) { e.hp = Math.min(e.max, e.hp + D.mend / 4); if (this.tick % 40 === 0) this.ev.push(['mend', c.id, e.id]); }
      if (D.rack && (c.rk = (c.rk || 1) - DT) <= 0 && this.foes.length) { c.rk = 2.6; this.missile(c.o, c.x, c.y, rand(0, 6.28), 24 * plain(c.o.up)); } if (c.cd > 0) continue;
      const L = this.foes.map(q => [far(q.s, c), q]).filter(([d, q]) => d < D.range + q.st.r && !cast(this.A, c.x, c.y, q.s.x, q.s.y)).sort((a, b) => a[0] - b[0]).slice(0, D.arcs || 1); if (!L.length) continue; c.cd = D.every; for (const [, q] of L) { this.ev.push(['zap', c.id, q.id]); this.hurt(q, c.dmg, c.o, 'coil'); }
    }
    if (this.tick % 10 === 0) for (const e of this.up) if (e.W.coil?.link) { const L = this.coils.filter(c => c.o === e); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, n = dx * dx + dy * dy; if (n > 480 * 480) continue; for (const q of this.foes) { const u = Math.max(0, Math.min(1, ((q.s.x - a.x) * dx + (q.s.y - a.y) * dy) / n)); if (Math.hypot(a.x + dx * u - q.s.x, a.y + dy * u - q.s.y) < q.st.r + 9) this.hurt(q, a.dmg * .8, e, 'coil'); } } }
  }
  fly() { super.fly(); for (const b of this.shots) if (b.zt !== undefined && (b.zt -= DT) <= 0) { b.zt = .22; this.zap(b, b.T.storm, b.dmg * .42, b.o, null, 165); } }
  // What happens where a shot, grenade, bomb or mine has done its damage.
  landed(b, x, y, hit) {
    const D = b.T, o = b.o; if (!D || o.room !== this || this.run.over) return; if (b.gen) { if (b.gen === 1 && D.bits2 && b.k !== 'shard') this.scatter(o, b.k, x, y, D.bits2, { dmg: b.dmg * .55, w: b.w, splash: b.splash * .85, far: b.k === 'bit' ? 60 : 0, T: D, gen: 2 }); return; } if ((b.done = (b.done || 0) + 1) > 4) return;
    const P = o.P; if (b.done === 1) {
      if (P.top_cannon && b.w === 'cannon' && b.lob) for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.random(), d = 50 + 60 * (i % 3) / 2; this.later(.12 + i * .09, () => this.blast(x + Math.cos(a) * d, y + Math.sin(a) * d, D.splash * .9, b.dmg * .55, o, 'boom2')); }
      if (P.top_sticky && b.w === 'sticky' && !b.sick) this.foes.filter(q => far(q.s, { x, y }) < D.splash * 1.4 + q.st.r).slice(0, 9).forEach((q, i) => this.stick({ id: this.nid++, o, w: 'sticky', dmg: b.dmg * .8, splash: b.splash, fuse: .5 + i * .07, T: null }, q.s.x, q.s.y, q));
      if (P.bombs && b.w === 'rocket') this.foes.filter(q => far(q.s, { x, y }) < 200).sort((p, q) => far(p.s, { x, y }) - far(q.s, { x, y })).slice(0, 2).forEach((q, i) => this.stick({ id: this.nid++, o, w: 'sticky', dmg: o.W.sticky.dmg * .7, splash: o.W.sticky.splash, fuse: .8 + i * .2, T: null }, q.s.x, q.s.y, q));
      if (P.layer && b.w === 'cannon' && b.lob) this.lay(o, x, y, 2); if (P.ball && b.w === 'plasma') this.zap({ x, y }, 8, o.W.arc.dmg * 2.2, o, null, 300); if (P.ringfire && b.w === 'rocket') for (let i = 0; i < 5; i++) this.patch(x + Math.cos(i * 1.257) * 66, y + Math.sin(i * 1.257) * 66, 40, 13, o);
      if (P.gravity && b.w === 'sticky') { this.gulp(x, y, 210); this.later(.32, () => this.blast(x, y, D.splash * 1.25, b.dmg * .8, o, 'sticky')); }
    }
    if (D.bits) { const k = b.lob ? 'bit' : 'ball'; this.scatter(o, k, x, y, D.bits, { dmg: b.dmg * .42, w: b.w, splash: D.splash * .62, far: k === 'bit' ? 88 : 0, T: D, gen: 1 }); }
    if (D.shard) this.scatter(o, 'shard', x, y, D.shard, { dmg: b.dmg * .3 / b.done, w: b.w, splash: D.shardBoom ? 46 * (1 + .18 * (o.up.x.wide || 0)) : 0, T: D, gen: 1, skip: hit?.M ? hit : null });
    if (D.patch) this.patch(x, y, D.patch, D.burn * 1.3, o); if (D.echo && D.kind !== 'shock') for (let i = 1; i <= D.echo; i++) this.later(.24 * i, () => this.blast(x, y, D.splash * (1 + .14 * i), b.dmg * .75, o, b.w));
    if (D.hole) { this.holes.push({ x, y, r: D.gulp, t: 1.7, o, dmg: b.dmg * 1.4, splash: D.splash * 1.35 }); this.ev.push(['hole', r1(x), r1(y), D.gulp, 1.7]); } else if (D.gulp && D.kind !== 'mine') this.gulp(x, y, D.gulp);
  }
  gulp(x, y, r) { this.ev.push(['gulp', r1(x), r1(y), Math.round(r)]); for (const q of this.foes) { const d = far(q.s, { x, y }); if (d > r + q.st.r || q.T.boss || q.fix || d < 20) continue; const k = Math.min(620, d / .28); q.fling = { x: (x - q.s.x) / d * k, y: (y - q.s.y) / d * k, t: .26, hits: new Set() }; } }
  pits() { for (const p of [...this.holes]) { p.t -= DT; for (const q of this.foes) { const d = far(q.s, p); if (d < p.r + q.st.r && d > 8 && !q.T.boss && !q.fix) { const k = Math.min(d, 330 * DT * (1.25 - d / (p.r + 60))); q.s.x += (p.x - q.s.x) / d * k; q.s.y += (p.y - q.s.y) / d * k; pushOut(this.A, q.s, q.st.r); } } if (p.t <= 0) { this.holes.splice(this.holes.indexOf(p), 1); this.blast(p.x, p.y, p.splash, p.dmg, p.o, 'plasma'); } } }
  patch(x, y, r, dps, o, bad = 0) { const L = this.fires.filter(f => !f.bad === !bad); if (L.length > (bad ? 70 : 26)) this.fires.splice(this.fires.indexOf(L[0]), 1); const f = { id: this.nid++, x, y, r, t: bad || (r > 80 ? 6 : 4), dps, o, bad: !!bad, cd: .2 }; this.fires.push(f); this.ev.push(['patch', f.id, r1(x), r1(y), Math.round(r), f.t, bad ? 1 : 0]); } // bad: burns players for this many seconds
  flames() { for (const f of [...this.fires]) { if ((f.t -= DT) <= 0) { this.fires.splice(this.fires.indexOf(f), 1); continue; } if ((f.cd -= DT) > 0) continue; f.cd = .3; if (f.bad) { for (const q of this.up) if (far(q.s, f) < f.r + 4 && this.tick - (q.hot || 0) > 10) { q.hot = this.tick; this.hurt(q, f.dps, null, 'burn'); } continue; } this.soft(() => { for (const q of this.foes) if (far(q.s, f) < f.r + 6) { this.hurt(q, f.dps * .3 * plain(f.o.up), f.o, 'burn'); this.ignite(q, f.dps * .5, f.o); } }); } }
  // A blade flies out, turns round and comes back to its owner. It passes through mechs and stops at walls.
  blade(b) {
    const o = b.o, S = Math.hypot(b.vx, b.vy); if (o.dead || o.room !== this) { this.ev.push(['h', b.id, r1(b.x), r1(b.y), 0]); return false; }
    if (b.back) { const dx = o.s.x - b.x, dy = o.s.y - b.y, d = Math.hypot(dx, dy) || 1; b.back += DT; if (d < 34 || b.back > 3) { this.ev.push(['h', b.id, r1(b.x), r1(b.y), 0]); return false; } b.vx = dx / d * S; b.vy = dy / d * S; }
    const nx = b.x + b.vx * DT, ny = b.y + b.vy * DT; if (!b.back) { b.left -= S * DT; const c = cast(this.A, b.x, b.y, nx, ny, 6); if (c || b.left <= 0) { if (c?.o) this.chip(c.o, b.dmg, o); b.back = DT; return true; } } b.x = nx; b.y = ny;
    for (const q of this.things()) if (q !== o && !q.dead && !q.gone && !this.mates(o, q) && Math.hypot(q.s.x - b.x, q.s.y - b.y) < q.st.r + b.r && this.tick - (b.cuts.get(q) ?? -99) > 9) { b.cuts.set(q, this.tick); this.hurt(q, b.dmg, o, 'saw'); } return true;
  }
  hop(b, c, x, y) { // a bullet bounces off a wall, and with the last upgrade it turns towards an enemy
    if (c.o?.k === 'barrels') { this.chip(c.o, b.dmg, b.o); this.ev.push(['h', b.id, r1(x), r1(y), 0]); return false; }
    b.hop--; b.x = x - Math.sign(b.vx) * 2; b.y = y - Math.sign(b.vy) * 2; bounce(b, c.o); b.left = Math.max(b.left, 300); const S = Math.hypot(b.vx, b.vy); if (b.hits) b.hits.clear();
    if (b.seek2) { b.dmg *= 1.25; const q = this.foes.map(q => [far(q.s, b), q]).filter(([d, q]) => d < 520 && !cast(this.A, b.x, b.y, q.s.x, q.s.y)).sort((p, q) => p[0] - q[0])[0]?.[1]; if (q) { const a = Math.atan2(q.s.y - b.y, q.s.x - b.x); b.vx = Math.cos(a) * S; b.vy = Math.sin(a) * S; } }
    if (b.seek2 || !b.quiet) this.ev.push(['turn', b.id, r1(b.x), r1(b.y), r3(Math.atan2(b.vy, b.vx))]); return true;
  }
  spear(b, q, x, y) { // a shot that can go through one enemy and into the next
    const D = b.T || {}, o = b.o; b.hits.add(q);
    if (b.drag === undefined) {
      const go = q.M && b.pierce-- > 0; if (b.splash && !D.storm && !D.pierce) this.blast(x, y, b.splash, b.dmg, o, b.w, q); else { this.hurt(q, b.dmg, o, b.w); if (b.splash && !D.storm) this.blast(x, y, b.splash, b.dmg * .35, o, b.w, null, q); } if (D.grow && !b.gen) b.dmg *= D.grow; if (!D.storm || !go) { if (D.storm) this.blast(x, y, b.splash, b.dmg, o, b.w, q); this.landed(b, x, y, q); } if (go) { b.x = x; b.y = y; return true; }
    } else {
      b.drag--; const wet = o.P.pit && this.pools.some(p => p.o === o && far(q.s, p) < p.r); this.hurt(q, b.dmg * (wet ? 2 : 1), o, 'harpoon'); if (o.P.pit && b.hits.size === 1) this.pour(o, q.s.x, q.s.y, 1); if (q.M && !q.dead && !o.dead && o.room === this) { if (D.weak) q.weak = Math.max(q.weak || 0, D.weak);
        if (D.leap) { if (!o.tow) { o.tow = { o: q, t: 1.1, leap: true }; o.prot = .3; this.ev.push(['tow', q.id, o.id, 1]); } b.drag = 0; } else if (!q.T?.boss && !q.fix) { q.tow = { o, t: D.pull }; q.fling = null; this.ev.push(['tow', o.id, q.id, 1]); } }
      if (b.drag > 0 && q.M) { b.x = x; b.y = y; return true; }
    } this.ev.push(['h', b.id, r1(x), r1(y), q.id]); return false;
  }
  haul(e) { const T = e.tow; super.haul(e); if (e.T && !e.tow && !e.dead && T.o.P?.hook && far(e.s, T.o.s) < e.st.r + T.o.st.r + 34) { this.ev.push(['slam', r1(e.s.x), r1(e.s.y)]); this.hurt(e, T.o.W.saw.dmg * 9, T.o, 'saw'); } if (T.leap && !e.tow && !e.dead) { const D = e.W.harpoon, S = e.W.saw || { dmg: WEAPONS.saw.dmg }; this.ev.push(['land', e.id]); e.prot = Math.max(e.prot, .35); for (const q of this.foes) if (far(q.s, e.s) < 115 + q.st.r) { this.hurt(q, D.dmg * 2.4 + S.dmg * 2, e, 'harpoon'); if (!q.dead) this.stun(q, .8); } } }
  puddle(b) { this.pour(b.o, b.x, b.y, 1, b.dmg); }
  pour(o, x, y, k, dmg = 0) {
    const D = this.D(o, 'tar'), trail = k < 1, own = this.pools.filter(p => p.o === o && !!p.trail === trail); if (own.length >= (trail ? 9 : D.most)) this.dry(own[0]); const at = { x, y }; pushOut(this.A, at, 22); const p = { id: this.nid++, x: r1(at.x), y: r1(at.y), r: D.pool * k, by: -1, o, trail, t: trail ? 5 : D.time, cd: 0, lit: null, burn: 0, sting: D.sting, set: D.set ? 1.3 : 0 }; this.pools.push(p); this.ev.push(['pool', p.id, p.x, p.y, r1(p.r), -1]);
    if (dmg) for (const q of this.foes) if (far(q.s, p) < p.r) this.hurt(q, dmg, o, 'tar'); if (D.lit) { p.lit = o; p.burn = 30 * plain(o.up); this.ev.push(['lit', p.id]); }
  }
  burning() {
    this.soft(() => super.burning());
    for (const p of [...this.pools]) {
      if (p.sting && !p.lit && (p.st = (p.st || 0) - DT) <= 0) { p.st = .4; this.soft(() => { for (const q of this.foes) if (far(q.s, p) < p.r + 6) this.hurt(q, p.sting * .4 * plain(p.o.up), p.o, 'tar'); }); }
      if (p.set > 0 && (p.set -= DT) <= 0) { p.set = 0; p.hard = true; p.t = Math.min(p.t, 7); this.ev.push(['hard', p.id]); } if (p.hard) for (const q of this.foes) if (!p.got?.has(q) && far(q.s, p) < p.r) { (p.got ||= new Set()).add(q); q.held = q.T.boss ? .8 : 4; q.weak = Math.max(q.weak || 0, 4); q.fling = null; this.ev.push(['stuck', q.id, r1(q.held)]); }
    }
  }

  /* ---------- upgrades that work by themselves ---------- */
  // One grenade from the shoulder mortar, into the thickest crowd or on to one enemy.
  toss(e, q, dmg) { const x = r1(q.s.x + q.s.vx * .55), y = r1(q.s.y + q.s.vy * .55); this.ev.push(['toss', e.id, x, y, .65]); this.later(.65, () => this.bang(x, y, 84, dmg, e)); }
  gadgets(e) {
    const v0 = Math.hypot(e.s.vx, e.s.vy); e.still = v0 < 14 ? (e.still || 0) + DT : 0; e.walked = (e.walked || 0) + v0 * DT;
    const x = e.up.x, k = plain(e.up), W_ = e.W, fast = 1.12 ** (x.rate || 0), foes = this.foes, tick = (n, t) => { if ((e[n] = (e[n] ?? t) - DT) > 0) return false; e[n] = t; return true; }; if (e.shield > 0 || !foes.length) return;
    const N = (x.blades || 0) + (W_.saw?.auto ? 3 : 0); if (N && tick('gB', .2)) { const R = 88 * (x.grinder ? 1.35 : 1), v = Math.min(4, N * .42) * 12 * (x.grinder ? 3 : 1) * might(e.up) * (1 + .03 * steps(e.up)); this.soft(() => { for (const q of foes) if (!q.dead && far(q.s, e.s) < R + q.st.r) this.hurt(q, v, e, 'blades'); }); for (const c of [...this.crates]) if (far(c, e.s) < R + c.r) this.hurt(c, v, e, 'blades'); }
    if (e.P.top_saw && tick('gW', .2)) this.soft(() => { const v = W_.saw.dmg * 3.2; for (const q of foes) { const d = far(q.s, e.s); if (!q.dead && d > 128 - q.st.r && d < 212 + q.st.r) this.hurt(q, v, e, 'saw'); } });
    if (e.P.top_plasma && tick('gP', .2)) { const a = this.tick * DT * 1.7, p = { x: e.s.x + Math.cos(a) * 150, y: e.s.y + Math.sin(a) * 150 }; this.soft(() => { for (const q of foes) if (!q.dead && far(q.s, p) < 78 + q.st.r) { this.hurt(q, W_.plasma.dmg * .4, e, 'plasma'); if (!q.dead) this.ignite(q, 10, e); } }); }
    if (e.P.top_coil && tick('gC', .45)) this.zap(e.s, 6, W_.coil.dmg * 1.1, e, null, 290);
    if (e.P.top_tar && tick('gV', 2)) for (const p of this.pools.filter(p => p.o === e).slice(-8)) this.later(rand(0, .3), () => { this.blast(p.x, p.y, p.r, 26 * k, e, 'boom2'); this.scatter(e, 'bit', p.x, p.y, 4, { dmg: 16 * k, w: 'tar', splash: 58, far: 120, T: { patch: 40, burn: 12 } }); });
    if (x.drone && tick('gD', .5 / fast)) for (let i = 0; i < x.drone; i++) { const a = this.tick * DT * 1.3 + i / x.drone * 6.283, p = { x: e.s.x + Math.cos(a) * 56, y: e.s.y + Math.sin(a) * 56 }, L = foes.filter(q => !q.dead && !(q.shield > 0)).map(q => [far(q.s, p), q]).sort((a, b) => a[0] - b[0]), q = L.slice(0, 5).find(([d, q]) => d < 400 && !cast(this.A, p.x, p.y, q.s.x, q.s.y))?.[1]; if (q) this.dart(e, p.x, p.y, Math.atan2(q.s.y + q.s.vy * .1 - p.y, q.s.x + q.s.vx * .1 - p.x), 7 * k, 'drone'); }
    if (e.P.both) for (const id of ['gun', 'gatling']) if (id !== e.w && tick('g_' + id, .16 / fast)) { const D = W_[id], q = foes.filter(q => !q.dead && !(q.shield > 0) && far(q.s, e.s) < 430).sort((a, b) => far(a.s, e.s) - far(b.s, e.s)).slice(0, 5).find(q => !cast(this.A, e.s.x, e.s.y, q.s.x, q.s.y)); if (q) this.dart(e, e.s.x, e.s.y, Math.atan2(q.s.y + q.s.vy * .15 - e.s.y, q.s.x + q.s.vx * .15 - e.s.x) + rand(-.05, .05), D.dmg * (D.n || 1) * Math.max(1, .1 / D.cd), id); }
    if (e.s.boost > 0) { if (x.trail && tick('gF', .14)) this.patch(e.s.x, e.s.y, 38, 16, e); if (x.bull) for (const q of foes) if (!q.dead && far(q.s, e.s) < e.st.r + q.st.r + 12 && this.tick - (q.ran || -99) > 16) { q.ran = this.tick; this.ev.push(['slam', r1(q.s.x), r1(q.s.y)]); this.soft(() => this.hurt(q, 38 * x.bull * k, e, 'slam')); if (!q.dead && !q.T.boss && !q.fix) { const a = Math.atan2(q.s.y - e.s.y, q.s.x - e.s.x); q.fling = { x: Math.cos(a) * 520, y: Math.sin(a) * 520, t: .28, by: e, hits: new Set() }; } } }
    const M = (x.rack || 0); if (M && tick('gM', 4 / fast)) for (let i = 0; i < M; i++) this.missile(e, e.s.x, e.s.y, e.s.h + Math.PI / 2 * (i % 2 ? 1 : -1) + rand(-.4, .4), 26 * k); if (x.airforce && x.drone && tick('gA', 3 / fast)) for (let i = 0; i < x.drone; i++) { const a = this.tick * DT * 1.3 + i / x.drone * 6.283; this.missile(e, e.s.x + Math.cos(a) * 56, e.s.y + Math.sin(a) * 56, a, 20 * k); }
    if (x.mortar && tick('gR', 3 / fast)) { const L = foes.filter(q => !(q.shield > 0) && far(q.s, e.s) < 640), n = q => L.filter(o => far(o.s, q.s) < 90).length, S = L.map(q => [n(q), q]).sort((a, b) => b[0] - a[0]).map(q => q[1]); if (S.length) for (let i = 0; i < x.mortar + (x.battery ? 5 : 0); i++) { const q = i < x.mortar ? S[0] : S[(i * 3) % S.length]; this.later(i * .09, () => { if (!q.dead) this.toss(e, q, 30 * k); }); } }
    if (x.static && e.walked > 460 - 90 * x.static) { e.walked = 0; if (x.dynamo) { const L = foes.filter(q => !(q.shield > 0) && far(q.s, e.s) < 400).sort((a, b) => far(a.s, e.s) - far(b.s, e.s)).slice(0, 10); this.zap(e.s, 10, 46 * k, e, null, 400); for (const q of L) if (!q.dead) this.stun(q, .8); } else this.zap(e.s, 2 + x.static, 20 * k, e, null, 300); }
    if (x.storm && tick('gS', 1)) this.zap(e.s, 6, 20 * k, e, null, 460); if (W_.shock?.auto && tick('gH', 2)) this.pulse(e, W_.shock.range, W_.shock.dmg * .8, 'shock', 300, false); if (W_.mine?.auto && Math.hypot(e.s.vx, e.s.vy) > 40 && tick('gN', 1.1)) this.sow(e, { ...W_.mine, most: 24 }, W_.mine.dmg, 1); if (W_.tar?.trail && Math.hypot(e.s.vx, e.s.vy) > 40 && tick('gT', .45)) this.pour(e, e.s.x, e.s.y, .5);
  }
  special(e) { // the special of a mech, with whatever you picked for it
    const n = this.shots.length, x = e.up.x, k = plain(e.up); super.special(e); if (e.M.special !== 'missile') return; for (const b of this.shots.slice(n)) { b.dmg *= k * (x.warhead ? 2 : 1); b.splash *= x.warhead ? 2 : 1; b.w = 'missile'; }
    for (let i = 0, m = [0, 2, 5][x.salvo || 0]; i < m; i++) { const a = e.s.h + (i - (m - 1) / 2) * .5 + (m < 3 ? (i ? .25 : -.25) : 0); this.missile(e, e.s.x, e.s.y, a, 46 * k * (x.warhead ? 2 : 1)); if (x.warhead) this.shots[this.shots.length - 1].splash *= 1.7; }
  }
  /* ---------- damage ---------- */
  stun(q, t) { if (q.T?.boss || q.kind === 'pylon') return; q.stun = Math.max(q.stun || 0, t); }
  ignite(q, dps, by, D) { if (q.dead) return; const v = dps * plain(by.up); if (!(q.burnT > 0) || v > q.burnD) { q.burnD = v; q.burnBy = by; } q.burnT = 3; q.blaze ||= D?.blaze ? by : null; q.wild ||= !!(D?.spread || by.up.x.wildfire); }
  freeze(q, n, t = 1.7) { if (q.frozen > 0 || q.T.boss && q.noIce > this.tick) return; q.ice = (q.ice || 0) + n * (q.T.boss ? .12 : q.el ? .4 : 1); if (q.ice < 1) return; q.ice = 0; q.frozen = q.T.boss ? .7 : t; q.fling = null; q.brain.burst = 0; if (q.T.boss) q.noIce = this.tick + 8 * TICK; }
  // What fire, cold and broken shields do to an enemy over time.
  suffer(q) {
    q.st.speed = q.base * (q.frozen > 0 ? 0 : q.cold > 0 ? .55 : 1) * (q.haste > 0 ? 1.35 : 1); if (q.haste > 0) q.haste -= DT; if (q.ice > 0) q.ice -= DT * .12; if (q.open > 0 && (q.open -= DT) <= 0 && q.kind === 'guard') { q.sh = q.shMax; this.ev.push(['dome', q.id]); }
    if (!(q.burnT > 0)) return; q.burnT -= DT; if ((q.burnC = (q.burnC ?? .25) - DT) > 0) return; q.burnC = .25; const by = q.burnBy; this.soft(() => this.hurt(q, q.burnD * .25, by, 'burn')); if (q.dead || !q.wild) return; const o = this.foes.find(o => o !== q && !(o.burnT > 0) && far(o.s, q.s) < 105 + o.st.r); if (o) { o.burnD = 0; this.ignite(o, q.burnD / plain(by.up), by); o.wild = true; o.blaze ||= q.blaze; }
  }
  hurt(q, dmg, by, w) {
    if (q.box || q.coil) return super.hurt(q, dmg, by, w); if (q.dead || this.mates(q, by) || this.run.over || q.side === 'crew' && this.phase === 'clear') return;
    if (q.side === 'crew') { if (q.shield > 0 && q.up.x.mirror && by?.T && !by.dead) { const f = by; this.soft(() => this.hurt(f, dmg * 6 * plain(q.up), q, 'mirror')); this.ev.push(['bolt', r1(q.s.x), r1(q.s.y), f.id]); } const had = q.sh, hp = q.hp; super.hurt(q, dmg, by, w); if (this.phase === 'fight') q.lost += q.down ? hp : Math.max(0, hp - q.hp); if (!q.down && q.up.x.thorn && by?.T && !by.dead && (w === 'bite' || w === 'charge')) this.soft(() => this.hurt(by, 34 * q.up.x.thorn * plain(q.up), q, 'thorn')); if (!q.down && q.up.x.porcupine && this.tick - (q.pk || -99) > 14) { q.pk = this.tick; this.scatter(q, 'shard', q.s.x, q.s.y, 14, { dmg: 26 * plain(q.up), w: 'thorn' }); } if (had > 0 && q.sh <= 0 && q.up.x.wave && !q.down) this.pulse(q, 230, 34 * q.up.x.wave * plain(q.up), 'wave', 620); return; }
    if (q.prot > 0) return; if (q.shield > 0) { if (!this.dm.has(q.id)) this.dm.set(q.id, [0, 0, 0]); return; }
    const me = by?.side === 'crew' ? by : null, x = me?.up.x, hard = !this.quiet, D = me?.W[w === 'boom' ? 'gun' : w]; let crit = 0;
    if (me) {
      if (me.pal) dmg *= .6; if (x.rage && me.hp < me.max / 2) dmg *= 1 + .5 * x.rage; if (x.first && q.hp >= q.max * .98 && !q.T.boss) dmg *= 1 + .6 * x.first; if (x.braced && me.still > .25) dmg *= 1 + .3 * x.braced; if (x.streak) dmg *= 1 + Math.min(x.rampage ? 9 : .3 * x.streak, .01 * x.streak * (me.row_ || 0)); if (x.far || x.close) { const d = far(q.s, me.s) - q.st.r; if (x.far) dmg *= 1 + .2 * x.far * Math.max(0, Math.min(1, (d - 180) / 220)); if (x.close && d < 130) dmg *= 1 + .25 * x.close; } if (x.juggernaut) dmg *= 1 + me.hp / 300; if (q.shred) dmg *= 1 + q.shred; if (q.weak > 0) dmg *= 1.3; if (x.cold > 1 && q.cold > 0) dmg *= 1.25;
      if (x.crit && Math.random() < .08 * x.crit * (hard ? 1 : .5) || x.shatter && q.frozen > 0 && hard) { dmg *= 3; crit = 1; }
    } if (q.T.boss && (q.stun > 0 || q.kind === 'tower')) dmg *= 1.4; if (q.kind === 'engine' && this.foes.some(o => o.kind === 'wagon')) dmg *= .35; if (hard && this.at?.push && w !== 'slam') this.shove(q, this.at);
    if (w === 'saw' && D?.heal) { const n = Math.min(dmg, q.hp) * D.heal; for (const e of this.up) if (e === me || D.team && far(e.s, me.s) < 230) e.hp = Math.min(e.max, e.hp + Math.min(4, n)); }
    if (me && w === 'rail' && me.P.top_rail && !(q.sh > 0)) { if (q.T.boss) dmg *= 1.6; else if (q.hp - dmg < q.max * .4) dmg = q.hp; } if (me && hard) this.crown(q, dmg, me, w);
    if (x?.exec && !q.T.boss && !q.T.part && !(q.sh > 0) && q.hp - dmg < q.max * [0, .08, .14, .2][x.exec]) dmg = q.hp;
    dmg = Math.min(dmg, q.sh + q.hp); q.foe = by; if (me) { me.dealt[w] = (me.dealt[w] || 0) + dmg; me.bt = 5; } const s = Math.min(q.sh, dmg); q.sh -= s; q.hp -= dmg - s; const m = this.dm.get(q.id); if (m) { m[0] = s < dmg ? 1 : m[0] || 2; m[1] += dmg; m[2] |= crit; } else this.dm.set(q.id, [s < dmg ? 1 : 2, dmg, crit]);
    if (s && q.sh <= 0) { this.ev.push(['pop', q.id]); q.open = q.kind === 'guard' ? OPEN : 0; if (q.hp > 0) this.stun(q, 1.2); }
    if (q.hp <= 0) { q.hp = 0; q.crit = crit; this.kill(q, by, w); if (hard && me) this.sparks(q, dmg, me, x); return; }
    if (!hard || !me) return; const burn = (D?.burn || 0) + 7 * (x.burn || 0); if (burn) this.ignite(q, burn, me, D); if (D?.ice || x.cold) q.cold = Math.max(q.cold || 0, D?.ice || 1.4); if (D?.freeze) this.freeze(q, D.freeze); if (x.shatter && q.cold > 0) this.freeze(q, Math.min(.2, .03 + dmg / q.max)); if (D?.shred) q.shred = Math.min(D.shredMax, (q.shred || 0) + D.shred); if (D?.stun) this.stun(q, D.stun); this.sparks(q, dmg, me, x);
    if (w === 'flame' && me.P.ground && this.tick - (me.gk || 0) > 9) { me.gk = this.tick; this.patch(q.s.x, q.s.y, 46, 14, me); } if (w === 'rail' && me.P.conductor && this.tick - (me.ck || 0) > 1) { me.ck = this.tick; this.zap(q.s, 4, dmg * .35, me, q); }
    if (D?.zap && this.tick !== me.zt) { me.zt = this.tick; this.zap(q.s, D.zap, dmg * .5, me, q); } 
  }
  // What the final form of a weapon does when it hits.
  crown(q, dmg, me, w) {
    const P = me.P, t = this.tick; if (this.shots.length > 320) return;
    if (w === 'gatling' && P.top_gatling) { const o = this.foes.filter(o => o !== q && !(o.shield > 0) && far(o.s, q.s) < 330).sort((a, b) => far(a.s, q.s) - far(b.s, q.s))[Math.floor(rand(0, 3))]; if (o) this.dart(me, q.s.x, q.s.y, Math.atan2(o.s.y - q.s.y, o.s.x - q.s.x), dmg * .72, 'gatling', q); }
    if (w === 'laser' && P.top_laser && t - (me.kl || 0) > 2) { me.kl = t; const a0 = rand(0, 6.28), id = this.nid++; this.ev.push(['burst', id, me.id, 'ray', r1(q.s.x), r1(q.s.y), r3(a0), 4, 0]); for (let i = 0; i < 4; i++) { const a = a0 + i * 1.5708, A = AMMO.ray; this.shots.push({ id: id + '.' + i, o: me, w: 'laser', x: q.s.x, y: q.s.y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, left: A.range, r: A.r, dmg: dmg * .6, pierce: 99, hits: new Set([q]), quiet: true }); } }
    if (w === 'rail' && P.top_rail) this.bang(q.s.x, q.s.y, 84, dmg * .45, me);
    if (w === 'shock' && P.top_shock && t - (me.as || 0) < 1 | (me.an = me.as === t ? (me.an || 0) + 1 : 0) < 9) { me.as = t; const x = q.s.x, y = q.s.y; this.later(.16 + me.an * .03, () => this.surge(x, y, 120, dmg * .5, me, 260)); }
  }
  sparks(q, dmg, me, x) { // hits that set something off
    if (x.zap && ++me.nz >= [0, 9, 6, 3][x.zap] && this.tick - (me.zk || 0) > 1) { me.nz = 0; me.zk = this.tick; this.zap(q.s, 2 + x.zap, 9 * plain(me.up) + dmg * .3, me, q); }
    if (x.boomers && Math.random() < 1 / 6 && this.tick - (me.bk || 0) > 1) { me.bk = this.tick; this.bang(q.s.x, q.s.y, 64, 10 * plain(me.up) + dmg * .4, me); }
  }
  bang(x, y, r, dmg, by) { this.soft(() => this.blast(x, y, r * (1 + .18 * (by?.up?.x.wide || 0)), dmg, by, 'boom2')); }
  blast(x, y, r, dmg, by, w, direct, miss) {
    const was = this.at; this.at = { x, y }; if (++this.bangs < 16 || r > 120) this.ev.push(['x', r1(x), r1(y), Math.round(r), w === 'boom2' ? 'boom' : w]); for (const q of this.things()) { if (q.dead || q.gone || q === miss || this.mates(by, q)) continue; if (q === direct) { this.hurt(q, dmg, by, w); continue; } const d = Math.hypot(q.s.x - x, q.s.y - y) - q.st.r; if (d < r) this.hurt(q, dmg * (1 - .5 * Math.max(0, d) / r), by, w); } this.pop(x, y, r, dmg, by); this.at = was;
  }
  shove(q, b) { if (q.T.boss || q.fix) return; const k = (q.st.r > 25 ? .6 : 1) * b.push, a = Math.atan2(b.vy, b.vx), D = b.o.W.shotgun; if (!D) return; const F = q.fling?.k === this.tick ? q.fling : q.fling = { k: this.tick, x: 0, y: 0, t: .3, by: b.o, slam: D.slam, crash: D.crash, hits: new Set() }; F.x += Math.cos(a) * k; F.y += Math.sin(a) * k; const s = Math.hypot(F.x, F.y), m = D.push * 1.15; if (s > m) { F.x *= m / s; F.y *= m / s; } q.tow = null; }
  kill(q, by, w) {
    q.hp = 0; q.bt = 0; q.charge = 0; q.firing = false; if (q.tow) { this.ev.push(['tow', q.tow.o.id, q.id, 0]); q.tow = null; }
    if (q.side === 'crew') { if ((q.up.x.spare || 0) > q.lives) { q.lives++; q.hp = Math.round(q.max * .5); q.prot = 2.5; this.ev.push(['spare', q.id]); this.pulse(q, 240, 40 * plain(q.up), 'wave', 640); return; } q.dead = 1; q.down = true; q.help = 0; q.rl = 0; this.ev.push(['down', q.id]); if (!this.up.length) this.end(); return; }
    q.dead = q.T.boss && w !== 'end' ? 1.9 : .5; if (w !== 'end') for (const e of this.crew) if (e.book && (e === by || q.T.boss || q.T.part || q.kind === 'courier')) { const K = e.book.k; K[q.kind] = (K[q.kind] || 0) + 1; if (e === by) K.all = (K.all || 0) + 1; if (q.el) K.elite = (K.elite || 0) + 1; }
    const me = by?.side === 'crew' ? by : null, x = me?.up.x; this.ev.push(['k', q.id, me ? me.id : 0, w || '']); const { sector, n } = this.run, k = tough(sector, n);
    if (me) {
      me.kills++; me.row_ = (me.row_ || 0) + 1; this.run.kills++; const D = me.W[w === 'boom' ? 'gun' : w]; if (me.P.butcher && (w === 'saw' || w === 'shotgun')) { me.mag.shotgun = me.W.shotgun.mag; if (me.w === 'shotgun') me.rl = 0; me.hp = Math.min(me.max, me.hp + 3); } if (x.supply && me.kills % (x.supply > 1 ? 12 : 24) === 0) me.special = Math.min(SP_CARRY, me.special + 1); if (x.leech) me.hp = Math.min(me.max, me.hp + 1.2 * x.leech); if (x.hunger) me.hp = Math.min(me.max, me.hp + 4); if (w === 'saw' && me.W.saw?.team) for (const e of this.up) if (e === me || far(e.s, me.s) < 230) e.hp = Math.min(e.max, e.hp + 8); if (x.frenzy) { me.fr = Math.min(x.limits ? 4 : .4 * x.frenzy, me.fr + .06 * x.frenzy); me.frT = x.limits ? 6 : 3; }
      if (w === 'gun' && me.P.top_gun && this.shots.length < 320) this.scatter(me, 'shard', q.s.x, q.s.y, 10, { dmg: me.W.gun.dmg * 2.2, w: 'gun', far: 0, skip: q }); if (me.P.top_mine) this.lay(me, q.s.x, q.s.y, 1);
      const at = { x: q.s.x, y: q.s.y }, v = plain(me.up), late = (r, d) => this.later(.07 + Math.random() * .06, () => this.bang(at.x, at.y, r, d, me));
      if (w === 'boom' && D?.chain) this.later(.06, () => this.blast(at.x, at.y, 74, me.W.gun.dmg * 4.5, me, 'boom')); if (q.blaze && q.burnT > 0) late(82, 26 * v); if (x.core) late(76, 20 * v); if (x.bang && Math.random() < [0, .25, .5, 1][x.bang]) late(74, 20 * v); if (w === 'arc' && D?.last) this.later(.05, () => this.zap(at, D.last, 24 * v, me, null)); if (q.frozen > 0 && (D?.shatter || me.W.flame?.shatter || x.shatter)) this.scatter(me, 'shard', at.x, at.y, 7, { dmg: 11 * v, w: 'shards' });
    }
    if (w === 'end') return; if (this.twist === 'again' && !q.re && !q.el && !q.T.boss && !q.T.part && q.kind !== 'courier') { const { x: X, y: Y } = q.s; this.back++; this.ev.push(['again', r1(X), r1(Y)]); this.later(1.3, () => { this.back--; const e = this.phase === 'fight' && this.hatch(q.kind, X, Y); if (e) { e.re = 1; e.hp = Math.ceil(e.max * .5); } }); }
    if (q.kind === 'courier' && this.type === 'hunt') { this.broken++; this.ev.push(['caught', r1(q.s.x), r1(q.s.y), this.broken]); } else if (q.kind === 'courier') { this.ev.push(['prize', r1(q.s.x), r1(q.s.y)]); for (const e of this.crew) this.run.offer(e, ['']); this.run.dealt++; } if (q.kind === 'bomber') this.burst(q, BOMB_R, q.hit); else if (q.K.bang || this.twist === 'bombs' && !q.T.boss) this.unsafe(q.s.x, q.s.y, q.el ? 130 : 66, q.el ? 1 : .55, q, q.el ? 24 : 9 * (1 + .25 * sector), 'bomb');
    if (this.twist === 'split' && WILD[q.kind].cost > 1.9 && !q.el) for (const a of [0, 3.14]) this.hatch('crawler', q.s.x + Math.cos(a) * 26, q.s.y + Math.sin(a) * 26); if (q.kind === 'carrier') { for (let i = 0; i < 5; i++) this.hatch('crawler', q.s.x + Math.cos(i * 1.257) * 30, q.s.y + Math.sin(i * 1.257) * 30); this.ev.push(['hatch', r1(q.s.x), r1(q.s.y)]); } if (q.K.split) for (let i = 0; i < 3; i++) this.hatch(q.kind, q.s.x + Math.cos(i * 2.1) * 34, q.s.y + Math.sin(i * 2.1) * 34);
    if (q.T.boss && !this.foes.some(o => o.T.boss)) { this.queue = []; this.waves = []; this.warns = []; this.shots = this.shots.filter(b => b.o.side === 'crew'); for (const e of this.foes) this.kill(e, by, 'end'); return; } if (Math.random() < (q.el ? 1 : .04 + .05 * Math.max(0, ...this.crew.map(e => e.up.x.scav || 0)))) this.drop(q.s, 'repair', 20, 25);
  }
  burst(q, r, dmg) { this.ev.push(['x', r1(q.s.x), r1(q.s.y), r, 'bomb']); for (const e of [...this.ents]) if (e !== q && !e.dead) { const d = far(e.s, q.s) - e.st.r; if (d < r) this.soft(() => this.hurt(e, (e.side === 'wild' ? 65 * tough(this.run.sector, this.run.n) : dmg) * (1 - .5 * Math.max(0, d) / r), null, 'bomb')); } this.pop(q.s.x, q.s.y, r, 40, null); } // hurts both sides
  strike(x, y, r, dmg, o, w) {
    this.ev.push(['x', r1(x), r1(y), r, w]); const k = HARM[w]; if (k) for (const q of this.foes) if (q !== o && far(q.s, { x, y }) < r + q.st.r) { this.hurt(q, k * tough(this.run.sector, this.run.n), null, w); if (w === 'ice' && !q.dead && !q.T.boss) this.freeze(q, 1, 1.8); if (w === 'volt' && !q.dead) this.stun(q, .8); }
    for (const e of this.up) { const d = far(e.s, { x, y }) - e.st.r; if (d < r) this.hurt(e, dmg * (1 - .35 * Math.max(0, d) / r), null, w); } if (w === 'fire') this.patch(x, y, r * .92, dmg * .55, null, 3); if (w === 'jet') this.patch(x, y, r * .8, dmg * .4, null, 1.4); this.pop(x, y, r, 40, null); }
  unsafe(x, y, r, t, o, dmg, w) { this.ev.push(HARM[w] ? ['warn', r1(x), r1(y), r, t, w] : ['warn', r1(x), r1(y), r, t]); this.warns.push({ x, y, r, t, o, dmg, w }); }
  open(c, by) {
    if (this.type === 'luck') { // whatever was in the crate you broke. The other two go
      if (this.spoil) return; for (const q of [...this.crates]) { q.gone = true; this.crates.splice(this.crates.indexOf(q), 1); this.ev.push(['t', q.id]); } const { run } = this, what = any(['gold', 'three', 'trap']); this.spoil = what === 'three' ? ['', '', ''] : ['gold', '']; this.ev.push(['luck', c.x, c.y, what]);
      if (what === 'trap') { this.pack(4); this.size = 0; this.waves = [[{ k: any(this.about.length ? this.about : ['gunner']), elite: true }, ...(run.sector > 1 || this.people.length > 1 ? [{ k: any(['gunner', 'jumper', 'ram']), elite: true }] : []), ...Array(4 + run.sector * 2).fill(0).map(() => ({ k: 'crawler' }))]]; } return;
    }
    if (this.type !== 'vault') return super.open(c, by); c.gone = true; this.crates.splice(this.crates.indexOf(c), 1); this.ev.push(['t', c.id]); this.broken++; if (Math.random() < .3) this.drop(c, 'repair', 20, 25); else if (c.big && Math.random() < .5) this.drop(c, 'special', 1, 25); }
  end(home = 0) { // home: you went home by yourself
    this.run.over = home ? 40 : 14; this.run.home = home || undefined; this.shots = []; this.warns = []; this.soon = []; const { sector, n } = this.run; for (const e of this.crew) { const best = e.owner?.run, fresh = this.run.record(e); this.run.goals(e, 'end'); e.conn?.send({ t: 'end', home: home || undefined, news: e.news, risk: this.run.risk, sector, n, kills: e.kills, secs: Math.round(this.run.time - e.at0), was: best || null, best: fresh, dealt: Object.entries(e.dealt).map(([k, v]) => [k, Math.round(v)]).sort((a, b) => b[1] - a[1]).slice(0, 5) }); } this.tellAll(true);
  }
}
