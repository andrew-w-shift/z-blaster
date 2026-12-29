// What a player keeps from one Salvage Run to the next: the logbook, goals, things to start with and danger levels.
import { WEAPONS } from './defs.js';
import { ROUTES, EXTRA, GOLD, PACT, DUO, APEX, MORE, MODS, WILD, BOSSES, PLACES, FIRST, SECTORS, CRATES } from './run.js';

/* ---------- danger levels ---------- */
// Beating the boss of the last sector opens the next level. Each level adds its rule to those before it.
export const RISKS = ['Enemies have 20% more health.', 'There is an elite in every fight from room 3 on.', 'Enemies are 10% faster.', 'Enemies hit 25% harder.', 'You are not repaired after a room.', 'Bosses have 40% more health and bring an elite.', 'You get one card fewer to choose from.', 'There are no repair bays, and 25% more enemies.'];

/* ---------- something to start with ---------- */
// give: upgrades you have from the start. offers: cards you choose from before the first room. rr: more new deals. pic: the picture it borrows
export const KITS = {
  plates: { name: 'Spare plates', pic: 'armor', text: 'You start with two steps of Armor.', give: ['armor', 'armor'] }, cards: { name: 'Marked cards', pic: 'power', text: 'You can deal new cards four more times.', rr: 4 },
  head: { name: 'Head start', pic: 'speed', text: 'You choose two upgrades before the first room.', offers: ['', ''] }, second: { name: 'Second weapon', pic: 'twin', text: 'You choose a second weapon before the first room.', offers: ['gun'] },
  wing: { name: 'Wingman', pic: 'drone', text: 'You start with a Drone.', give: ['drone'] }, saws: { name: 'Sharp company', pic: 'blades', text: 'You start with two Blades.', give: ['blades', 'blades'] },
  deal: { name: 'Early bargain', pic: 'glass', text: 'You choose a bargain before the first room.', offers: ['pact'] }, spare: { name: 'Second chance', pic: 'spare', text: 'You start with a Spare mech.', give: ['spare'] }
};

/* ---------- the run of the day ---------- */
// Everyone gets the same one: a weapon, something good, something bad, one place for all of it, and the bosses in a fixed order.
export const GIFTS = {
  drones: { text: 'You start with two Drones and a Missile rack.', give: ['drone', 'drone', 'rack'] }, spare: { text: 'You start with two Spare mechs.', give: ['spare', 'spare'] }, guns: { text: 'You choose a second weapon before the first room.', offers: ['gun'] },
  gold: { text: 'The first upgrade after every fight is a strong one.' }, mate: { text: 'A teammate is with you from the start.' }, tools: { text: 'There is something to use in every fight.' }, deals: { text: 'You choose two bargains before the first room.', offers: ['pact', 'pact'] }
};
export const DAILY = ['swarm', 'fast', 'rain', 'bombs', 'big', 'dark', 'split', 'turbo', 'again']; // the twists it can have
export const today = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export function dayOf(key) {
  let n = 2166136261; for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619); const rnd = () => { n = n + 0x6d2b79f5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, one = L => L[Math.floor(rnd() * L.length)];
  const gun = one(FIRST), gift = one(Object.keys(GIFTS)), twist = one(DAILY), place = one(Object.keys(PLACES)), L = Object.keys(BOSSES).filter(id => !BOSSES[id].last), bosses = []; while (L.length) bosses.push(L.splice(Math.floor(rnd() * L.length), 1)[0]); const M = Object.keys(MODS), mods = []; while (M.length) mods.push(M.splice(Math.floor(rnd() * M.length), 1)[0]); return { gun, gift, twist, place, bosses, mods };
}

