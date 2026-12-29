// A player's progress. It is kept on the player's own PC, so both sides use these rules:
// the browser to buy things, and every server to check a profile before letting it in.
import { better } from './run.js';
import { tidyBook, mergeBook } from './book.js';
import { MECHS, WEAPONS, PAINTS, MAX_UP, SP_CARRY, SP_COST, slots, free, upCost, magOf, divOf, deathCost, salvageOf, MIN_HP, DIVISIONS } from './defs.js';

export const START_CREDITS = 200, STORE = 10; // STORE: how many magazines of ammo you can keep
const START = ['saw', 'gun', 'cannon'], arm = id => ({ p: 1, m: 1, a: free(id) ? 0 : magOf(id, 1) * 3 });
export const clean = (s, n) => typeof s === 'string' ? s.normalize('NFKC').replace(/[^\p{L}\p{N} _\-.']/gu, '').replace(/\s+/g, ' ').trim().slice(0, n) : '';
export const cleanTag = s => { const t = clean(s, 5).replace(/[^\p{L}\p{N}]/gu, '').toUpperCase(); return /^b[o0]t$/i.test(t) ? '' : t; }; // only bots carry the tag BOT
export function newProfile(id, name) { return { v: 2, id, name: clean(name, 16), tag: '', credits: START_CREDITS, earned: 0, salvage: 0, salvaged: 0, rating: 0, best: 0, mech: 'scout', mechs: ['scout'], arms: Object.fromEntries(START.map(k => [k, arm(k)])), armor: 1, shield: 1, hp: { scout: 1 }, special: 3, paint: 'steel', kills: 0, deaths: 0, crates: 0, time: 0 }; }

const upTotal = l => { let s = 0; for (let i = 1; i < l; i++) s += upCost(i); return s; };
export const worth = p => Object.values(p.arms).reduce((s, a) => s + upTotal(a.p) + upTotal(a.m), 0) + upTotal(p.armor) + upTotal(p.shield); // credits spent
export const built = p => p.mechs.reduce((s, m) => s + MECHS[m].cost, 0) + Object.keys(p.arms).reduce((s, id) => s + WEAPONS[id].cost, 0); // salvage spent
export const repairCost = p => Math.ceil((1 - p.hp[p.mech]) * (60 + 35 * (p.armor - 1))); // a wrecked mech is back at MIN_HP, so you pay for the rest
export const loseSalvage = (p, div, share = 1) => { const n = Math.min(p.salvage, Math.round(deathCost(div) * share)); p.salvage -= n; return n; };

// The most anyone could have earned with this record.
export const earnCap = p => 3000 + p.kills * 400 + p.crates * 300 + p.time * 20, scrapCap = p => 100 + p.kills * (30 + 3 * salvageOf(divOf(p.best))) + p.time * .5; // some of it is picked up from other people's fights
// Adds what a player brought home.
export function bring(p, n, s = 0) { n = Math.max(0, Math.min(n, Math.floor(earnCap(p) - p.earned))); s = Math.max(0, Math.min(s, Math.floor(scrapCap(p) - p.salvaged))); p.credits += n; p.earned += n; p.salvage += s; p.salvaged += s; return [n, s]; }

export const mayPaint = (p, c) => c.goal ? !!p.book?.f.includes(c.goal) : divOf(p.best) >= c.div;
// Returns a tidy copy, or null when the numbers could not have come from playing.
export function check(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !/^[\w-]{16,64}$/.test(raw.id)) return null; const name = clean(raw.name, 16); if (name.length < 2) return null;
  const int = (v, hi) => Number.isFinite(v) && v >= 0 && v <= hi ? v : NaN, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), p = newProfile(raw.id, name); p.tag = cleanTag(raw.tag);
  for (const k of ['credits', 'earned', 'salvage', 'salvaged', 'kills', 'deaths', 'crates', 'time']) p[k] = Math.floor(int(raw[k], 1e9)); for (const k of ['rating', 'best']) p[k] = int(raw[k], 5000); for (const k of ['armor', 'shield']) p[k] = int(raw[k], MAX_UP); p.special = int(raw.special, SP_CARRY);
  if (!Array.isArray(raw.mechs) || !raw.mechs.every(m => has(MECHS, m)) || !raw.mechs.includes(raw.mech) || !raw.arms || typeof raw.arms !== 'object') return null; p.mechs = [...new Set(['scout', ...raw.mechs])]; p.mech = raw.mech;
  if (!raw.hp || typeof raw.hp !== 'object') return null; for (const m of p.mechs) if (!Number.isFinite(p.hp[m] = Math.max(MIN_HP, int(raw.hp[m], 1)))) return null;
  const { disc, ...arms } = raw.arms; if (disc) arms.sticky ||= disc; // Sticky Bombs took the place of the Disc Launcher
  for (const [id, a] of Object.entries(arms)) { if (!has(WEAPONS, id) || !a) return null; const q = p.arms[id] = { p: int(a.p, MAX_UP), m: int(a.m, MAX_UP), a: 0 }; if (!Number.isInteger(q.p) || !Number.isInteger(q.m) || q.p < 1 || q.m < 1) return null; q.a = free(id) ? 0 : Math.floor(Math.min(int(a.a, 1e6), magOf(id, q.m) * (STORE + 3))); if (!Number.isFinite(q.a)) return null; }
  for (const k of ['credits', 'earned', 'salvage', 'salvaged', 'rating', 'best', 'kills', 'deaths', 'crates', 'time', 'armor', 'shield', 'special']) if (!Number.isFinite(p[k])) return null; if (![p.armor, p.shield, p.special].every(Number.isInteger) || p.armor < 1 || p.shield < 1) return null;
  p.best = Math.max(p.best, p.rating); if (Array.isArray(raw.run) && raw.run.length === 3 && raw.run.every(v => Number.isInteger(v) && v >= 0 && v < 1e6)) p.run = [...raw.run]; p.book = tidyBook(raw.book, p.run); const c = PAINTS.find(q => q.id === raw.paint); p.paint = c && mayPaint(p, c) ? c.id : 'steel';
  if (p.credits + worth(p) > START_CREDITS + p.earned) return null;                             // owns more than it ever earned
  if (p.salvage + built(p) > p.salvaged || p.salvaged > scrapCap(p)) return null;
  if (p.earned > earnCap(p)) return null;               // earned more than its play time allows
  if (p.best > p.kills * 24) return null; return p;                                             // rated higher than its wins allow
}

