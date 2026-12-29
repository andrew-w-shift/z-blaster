// A teammate you have freed. It walks, aims and picks upgrades like a player would, just not as well.
import { W, H, TICK } from '../public/shared/defs.js';
import { cast, wrap, FIRE, AIM } from '../public/shared/sim.js';
import { REACH } from '../public/shared/run.js';
import { route } from './bots.js';
import { walk, far, rand } from './wild.js';

const NEAR = { saw: 60, gun: 230, shotgun: 160, cannon: 240, flame: 120, arc: 190, gatling: 230, rocket: 260, laser: 290, sticky: 170, rail: 310, plasma: 250, harpoon: 230, tar: 200, mine: 90, shock: 130, coil: 150 }; // a good distance for every weapon

// Which card it takes: more for the weapon it has, then anything strong
export function choice(up, L) { const v = o => (o.k === 'route' ? 4 + o.n + up.w[o.id].reduce((a, b) => a + b, 0) * .2 : o.k === 'first' ? 2 : o.k === 'weapon' ? (Object.keys(up.w).length < 2 ? 4 : 1) : ['gold', 'duo', 'apex'].includes(o.k) ? 8 : o.id === 'armor' ? 4.5 : 3) + Math.random() * 1.6; return L.map((o, i) => [v(o), i]).sort((a, b) => b[0] - a[0])[0][1]; }

export function mate(R, e) {
  const B = e.brain ||= { t: 0, w: 0, turn: 1, off: 0 }, s = e.s; let mx = 0, my = 0, face = e.aim || 0, fire = false; const go = (x, y, stop = 0) => { if (Math.hypot(x - s.x, y - s.y) < stop) return; const [a, b] = route(R.A, s.x, s.y, x, y), d = Math.hypot(a - s.x, b - s.y) || 1; mx = (a - s.x) / d; my = (b - s.y) / d; };
  const people = R.people, boss = people.filter(q => !q.down).sort((a, b) => far(a.s, s) - far(b.s, s))[0], hurt = R.crew.find(q => q.down && q !== e);
  if (R.phase !== 'fight') { if (boss) go(boss.s.x, boss.s.y, 105); walk(e, mx, my, mx || my ? Math.atan2(my, mx) : face); return true; }
  if (--B.t <= 0) { B.t = 8; B.off = rand(-.11, .11); if (Math.random() < .08) B.turn = -B.turn; const L = R.foes.filter(q => !(q.shield > 0) && !q.under).map(q => [far(q.s, s) + (cast(R.A, s.x, s.y, q.s.x, q.s.y) ? 420 : 0) - (q.kind === 'pylon' || q.kind === 'mechanic' ? 160 : 0), q]).sort((a, b) => a[0] - b[0]); B.foe = L[0]?.[1]; }
  const q = B.foe && !B.foe.dead && B.foe.room === R ? B.foe : null;
  if (q) {
    const d = far(q.s, s) || 1, sum = id => e.up.w[id].reduce((a, b) => a + b, 0); if ((B.w -= 1) <= 0) { B.w = TICK * .8; const best = e.slot.map(id => { const D = e.W[id]; return [(sum(id) + 1) * (d <= (D.range || 110) ? 1 : .1) - (D.mag && e.mag[id] <= 0 ? 9 : 0), id]; }).sort((a, b) => b[0] - a[0])[0][1]; if (best !== e.w) R.pick(e, best); }
    const D = R.D(e, e.w), lead = D.speed ? d / D.speed * .8 : 0, ux = (q.s.x - s.x) / d, uy = (q.s.y - s.y) / d, keep = Math.max(NEAR[e.w] || 200, q.T.boss ? 180 : 0); face = Math.atan2(q.s.y + q.s.vy * lead - s.y, q.s.x + q.s.vx * lead - s.x) + B.off; fire = Math.abs(wrap(face - s.h)) < .3 && d < (D.range || 200) + 50 && !cast(R.A, s.x, s.y, q.s.x, q.s.y); if (D.kind === 'lob' && e.charge > Math.min(.95, (d - D.near) / (D.range - D.near))) fire = false;
    if (d > keep + 40) go(q.s.x, q.s.y); else { const t = B.turn * .8; mx = -uy * t; my = ux * t; for (const o of R.foes) { const g = far(o.s, s) || 1; if (g < 140) { mx -= (o.s.x - s.x) / g * (140 - g) / 60; my -= (o.s.y - s.y) / g * (140 - g) / 60; } } if (keep < 70) { mx = ux * (d > 50); my = uy * (d > 50); } }
  }
  if (boss && far(boss.s, s) > 520) go(boss.s.x, boss.s.y);
  const pad = R.pads?.filter(p => p.p < 1 && !people.some(o => far(o.s, p) < 62)).sort((a, b) => far(a, s) - far(b, s))[0], kit = e.hp < e.max * .5 && R.items.find(i => i.k === 1 && far(i, s) < 240); if (kit) go(kit.x, kit.y); if (pad) go(pad.x, pad.y, 34); if (R.cart && R.cart.on !== 2) go(R.cart.x, R.cart.y, 74);
  if (R.tool?.k === 'medic' && R.tool.p < 1 && e.hp < e.max * .35) go(R.tool.x, R.tool.y, REACH * .5);
  if (hurt) go(hurt.s.x, hurt.s.y, 40); // helping someone up comes before everything but staying alive
  if (R.ring && Math.hypot(s.x - W / 2, s.y - H / 2) > R.ring - 40) go(W / 2, H / 2);
  for (const w of R.warns) { const g = far(w, s) || 1; if (g < w.r + 36) { mx = (s.x - w.x) / g; my = (s.y - w.y) / g; } }
  for (const o of R.foes) { const F = o.brain; if (!(F.lane > 0 || F.run || F.sight > 0)) continue; const off = Math.cos(F.a) * (s.y - o.s.y) - Math.sin(F.a) * (s.x - o.s.x); if (Math.abs(off) < 80 && far(o.s, s) < 520) { mx = -Math.sin(F.a) * (Math.sign(off) || 1); my = Math.cos(F.a) * (Math.sign(off) || 1); } }
  if (s.x < 55 && mx < 0 || s.x > W - 55 && mx > 0) { mx = 0; my ||= 1; } if (s.y < 55 && my < 0 || s.y > H - 55 && my > 0) { my = 0; mx ||= 1; }
  if (R.tick % 40 === 0) { if (B.was && Math.hypot(B.was[0] - s.x, B.was[1] - s.y) < 6 && (mx || my)) { B.free = 20; B.dir = rand(0, 6.28); } B.was = [s.x, s.y]; } if (B.free > 0) { B.free--; mx = Math.cos(B.dir); my = Math.sin(B.dir); } // caught on a corner
  const n = Math.hypot(mx, my); if (n > 1) { mx /= n; my /= n; } walk(e, mx, my, face); if (fire) e.btn |= FIRE; return true;
}
