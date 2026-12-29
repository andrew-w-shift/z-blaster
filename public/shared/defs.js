// Every number that shapes the game lives here. Server and browser both load this file.
export const VERSION = 16;                        // raise this when a change would stop older copies of the game from playing together
export const TICK = 40, DT = 1 / TICK, SNAP_EVERY = 2;
export const W = 1200, H = 760, GATE = 34;       // arena size, half-width of a gate plate
export const GRID = 3, ROOM_MAX = 8;             // each division is a 3 x 3 block of arenas

// Mechs and weapons cost salvage, which only comes from destroyed mechs. Upgrades, ammo and specials cost credits.
// good: the mech this one deals extra damage to
export const MECHS = {
  scout: { name: 'Scout', cost: 0, hp: 105, speed: 176, turn: 3.7, r: 23, good: 'hunter', special: 'boost', spName: 'Speed Boost', dur: 3.5, blurb: 'The fastest mech. Best at close range.', spBlurb: 'Doubles your speed for a few seconds.' },
  hunter: { name: 'Hunter', cost: 700, hp: 120, speed: 142, turn: 3.1, r: 24, good: 'tank', special: 'missile', spName: 'Homing Missile', blurb: 'Does the most damage. Best at long range.', spBlurb: 'Fires a missile that follows the nearest enemy.' },
  tank: { name: 'Tank', cost: 700, hp: 165, speed: 118, turn: 2.7, r: 26, good: 'scout', special: 'shield', spName: 'Full Shield', dur: 3, blurb: 'The toughest mech, but the slowest.', spBlurb: 'Blocks all damage for a few seconds.' }
};
// A run: everything you earn is carried until you leave, and all of it drops if you are destroyed.
// Your reward level rises while you survive, destroy mechs and break crates. Each level adds 20% to credits and makes crates better.
export const BATTLE = 5;                         // seconds without a fight before you can leave
export const RUN_MAX = 10, runLevel = (seconds, kills, crates) => Math.min(RUN_MAX, 1 + seconds / 45 + kills * .8 + crates * .25), runPay = level => 1 + .2 * (Math.floor(level) - 1);
// crates: how many it holds. big: share of metal crates. every: seconds between new ones. want: usual number of bots, cap: most bots, stay: how long they stay
export const KINDS = {
  rich: { crates: 10, big: .4, every: [3, 6], want: 3.4, cap: 5, stay: [40, 90], due: [4, 10] },
  normal: { crates: 4, big: .15, every: [9, 15], want: .8, cap: 2, stay: [20, 45], due: [15, 30] },
  quiet: { crates: 6, big: 0, every: [16, 26], want: .2, cap: 1, stay: [12, 25], due: [30, 60] },
  none: { crates: 0, big: 0, every: [60, 60], want: 0, cap: 0, stay: [60, 60], due: [60, 60] } // Salvage Run
};
export const cashOf = div => 15 + 10 * div;          // the same for credits. Bots drop only this, never what they picked up
export const deathCost = div => Math.round(salvageOf(div) / 2); // saved salvage you lose when destroyed: always less than a kill pays
const REPEAT = [1, .66, .4, .33, .25];         // share of the reward by how many kills you are ahead of that player today
export const repeatPay = ahead => ahead <= 0 ? 1 : REPEAT[ahead] ?? .25 * .75 ** (ahead - 4);
export const EMPTY = .35;                       // share of wooden crates with nothing inside
export const LUCKY = .25;                       // share of metal crates with some salvage as well
export const ITEMS = ['cash', 'repair', 'ammo', 'special', 'salvage'];
export const salvageOf = div => [4, 7, 12, 20, 34, 58][div]; // what a destroyed mech pays, before the reward level. Prices climb the same way, so top gear has to come from the higher divisions
export const MIN_HP = .3;                      // a mech never goes out with less of its health than this
export const COUNTER = 1.3, SP_CD = 6, SP_CARRY = 5, SP_COST = 40;