/* ---------- goals ---------- */
// ok(s): reached? s describes the room you have just finished, or the upgrade you have just taken. n(b): how far you are, out of `of`.
const boss = s => s.at === 'clear' && s.type === 'boss', beaten = b => Object.values(BOSSES).filter(B => B.list.every(k => b.k[k])).length, sum = (up, T) => Object.keys(up.x).filter(id => id in T).length;
export const GOALS = {
  first: { name: 'First boss', text: 'Destroy a boss.', kit: 'plates', ok: boss }, two: { name: 'Second sector', text: 'Destroy the boss of sector 2.', kit: 'cards', ok: s => boss(s) && s.sector === 2 },
  win: { name: 'All three sectors', text: 'Destroy the boss of sector 3.', kit: 'head', ok: s => boss(s) && s.sector === SECTORS }, pair: { name: 'Pair', text: 'Take a card that combines two weapons.', kit: 'second', ok: s => sum(s.up, DUO) > 0 },
  gold: { name: 'Three of gold', text: 'Have three gold upgrades or pairs in one run.', kit: 'wing', ok: s => sum(s.up, GOLD) + sum(s.up, DUO) > 2 }, many: { name: 'Three hundred', text: 'Destroy 300 enemies in one run.', kit: 'saws', ok: s => s.kills >= 300 },
  deals: { name: 'Bad deals', text: 'Strike three bargains in one run.', kit: 'deal', ok: s => sum(s.up, PACT) > 2 }, clean: { name: 'Not a scratch', text: 'Destroy a boss without losing any health.', kit: 'spare', ok: s => boss(s) && !s.lost },
  courier: { name: 'Couriers', text: 'Destroy 5 couriers.', paint: 'orange', of: 5, n: b => b.k.courier || 0 }, full: { name: 'Fully built', text: 'Finish all three routes of one weapon.', paint: 'teal', ok: s => Object.values(s.up.w).some(w => w[0] > 2 && w[1] > 2 && w[2] > 2) },
  elite: { name: 'Elites', text: 'Destroy 25 elites.', paint: 'navy', of: 25, n: b => b.k.elite || 0 }, solo: { name: 'One weapon', text: 'Destroy the boss of sector 2 while you carry only one weapon.', paint: 'maroon', ok: s => boss(s) && s.sector > 1 && Object.keys(s.up.w).length === 1 },
  bosses: { name: 'Every boss', text: 'Destroy each of the bosses once.', paint: 'brass', of: Object.keys(BOSSES).length, n: beaten }, risk: { name: 'Danger 3', text: 'Destroy the boss of sector 3 at danger 3 or higher.', paint: 'purple', ok: s => boss(s) && s.sector === SECTORS && s.risk > 2 },
  scrap: { name: 'Scrapyard', text: 'Destroy 5,000 enemies in total.', paint: 'mint', of: 5000, n: b => b.k.all || 0 }, guns: { name: 'Gunsmith', text: 'Finish a route with every weapon.', paint: 'pink', of: Object.keys(ROUTES).length, n: b => new Set(b.w.map(q => q.slice(0, -1))).size },
  top: { name: 'Danger 8', text: 'Destroy the boss of sector 3 at danger 8.', paint: 'gold', ok: s => boss(s) && s.sector === SECTORS && s.risk > 7 }, apex: { name: 'Final form', text: 'Take the final form of a weapon.', ok: s => sum(s.up, APEX) > 0 }, fast: { name: 'Quick', text: 'Destroy the boss of sector 1 within 6 minutes.', ok: s => boss(s) && s.sector === 1 && s.secs < 360 },
  vault: { name: 'Empty shelves', text: 'Break all ' + CRATES + ' crates in one storage room.', ok: s => s.at === 'clear' && s.type === 'vault' && s.broken >= CRATES }, hold: { name: 'Untouched', text: 'Hold out for 40 seconds without losing any health.', ok: s => s.at === 'clear' && s.type === 'hold' && !s.lost },
  close: { name: 'Close call', text: 'Clear a room with less than 5 health left.', ok: s => s.at === 'clear' && s.type !== 'start' && s.hp < 5 && s.hp > 0 }, deep: { name: 'Sector 5', text: 'Reach sector 5.', ok: s => s.sector > 4 },
  cart: { name: 'Express', text: 'Push a cart across without an enemy ever stopping it.', ok: s => s.at === 'clear' && s.type === 'cart' && !s.stops },
  day: { name: 'Run of the day', text: 'Destroy the boss of sector 2 in a run of the day.', paint: 'rust', ok: s => boss(s) && s.sector > 1 && !!s.day }, mate: { name: 'Not alone', text: 'Destroy a boss together with a teammate you have freed.', paint: 'pine', ok: s => boss(s) && s.mate },
  crew: { name: 'Repair crew', text: 'Get three teammates back on their feet.', of: 3, n: b => b.k.help || 0 }, all: { name: 'Seen it all', text: 'Find every upgrade in the logbook.', of: Object.keys(MORE).length, n: b => b.x.length }
};
export const reached = (id, b, s) => { const G = GOALS[id]; return G.n ? G.n(b) >= G.of : !!s && !!G.ok(s); };
export const giver = (what, id) => Object.keys(GOALS).find(g => GOALS[g][what] === id); // the goal that unlocks this

