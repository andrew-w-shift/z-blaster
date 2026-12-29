// Salvage Run: what the upgrades do and how tough the enemies are. Server and browser both load this file.
import { WEAPONS } from './defs.js';

export const CREW = 4, ROOMS = 5, RUN_SLOTS = ['saw', 'gun', 'shotgun', 'harpoon', 'tar']; // ROOMS: how many before the boss
export const REVIVE = 3, HELP = 78;              // seconds next to a teammate to repair them, and how near you have to be
export const REST = .15;                         // share of your health repaired after every room
export const KEEP = .5;                          // share of the haul you keep if the whole team is destroyed

// Every weapon has routes of three steps. You can mix first and second steps, but only finish one route per weapon.
export const ROUTES = {
  saw: [
    { name: 'Repair', steps: ['Cutting enemies repairs you.', 'Cutting repairs you twice as much.', 'Your cuts also repair teammates near you. Each enemy you saw apart repairs 12 more.'] },
    { name: 'Spin', steps: ['Cuts in a much wider arc.', 'Reaches a third farther.', 'Blades circle you all the time, whatever weapon you are using.'] },
    { name: 'Throw', steps: ['Cuts 25% harder.', 'Cuts another 25% harder.', 'Throws the blade. It cuts everything on the way out and on the way back.'] }
  ],
  gun: [
    { name: 'Ricochet', steps: ['Bullets bounce off walls once.', 'Bullets bounce twice.', 'Bullets bounce four times, turn towards an enemy each time and hit harder after every bounce.'] },
    { name: 'Spin-up', steps: ['Fires up to 50% faster while you hold fire.', 'Fires up to twice as fast. Bigger magazine.', 'Fires up to three times as fast and never reloads.'] },
    { name: 'Explosive', steps: ['Every tenth bullet explodes.', 'Every sixth bullet explodes.', 'Every third bullet explodes, and enemies destroyed by it explode too.'] }
  ],
  shotgun: [
    { name: 'Slam', steps: ['Knocks enemies back.', 'Knocks them farther. Hitting a wall hurts them.', 'Enemies you knock into each other are both hurt and stunned.'] },
    { name: 'Double barrel', steps: ['Two more pellets in every shot.', 'Reloads a third faster.', 'Fires both barrels at once for huge damage, then has to reload.'] }
  ],
  harpoon: [
    { name: 'Chain', steps: ['Flies farther and hits harder.', 'Goes through one enemy and drags in two.', 'Drags in everything in its path.'] },
    { name: 'Leap', steps: ['Reloads a third faster.', 'Speared enemies take 30% more damage for 4 seconds.', 'Pulls you to the enemy instead. You land blade first and hit everything around you.'] }
  ],
  tar: [
    { name: 'Fire', steps: ['Bigger puddles.', 'Hot tar: it hurts enemies who stand in it.', 'The tar burns by itself.'] },
    { name: 'Hard tar', steps: ['Puddles last longer, and you can have five.', 'Reloads 40% faster.', 'After a moment the tar sets hard. It holds enemies in place, and they take 30% more damage.'] }
  ]
};
export const FOUND = { shotgun: 'A wide blast. Best up close.', harpoon: 'Spears an enemy and drags it towards you.', tar: 'Hold fire to throw farther. Tar slows enemies.' };
export const EXTRA = {
  armor: { name: 'Armor', text: '25 more health, and repairs you by 25.' }, shield: { name: 'Shield', text: '15 more shield. It recharges on its own.' }, power: { name: 'Power', text: 'All your weapons do 12% more damage.' },
  speed: { name: 'Legs', text: 'You walk 8% faster.' }, reload: { name: 'Loader', text: 'All your weapons reload 15% faster.' }
};
export const newUp = () => ({ w: { saw: [0, 0, 0], gun: [0, 0, 0] }, x: {} });
export const speedOf = up => 1 + .08 * (up?.x.speed || 0);

