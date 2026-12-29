// Computer players. They press the same buttons as everyone else and follow the same rules.
import { W, H, WEAPONS, MECHS, PAINTS, DIV, botGear, slots, magOf } from '../public/shared/defs.js';
import { GATES, cast, tarred, wrap, UP, DOWN, LEFT, RIGHT, FIRE, SPECIAL, RELOAD, AIM } from '../public/shared/sim.js';

const NAMES = 'Nova Blitz Echo Viper Falcon Rusty Hammer Pixel Turbo Ghost Maverick Diesel Bolt Raven Ziggy Tango Cobra Shadow Rocky Ace Badger Comet Dash Duke Flint Frost Grim Hawk Iron Jett Jinx Koda Lynx Max Nitro Onyx Otto Puma Quake Razor Rex Rogue Sable Scout77 Sparky Spike Storm Tank22 Titan Vector Volt Wolf Zed Zero Mako Buster Crusher Digger Fuse Gears Hopper Kilo Lucky Marlin Moose Piston Ratchet Rivet Sarge Slate Smokey Tex Wrench Yeti Anvil Bandit Chief Cricket Dozer Ember Fang Gizmo Havoc'.split(' ');
const rand = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];

export function recruit(div, taken) {
  let name = any(NAMES); for (let i = 0; taken.has(name) && i < 40; i++) name = any(NAMES); if (taken.has(name)) name += Math.floor(rand(10, 99));
  const mech = any(Object.keys(MECHS)), up = botGear(div), arms = {}, vary = () => Math.max(1, Math.min(10, up + Math.floor(rand(-1, 2))));
  // Bots get weapons in the order players unlock them: only the basic ones in the first division, everything in the last.
  const L = slots(mech), have = [[L[2], .45], [L[3], .5], [L[4], .6], [L[5], .55], [L[6], .55], [L[7], .55], [L[8], .55]]; for (const id of [L[0], L[1]]) arms[id] = { p: vary(), m: vary(), a: 1 };
  have.slice(0, [1, 3, 4, 5, 6, 7][div]).forEach(([id, k]) => { if (Math.random() < k) arms[id] = { p: vary(), m: vary(), a: 1 }; });
  return { name, tag: 'BOT', mech, div, rating: div * DIV + rand(40, 160), paint: any(PAINTS.filter(p => p.div <= div)).id, arms, armor: vary(), shield: vary(), special: Math.random() < div * .19 ? div : 0, start: Math.round(rand(0, 40 + div * 50)), bot: { skill: .12 + div * .17, t: 0, stay: rand(20, 70), goal: rand(120, 380) * (1 + div * .4) } }; // goal: leaves with its loot once it carries this much
}

/* ---------- finding a way round the walls ---------- */
const C = 40, NX = W / C, NY = H / C, cell = (x, y) => Math.max(0, Math.min(NY - 1, y / C | 0)) * NX + Math.max(0, Math.min(NX - 1, x / C | 0));
function grid(A) { return A.nav ||= Uint8Array.from({ length: NX * NY }, (_, i) => { const x = (i % NX + .5) * C, y = ((i / NX | 0) + .5) * C; return A.obs.some(o => Math.hypot(Math.max(0, Math.abs(o.x - x) - o.w), Math.max(0, Math.abs(o.y - y) - o.h)) < 26) ? 1 : 0; }); }
const open = (A, x0, y0, x1, y1) => !cast(A, x0, y0, x1, y1, 25);
export function route(A, x, y, tx, ty) { // next point to walk to
  if (open(A, x, y, tx, ty)) return [tx, ty]; const g = grid(A), from = new Int16Array(g.length).fill(-1), start = cell(tx, ty), goal = cell(x, y), q = [start]; from[start] = start;
  for (let i = 0; i < q.length && from[goal] < 0; i++) { const c = q[i], cx = c % NX; for (const [n, ok] of [[c - 1, cx > 0], [c + 1, cx < NX - 1], [c - NX, c >= NX], [c + NX, c < g.length - NX]]) if (ok && from[n] < 0 && (!g[n] || n === goal)) { from[n] = c; q.push(n); } }
  if (from[goal] < 0) return [tx, ty]; let c = goal, best = from[c]; for (let i = 0; i < 9 && c !== start; i++) { c = from[c]; if (!open(A, x, y, (c % NX + .5) * C, ((c / NX | 0) + .5) * C)) break; best = c; } return [(best % NX + .5) * C, ((best / NX | 0) + .5) * C];
}