// kind: melee, shot, lob (hold to throw), mine, arc (locks on), spray (cone), shock (circle around you), coil (stands on the floor)
// mech: only this mech can carry it
export const WEAPONS = {
  saw: { name: 'Saw', cost: 0, kind: 'melee', dmg: 7, cd: .125, mag: 0, range: 66, cone: .75, blurb: 'Close range. Never needs ammo.' },
  gun: { name: 'Machine Gun', cost: 0, kind: 'shot', dmg: 4, cd: .11, mag: 60, rl: 1.7, speed: 760, range: 560, spread: .05, r: 3, blurb: 'Fires quickly. Never needs ammo.' },
  cannon: { name: 'Grenade Launcher', cost: 0, kind: 'lob', dmg: 32, cd: .7, mag: 10, rl: 2.4, speed: 430, near: 100, range: 600, charge: 1.2, splash: 78, pack: 25, blurb: 'Hold fire to throw farther. Flies over walls.' },
  mine: { name: 'Mines', cost: 60, mech: 'scout', kind: 'mine', dmg: 48, cd: .9, mag: 3, rl: 6, splash: 92, pack: 25, blurb: 'Dropped behind you. Explodes when an enemy walks near it.' },
  flame: { name: 'Flamethrower', cost: 400, kind: 'spray', dmg: 4.3, cd: .1, mag: 70, rl: 2.8, range: 168, cone: .3, pack: 30, blurb: 'Burns everything in front of you.' },
  shock: { name: 'Shockwave', cost: 1000, mech: 'tank', kind: 'shock', dmg: 34, cd: 1.1, mag: 1, rl: 7, range: 205, pack: 35, blurb: 'Hits every enemy around you. Slow to reload.' },
  rocket: { name: 'Rockets', cost: 2500, kind: 'shot', dmg: 34, cd: 1, mag: 4, rl: 3.6, speed: 430, range: 760, spread: .01, r: 6, splash: 74, pack: 35, blurb: 'Explodes on impact and hurts everyone close by.' },
  shotgun: { name: 'Shotgun', cost: 150, mech: 'scout', kind: 'shot', dmg: 7.5, n: 7, fan: .3, cd: .62, mag: 8, rl: 2, speed: 950, range: 270, spread: .02, r: 3, pack: 25, blurb: 'A wide blast. Best up close.' },
  laser: { name: 'Laser', cost: 6000, mech: 'scout', kind: 'shot', dmg: 25, cd: .7, mag: 20, rl: 3.2, speed: 560, range: 1450, spread: 0, r: 5, pack: 35, blurb: 'Strong green bolts with the longest range of all.' },
  sticky: { name: 'Sticky Bombs', cost: 1000, mech: 'scout', kind: 'shot', dmg: 42, cd: .8, mag: 3, rl: 4, speed: 400, range: 230, spread: 0, r: 8, fuse: 2, splash: 80, pack: 35, blurb: 'Stick to a mech and explode 2 seconds later.' },
  harpoon: { name: 'Harpoon', cost: 60, mech: 'hunter', kind: 'shot', dmg: 15, cd: 1.3, mag: 4, rl: 3, speed: 880, range: 430, spread: 0, r: 6, pull: .9, pack: 25, blurb: 'Spears a mech and drags it towards you.' },
  coil: { name: 'Tesla Coil', cost: 1000, mech: 'hunter', kind: 'coil', dmg: 9, cd: 1, mag: 1, rl: 9, range: 190, hp: 48, time: 22, every: .45, most: 2, pack: 35, blurb: 'Stands on the floor and zaps enemies who come near.' },
  tar: { name: 'Tar Thrower', cost: 60, mech: 'tank', kind: 'lob', dmg: 6, cd: .8, mag: 3, rl: 4.5, speed: 400, near: 80, range: 380, charge: .8, pool: 72, time: 12, burn: 18, most: 3, pack: 25, blurb: 'Tar slows other mechs. The Flamethrower sets it on fire.' },
  arc: { name: 'Lightning Gun', cost: 150, mech: 'hunter', kind: 'arc', dmg: 8.4, cd: .2, mag: 36, rl: 2.6, range: 265, cone: .5, pack: 25, blurb: 'Locks on to an enemy in front of you.' },
  rail: { name: 'Railgun', cost: 6000, mech: 'hunter', kind: 'shot', dmg: 54, cd: 1.4, mag: 4, rl: 3.6, speed: 1500, range: 1300, spread: 0, r: 4, pack: 35, blurb: 'Long range and very high damage.' },
  gatling: { name: 'Gatling Gun', cost: 150, mech: 'tank', kind: 'shot', dmg: 4.2, cd: .075, mag: 110, rl: 3.2, speed: 720, range: 470, spread: .12, r: 3, pack: 25, blurb: 'A storm of bullets. Not very accurate.' },
  plasma: { name: 'Plasma Cannon', cost: 6000, mech: 'tank', kind: 'shot', dmg: 46, cd: 1.2, mag: 5, rl: 3.8, speed: 330, range: 680, spread: 0, r: 11, splash: 80, pack: 35, blurb: 'A slow ball of energy with a large blast.' }
};
const CLASS = { scout: ['mine', 'shotgun', 'sticky', 'laser'], hunter: ['harpoon', 'arc', 'coil', 'rail'], tank: ['tar', 'gatling', 'shock', 'plasma'] }; // slots 4, 5, 7 and 9
export const slots = m => ['saw', 'gun', 'cannon', CLASS[m][0], CLASS[m][1], 'flame', CLASS[m][2], 'rocket', CLASS[m][3]];
export const free = id => id === 'saw' || id === 'gun';   // weapons with unlimited ammo