// Your own version of a weapon, with everything you picked for it.
export function tune(id, up) {
  const [a = 0, b = 0, c = 0] = up.w[id] || [], D = { ...WEAPONS[id] }, x = up.x; D.dmg *= 1 + .12 * (x.power || 0); if (D.rl) D.rl *= .85 ** (x.reload || 0);
  switch (id) {
    case 'saw': D.dmg *= 1 + .25 * Math.min(2, c); D.heal = [0, .06, .12, .12][a]; D.team = a > 2; if (b) D.cone = 1.5; if (b > 1) D.range = 88; if (b > 2) { D.auto = true; D.cone = Math.PI; } if (c > 2) Object.assign(D, { kind: 'blade', dmg: D.dmg * 3, cd: .85, speed: 580, range: b > 1 ? 400 : 310, r: b ? 30 : 23 }); break;
    case 'gun': D.hop = [0, 1, 2, 4][a]; D.seek = a > 2; D.rev = [1, 1.5, 2, 3][b]; if (b > 1) D.mag = 90; if (b > 2) D.mag = 0; D.boom = [0, 10, 6, 3][c]; D.chain = c > 2; break;
    case 'shotgun': D.push = [0, 300, 460, 460][a]; D.slam = a > 1 ? 18 : 0; D.crash = a > 2; if (b) { D.n = 9; D.fan = .36; } if (b > 1) D.rl *= .67; if (b > 2) Object.assign(D, { n: 18, fan: .5, dmg: D.dmg * 1.3, mag: 1 }); break;
    case 'harpoon': if (a) { D.range = 540; D.dmg *= 1.6; } D.drag = [1, 1, 2, 99][a]; if (b) D.rl *= .67; D.weak = b > 1 ? 4 : 0; D.leap = b > 2; break;
    case 'tar': if (a) D.pool = 98; D.sting = a > 1 ? 9 : 0; D.lit = a > 2; if (b) { D.time = 19; D.most = 5; } if (b > 1) D.rl *= .6; D.set = b > 2; break;
  } return D;
}
export const kit = up => Object.fromEntries(Object.keys(up.w).map(id => [id, tune(id, up)]));
// How long until the next bullet, for a gun that speeds up. heat: 0 to 1
export const pace = (D, heat) => D.cd / (1 + ((D.rev || 1) - 1) * heat), warm = (heat, on, dt) => Math.max(0, Math.min(1, heat + (on ? dt / 2 : -dt / .8)));

// What you can still pick. key: 'weapon', 'route' or 'extra'
export function options(up) {
  const L = []; for (const id of RUN_SLOTS) {
    const w = up.w[id]; if (!w) { L.push({ k: 'weapon', id, v: 2.6 }); continue; } const done = w.some(n => n > 2);
    ROUTES[id].forEach((_, r) => { const n = w[r]; if (n > 2 || n === 2 && done) return; L.push({ k: 'route', id, r, n: n + 1, v: [1, 3.4, 5][n] }); });
  } for (const id of Object.keys(EXTRA)) if ((up.x[id] || 0) < 4) L.push({ k: 'extra', id, n: (up.x[id] || 0) + 1, v: .55 }); return L;
}
export function apply(up, o) { if (o.k === 'weapon') up.w[o.id] = ROUTES[o.id].map(() => 0); else if (o.k === 'route') up.w[o.id][o.r]++; else up.x[o.id] = (up.x[o.id] || 0) + 1; }
// Three to choose from. Early on there is always a weapon among them.
export function deal(up, n = 3, rnd = Math.random) {
  const out = []; let L = options(up); const take = P => { let t = rnd() * P.reduce((s, o) => s + o.v, 0), o = P[P.length - 1]; for (const q of P) if ((t -= q.v) <= 0) { o = q; break; } out.push(o); L = L.filter(q => q !== o); };
  const guns = L.filter(o => o.k === 'weapon'); if (Object.keys(up.w).length < 3 && guns.length) take(guns); while (out.length < n && L.length) take(L); return out.map(({ v, ...o }) => o);
}
export const label = o => { // the words on a card
  if (o.k === 'weapon') return { name: WEAPONS[o.id].name, sub: 'New weapon', text: FOUND[o.id] }; if (o.k === 'extra') return { name: EXTRA[o.id].name, sub: 'Mech upgrade', text: EXTRA[o.id].text }; const R = ROUTES[o.id][o.r]; return { name: R.name, sub: WEAPONS[o.id].name, text: R.steps[o.n - 1], n: o.n };
};

/* ---------- enemies ---------- */
export const WILD = {
  crawler: { name: 'Crawler', hp: 28, speed: 136, turn: 5, r: 16, dmg: 4, cost: 1, from: 1 },
  bomber: { name: 'Bomb carrier', hp: 60, speed: 96, turn: 3, r: 22, dmg: 30, cost: 2.5, from: 2 },
  guard: { name: 'Shield carrier', hp: 120, speed: 66, turn: .34, r: 28, dmg: 6, cost: 5, from: 3 },
  crusher: { name: 'Crusher', hp: 1700, speed: 78, turn: 1.1, r: 54, dmg: 28, cost: 0, from: 99 }
};
export const FRONT = 1.15, BOMB_R = 105;          // half the angle a shield covers, and the reach of a bomb carrier
export const tough = (sector, room) => (1 + .1 * (room - 1)) * 1.65 ** (sector - 1), mean = (sector, room) => (1 + .04 * (room - 1)) * 1.3 ** (sector - 1);
export const budget = (room, crew, hard) => (8 + 3.5 * room) * [1, 1, 2.1, 3.4, 4.8][crew] * (hard ? 1.55 : 1);

// What is behind a gate, and how much it pays: worth so many destroyed mechs in your own division.
export const DOORS = {
  fight: { name: 'Fight', text: '1 upgrade', pay: 1.1, picks: 1 }, hard: { name: 'Hard fight', text: '2 upgrades', pay: 2.2, picks: 2 }, repair: { name: 'Repair bay', text: 'Repairs you, no upgrade', pay: 0, picks: 0 },
  boss: { name: 'Boss', text: '2 upgrades', pay: 5, picks: 2 }, on: { name: 'Next sector', text: 'Harder, pays more' }, home: { name: 'Go home', text: 'Keep everything' }
};