const TRICKS = ['harpoon', 'coil', 'tar', 'sticky']; // for setting up a fight rather than winning one: used now and then
function choose(room, e, f, d) { // a sensible weapon for the distance
  const ok = id => e.arms[id] && (id === 'saw' || e.mag[id] > 0 || !e.inf && e.arms[id].a > 0), stuck = tarred(room.A, f.s, f.id), now = Math.random() < .25 + .3 * e.bot.skill;
  if (stuck && d < 160 && ok('flame')) return 'flame'; if (now && d < 180 && ok('coil') && !room.coils.some(c => c.o === e)) return 'coil'; if (now && !stuck && d > 90 && d < 340 && ok('tar')) return 'tar'; if (now && d > 150 && d < 400 && ok('harpoon')) return 'harpoon'; if (now && d < 190 && ok('sticky')) return 'sticky';
  const list = d < 60 ? ['saw', 'shotgun', 'flame', 'shock'] : d < 165 ? ['shock', 'flame', 'shotgun', 'arc', 'gatling', 'rocket', 'gun'] : d < 270 ? ['arc', 'shotgun', 'gatling', 'plasma', 'laser', 'cannon', 'gun'] : ['rail', 'laser', 'rocket', 'cannon', 'gatling', 'plasma', 'gun'];
  return list.find(ok) || 'gun';
}