export const MAX_UP = 10;
export const upCost = l => Math.round(50 * Math.pow(l, 1.75) / 10) * 10;
export const power = l => 1 + .06 * (l - 1);
export const magOf = (id, l) => { const m = WEAPONS[id].mag; return m && Math.max(m + (m < 3 ? Math.floor((l - 1) / 3) : 0), Math.round(m * (1 + .1 * (l - 1)))); };
export const armorHp = (m, l) => Math.round(MECHS[m].hp * (1 + .06 * (l - 1)));
export const shieldHp = l => 20 + 7 * (l - 1);

// Paint only colours the trim. The mechs themselves stay bare metal.
export const PAINTS = [ // div: the division you must have reached. goal: the goal in Salvage Run that unlocks it
  { id: 'steel', name: 'Grey', div: 0, b: '#6f7376' }, { id: 'sand', name: 'Sand', div: 0, b: '#a08c66' }, { id: 'olive', name: 'Olive', div: 1, b: '#5f6a34' }, { id: 'blue', name: 'Blue', div: 1, b: '#2f5779' },
  { id: 'red', name: 'Red', div: 2, b: '#8f2f22' }, { id: 'yellow', name: 'Yellow', div: 3, b: '#c79a22' }, { id: 'white', name: 'White', div: 4, b: '#c9c6bb' }, { id: 'black', name: 'Black', div: 5, b: '#1d1e20' },
  { id: 'orange', name: 'Orange', goal: 'courier', b: '#b9561a' }, { id: 'teal', name: 'Teal', goal: 'full', b: '#1d6f6c' }, { id: 'navy', name: 'Navy', goal: 'elite', b: '#22305a' }, { id: 'maroon', name: 'Maroon', goal: 'solo', b: '#551b20' },
  { id: 'brass', name: 'Brass', goal: 'bosses', b: '#8a6a2e' }, { id: 'purple', name: 'Purple', goal: 'risk', b: '#5a3c80' }, { id: 'mint', name: 'Mint', goal: 'scrap', b: '#7fae93' }, { id: 'pink', name: 'Pink', goal: 'guns', b: '#b8607e' }, { id: 'rust', name: 'Rust', goal: 'day', b: '#7d3d1e' }, { id: 'pine', name: 'Pine', goal: 'mate', b: '#1f4a34' }, { id: 'gold', name: 'Gold', goal: 'top', b: '#e2b13c' }
];

// Skill rating. Destroying a mech raises it, being destroyed lowers it. It decides which division you fight in.
export const DIVISIONS = ['Recruit', 'Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'General'], DIV = 200;
export const divOf = r => Math.max(0, Math.min(DIVISIONS.length - 1, Math.floor(r / DIV)));
export const divStay = (r, now) => r < now * DIV && r >= now * DIV - 40 ? now : divOf(r);   // a small margin before you drop a division
export const divLevel = d => 1 + d * 2;                                // 1 to 11, scales rewards
export const botGear = d => Math.min(MAX_UP, 1 + Math.round(d * 1.8)); // upgrade level of the bots there
export const gearCap = d => Math.min(MAX_UP, botGear(d) + 1);        // the best level bots have there, and the limit for stronger players who go back down
export const expected = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));
export const FLOORS = ['plate', 'grate', 'dust', 'sand', 'lava', 'ice', 'stone'];
export const sector = (x, y) => 'ABC'[y] + (x + 1);