// Your progress is kept twice: in a file and in the browser. If one of them stopped being saved, the other is further along.
export const further = (file, copy) => { const c = copy && check(copy); return c && (!file || c.id === file.id && c.time > file.time) ? c : file || null; };

// What a server sends back while you play: it may add progress, but never take away what you own or give you someone else's profile.
export function accept(old, raw) {
  const p = check(raw); if (!p || p.id !== old.id || ['earned', 'kills', 'deaths', 'crates', 'time', 'best', 'credits', 'salvaged', 'armor', 'shield'].some(k => p[k] < old[k])) return null;
  if (p.salvage < Math.max(0, old.salvage + p.salvaged - old.salvaged - (p.deaths - old.deaths) * deathCost(DIVISIONS.length - 1))) return null; // only being destroyed costs salvage
 
  if (!old.mechs.every(m => p.mechs.includes(m)) || !Object.entries(old.arms).every(([id, a]) => p.arms[id] && p.arms[id].p >= a.p && p.arms[id].m >= a.m)) return null; if (p.run || old.run) p.run = better(old.run, p.run); p.book = mergeBook(old.book, p.book); return { ...p, name: old.name, tag: old.tag };
}

const build = (p, n) => { if (p.salvage < n) return 'You need ' + (n - p.salvage) + ' more salvage.'; p.salvage -= n; return null; };
// Filling every weapon you own up to the most you can store.
export const fillCost = p => Object.entries(p.arms).reduce((s, [id, a]) => s + (free(id) ? 0 : Math.ceil(Math.max(0, magOf(id, a.m) * STORE - a.a) / (magOf(id, a.m) * 2)) * WEAPONS[id].pack), 0);
const spend = (p, n) => { if (p.credits < n) return 'You need ' + (n - p.credits) + ' more credits.'; p.credits -= n; return null; };
// Mechs and weapons take salvage, everything else takes credits. Changes p and returns null, or returns an error to show.
export function shop(p, what, id) {
  const W = typeof id === 'string' && Object.hasOwn(WEAPONS, id) ? WEAPONS[id] : null, a = W && p.arms[id]; let e;
  switch (what) {
    case 'mech': if (!Object.hasOwn(MECHS, id)) return 'Unknown mech.'; if (!p.mechs.includes(id)) { if ((e = build(p, MECHS[id].cost))) return e; p.mechs.push(id); p.hp[id] = 1; } p.mech = id; return null;
    case 'weapon': if (!W || !slots(p.mech).includes(id)) return 'Unknown weapon.'; if (a) return 'You already have that weapon.'; if (!(e = build(p, W.cost))) p.arms[id] = arm(id); return e;
    case 'power': case 'mag': { const k = what === 'power' ? 'p' : 'm'; if (!a || (k === 'm' && !W.mag)) return 'You do not have that weapon.'; if (a[k] >= MAX_UP) return 'That is already at the highest level.'; if (!(e = spend(p, upCost(a[k])))) a[k]++; return e; }
    case 'ammo': { if (!a || free(id)) return 'You do not have that weapon.'; const n = magOf(id, a.m); if (a.a >= n * STORE) return 'You cannot store any more of that ammo.'; if (!(e = spend(p, W.pack))) a.a = Math.min(n * STORE, a.a + n * 2); return e; }
    case 'repair': if (!(e = spend(p, repairCost(p)))) p.hp[p.mech] = 1; return e;
    case 'fill': if (!(e = spend(p, fillCost(p)))) for (const [k, q] of Object.entries(p.arms)) if (!free(k)) q.a = Math.max(q.a, magOf(k, q.m) * STORE); return e;
    case 'armor': case 'shield': if (p[what] >= MAX_UP) return 'That is already at the highest level.'; if (!(e = spend(p, upCost(p[what])))) p[what]++; return e;
    case 'special': if (p.special >= SP_CARRY) return 'You can carry ' + SP_CARRY + ' at most.'; if (!(e = spend(p, SP_COST))) p.special++; return e;
    case 'paint': { const c = PAINTS.find(q => q.id === id); if (!c) return 'Unknown colour.'; if (!mayPaint(p, c)) return c.goal ? 'Reach the goal for that colour first.' : 'You have not reached the division for that colour yet.'; p.paint = id; return null; }
  } return 'Unknown item.';
}