export function think(room, e) {
  const b = e.bot, s = e.s, A = room.A; b.stay -= 1 / 40; b.wt = (b.wt || 0) - 1 / 40; b.dodge = (b.dodge || 0) - 1 / 40;
  for (const id of TRICKS) if (e.arms[id] && e.w !== id && !e.mag[id] && Math.random() < 1 / 800) e.mag[id] = magOf(id, e.arms[id].m); // about every 20 seconds
  if (--b.t <= 0) {
    b.t = 12 + Math.floor(Math.random() * 10); let foe = null, bd = 1e9;
    for (const q of room.ents) { if (q === e || q.dead || q.prot > .5) continue; const d = Math.hypot(q.s.x - s.x, q.s.y - s.y), see = !cast(A, s.x, s.y, q.s.x, q.s.y); let v = d * (see ? 1 : 1.8); if (q === e.foe && room.tick - e.foeT < 160) v *= .5; if (q === b.foe) v *= .8; if (q.conn && q.div === 0) v *= 1.5; if (v < bd && (see || d < 420)) { bd = v; foe = q; } }
    b.foe = foe; b.see = foe && !cast(A, s.x, s.y, foe.s.x, foe.s.y); b.err = rand(-1, 1) * (.24 * (1 - b.skill) + .02); const weak = e.hp < e.max * .35;
    let go = null; if (b.exit != null && (!A.gates[b.exit])) b.exit = null; if (b.exit == null && b.stay < 0 && !e.bt) { b.exit = room.world.route(room); if (b.exit == null) b.stay = rand(5, 10); }
    if (b.exit != null) go = GATES[b.exit]; const free = room.items.filter(c => !room.kept(c, e)), far = c => Math.hypot(c.x - s.x, c.y - s.y), item = free.sort((p, q) => far(p) - far(q))[0], loot = [...room.crates.map(c => [Math.hypot(c.x - s.x, c.y - s.y) + 60, c])].sort((p, q) => p[0] - q[0]), near = loot[0]; b.box = null; b.fetch = false;
    if (!go && item && (!foe || !b.see || (far(item) < 280 && e.hurtT > 1.5))) { go = item; b.fetch = true; } // loose loot comes first, unless somebody is shooting
    // A coil next to you has to go.
    if (!go && near && (weak || !foe || near[0] < 150) && near[0] < 700) go = near[1]; if (go?.box) b.box = go; const coil = room.coils.find(c => c.o !== e && far(c) < 230 && !cast(A, s.x, s.y, c.x, c.y)); if (coil && (!foe || !b.see)) b.box = coil; if (!go && foe && !b.see) go = foe.s;
    if (!go && !foe) { if (!b.spot || Math.hypot(b.spot.x - s.x, b.spot.y - s.y) < 50 || Math.random() < .02) b.spot = A.zone && Math.random() < .5 ? A.zone : room.openSpot(30); go = b.spot; }
    b.go = go ? route(A, s.x, s.y, go.x, go.y) : null; if (b.last && go && Math.hypot(b.last[0] - s.x, b.last[1] - s.y) < 3 && !foe) { b.dodge = .5; b.dir = rand(-Math.PI, Math.PI); } b.last = [s.x, s.y];
  }
  // The same controls as a player with a mouse: walk any way, aim on its own. Aim is slower and shakier in the lower divisions.
  let k = AIM, face = null, mx = 0, my = 0; const f = b.foe && !b.foe.dead ? b.foe : null, walk = (x, y) => { const d = Math.hypot(x - s.x, y - s.y) || 1; mx = (x - s.x) / d; my = (y - s.y) / d; }, off = () => Math.abs(wrap(face - s.h));
  if ((b.flip = (b.flip || 0) - 1 / 40) <= 0) { b.flip = rand(.5, 1.8); b.side = Math.random() < .5 ? 1 : -1; b.strafe = Math.random() < .3 + .7 * b.skill; }
  if (f && b.see) {
    const dx = f.s.x - s.x, dy = f.s.y - s.y, d = Math.hypot(dx, dy) || 1; if (b.wt <= 0) { b.wt = rand(.7, 1.6); room.pick(e, choose(room, e, f, d)); } const D = WEAPONS[e.w], lead = D.speed ? d / D.speed * b.skill : 0; face = Math.atan2(dy + f.s.vy * lead, dx + f.s.vx * lead) + b.err + (D.kind === 'mine' ? Math.PI : 0); // mines drop behind
    const reach = D.kind === 'mine' ? d < 170 : D.kind === 'shock' ? d < D.range : d < (D.range || 400) + 10; if (reach && (off() < .13 + 18 / d || D.kind === 'shock' || D.kind === 'mine') && !e.shield) k |= FIRE;
    if (D.kind === 'lob') { const need = (d * (1 + b.err * 1.6) - D.near) / (D.range - D.near); k &= ~FIRE; if (e.charge < need || (off() > .2 && e.charge > 0)) k |= FIRE; }
    if (b.go && (b.exit != null || b.fetch)) walk(...b.go); else { // keep a good distance and move sideways, but not into walls
      const want = D.kind === 'melee' ? 40 : D.range ? Math.min(D.range * .62, 330) : 140, back = e.hp < e.max * .35 && b.skill > .4 && D.kind !== 'melee', r = d > want + 40 && !back ? 1 : d < want - 60 || back ? -1 : 0, ux = dx / d, uy = dy / d, go = t => [ux * r - uy * t, uy * r + ux * t], clear = v => !cast(A, s.x, s.y, s.x + v[0] * 50, s.y + v[1] * 50, 24); let v = go(b.strafe ? b.side : 0); if ((v[0] || v[1]) && !clear(v)) { b.side = -b.side; v = go(b.side); if (!clear(v)) v = go(0); } [mx, my] = v;
    }
    if (e.special > 0 && !e.spcd && Math.random() < .02 * b.skill && (e.M.special === 'missile' ? d < 420 : e.hurtT < 1)) k |= SPECIAL;
  } else if (b.dodge > 0) { mx = Math.cos(b.dir); my = Math.sin(b.dir); }
  else if (b.box && (room.crates.includes(b.box) || room.coils.includes(b.box)) && Math.hypot(b.box.x - s.x, b.box.y - s.y) < 230 && !cast(A, s.x, s.y, b.box.x, b.box.y)) { // break it open from here
    const dx = b.box.x - s.x, dy = b.box.y - s.y, d = Math.hypot(dx, dy); if (b.wt <= 0) { b.wt = 1; room.pick(e, d < 60 ? 'saw' : 'gun'); } face = Math.atan2(dy, dx); if (d > (e.w === 'saw' ? 40 : 150)) walk(b.box.x, b.box.y); if (off() < .1 && (e.w !== 'saw' || d < 60)) k |= FIRE;
  } else if (b.go) walk(...b.go);
  if (mx > .38) k |= RIGHT; else if (mx < -.38) k |= LEFT; if (my > .38) k |= DOWN; else if (my < -.38) k |= UP; if (face === null && (mx || my)) face = Math.atan2(my, mx);
  b.aim ??= s.h; if (face !== null) { const t = (2.2 + 6 * b.skill) / 40; b.aim = wrap(b.aim + Math.max(-t, Math.min(t, wrap(face - b.aim)))); } e.aim = b.aim;
  if (!f && e.mag[e.w] < WEAPONS[e.w].mag * .5) k |= RELOAD; // top up between fights
  return k;
}