/* ---------- the logbook ---------- */
// w: finished routes, such as gun0. x: other upgrades. k: how many of each enemy. f: goals. r: the highest danger level that is open. win: how often you beat the last sector
export const newBook = () => ({ w: [], x: [], k: {}, f: [], r: 0, win: 0 });
const KINDS = new Set([...Object.keys(WILD), 'elite', 'all', 'help']), has = (T, k) => typeof k === 'string' && Object.hasOwn(T, k), only = (L, ok) => Array.isArray(L) ? [...new Set(L.slice(0, 400))].filter(ok) : [], int = (v, hi) => Number.isInteger(v) && v > 0 ? Math.min(v, hi) : 0;
export function tidyBook(raw, run) { // unknown things are left out, so that nobody loses a profile over a logbook
  const b = newBook(), R = raw && typeof raw === 'object' ? raw : {}; b.w = only(R.w, q => typeof q === 'string' && has(ROUTES, q.slice(0, -1)) && /[012]$/.test(q)); b.x = only(R.x, q => has(MORE, q)); b.f = only(R.f, q => has(GOALS, q));
  for (const [k, v] of Object.entries(R.k && typeof R.k === 'object' ? R.k : {})) if (KINDS.has(k) && int(v, 1e9)) b.k[k] = int(v, 1e9); b.win = int(R.win, 1e6); b.r = Math.max(int(R.r, RISKS.length), run?.[0] > SECTORS ? 1 : 0); return b;
}
export function mergeBook(a, b) { if (!a) return b; const m = newBook(); for (const k of ['w', 'x', 'f']) m[k] = [...new Set([...a[k], ...b[k]])]; for (const k of new Set([...Object.keys(a.k), ...Object.keys(b.k)])) m.k[k] = Math.max(a.k[k] || 0, b.k[k] || 0); m.r = Math.max(a.r, b.r); m.win = Math.max(a.win, b.win); return m; }
// Writes down everything in up that is new, and returns how many things that was.
export function note(b, up) { let n = 0; const put = (L, q) => { if (!L.includes(q)) { L.push(q); n++; } }; for (const [id, w] of Object.entries(up.w)) for (let r = 0; r < 3; r++) if (w[r] > 2) put(b.w, id + r); for (const id in up.x) if (up.x[id]) put(b.x, id); return n; }
export const fresh = (b, o) => o.id in MORE ? !b.x.includes(o.id) : o.k === 'route' && o.n === 3 && o.r < 3 && !b.w.includes(o.id + o.r); // a card you have never had

// What each enemy does and how to deal with it.
export const FOES = {
  crawler: 'Runs straight at you. Harmless alone, not in a crowd.', gunner: 'Keeps its distance and fires short bursts.', bomber: 'Explodes next to you, or when you destroy it. The explosion hurts other enemies too.', jumper: 'Leaps at you. A red circle shows where it lands.',
  guard: 'Protects everyone around it with a blue dome. Shoot the dome until it breaks, or step inside.', ram: 'Lines up and charges. Let it hit a wall and it is stunned.', mortar: 'Fires over walls. Keep moving.', carrier: 'Lets out five crawlers when it breaks open.',
  mechanic: 'Repairs the others. Destroy it first.', sniper: 'Aims with a red line before it fires. Step out of the line.', burner: 'Throws fire that stays on the floor.', wasp: 'Flies over walls and stings while it circles you.', roller: 'Rolls straight ahead and bounces off walls. It stops now and then to aim at you.', layer: 'Drops bombs wherever it walks. They go off after two seconds.', booster: 'Does not fight. Everyone near it is a third faster.', flak: 'Its shells burst into splinters where they land.',
  digger: 'Digs under you and breaks through the floor. Hit it while it is above ground.', magnet: 'Pulls you in, then stamps. Run as soon as the red circle shows.', foreman: 'The boss of sector 3. It gets worse twice, and sweeps the room with beams.', rival: 'A mech like yours, with two weapons. It steps aside when you shoot, so fire where it is going.', courier: 'Does not fight. Destroy it before it leaves and everyone gets one more upgrade.',
  crusher: 'Charges and stamps on the floor. It is stunned when it runs into a wall.', hive: 'Lets out more and more small ones.', tower: 'Does not move. Its generators protect it, so destroy them first.', pylon: 'Protects the Lighthouse.', hammer: 'The slow one of the two. It strikes the floor around it.', needle: 'The one that snipes from far away.',
  furnace: 'Covers the floor in fire. Hit it hard when it opens its vents.', engine: 'Its wagons protect it. Destroy them first.', wagon: 'Part of the Freight Train. Each has a gun of its own.'
};
export const everything = () => ({ w: Object.keys(ROUTES).length * 3, x: Object.keys(MORE).length, k: Object.keys(WILD).length, f: Object.keys(GOALS).length });
export const found = b => ({ w: b.w.length, x: b.x.length, k: Object.keys(WILD).filter(k => b.k[k]).length, f: b.f.length });
