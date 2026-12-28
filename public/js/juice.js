// The parts of the display that make things feel good or bad: flying coins, kill banners, red edges and the losses when you are destroyed.
import { play } from './audio.js';

const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2, num = n => Math.round(n).toLocaleString('en');
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SCALE = [0, 2, 4, 7, 9, 12]; // each coin that lands is a step higher
const make = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; };
let art = null;
function sprites() {
  if (art) return art; const disc = (rim, a, b, mark) => make(64, 64, c => { const g = c.createLinearGradient(12, 6, 52, 58); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, rim); c.fillStyle = rim; c.beginPath(); c.arc(32, 32, 30, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(32, 32, 26, 0, TAU); c.fill(); c.strokeStyle = rim; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, 19, 0, TAU); c.stroke(); mark(c); });
  const glow = col => make(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const nut = make(64, 64, c => { const g = c.createLinearGradient(8, 4, 54, 60); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#b9c6ce'); g.addColorStop(1, '#5d6a72'); c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(32 + Math.cos(i * TAU / 6) * 29, 32 + Math.sin(i * TAU / 6) * 29); c.closePath(); c.moveTo(43, 32); c.arc(32, 32, 11, 0, TAU, true); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2c3338'; c.stroke(); });
  const edge = make(320, 182, c => { c.scale(1, 182 / 320); const g = c.createRadialGradient(160, 160, 88, 160, 160, 205); g.addColorStop(0, 'rgba(200,10,0,0)'); g.addColorStop(1, 'rgba(200,10,0,.95)'); c.fillStyle = g; c.fillRect(0, 0, 320, 320); });
  return art = { c: disc('#8a5a00', '#fff3b0', '#ffc62e', c => { c.fillStyle = '#8a5a00'; c.font = 'bold 27px Michroma, sans-serif'; c.textAlign = 'center'; c.fillText('Z', 32, 42); }), s: nut, gc: glow('rgba(255,190,40,.8)'), gs: glow('rgba(150,205,255,.55)'), edge };
}

/* Coins jump out of something, hang for a moment and fly to a target. Each one carries a part of the amount, so the counter climbs as they land. */
export class Coins {
  constructor(target, landed) { this.p = []; this.pop = []; this.target = target; this.landed = landed; this.n = 0; this.quiet = 9; this.held = { c: 0, s: 0 }; }
  burst(x, y, amount, kind, o = {}) {
    if (amount <= 0) return; const n = Math.min(amount, o.n || (kind === 'c' ? Math.round(Math.min(30, 6 + amount / 9)) : Math.round(Math.min(12, 2 + amount / 3)))), wide = o.wide || 1; this.held[kind] += amount;
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 210) * wide; this.p.push({ kind, v: Math.floor(amount * (i + 1) / n) - Math.floor(amount * i / n), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .55 - rnd(90, 230), g: y + rnd(4, 40) * wide, t: 0, go: (o.wait ?? .42) + i * (o.gap ?? Math.min(.045, .9 / n)) + (kind === 's' ? .12 : 0), d: o.d || rnd(.3, .38), spin: rnd(0, 6), vs: rnd(9, 17), r: (kind === 'c' ? 8.5 : 8) * (o.size || 1), bend: rnd(-70, 70) }); }
  }
  // Coins you lose: they scatter, turn grey and are gone.
  spill(x, y, n, kind) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(120, 420); this.p.push({ lost: true, kind, v: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .55 - rnd(120, 330), g: y + rnd(0, 80), t: 0, d: rnd(1.6, 2.6), spin: rnd(0, 6), vs: rnd(9, 17), r: 8.5 }); } }
  clear() { this.p.length = this.pop.length = 0; this.held.c = this.held.s = 0; }
  step(dt) {
    this.quiet += dt; if (this.quiet > 1.1) this.n = 0; const to = this.p.length ? this.target() : null;
    this.p = this.p.filter(q => {
      q.t += dt; q.spin += q.vs * dt; if (q.lost || q.t < q.go) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > q.g && q.vy > 0) { q.y = q.g; q.vy *= -.42; q.vx *= .6; } return !q.lost || q.t < q.d; }
      if (q.fx === undefined) { q.fx = q.x; q.fy = q.y; } const k = Math.min(1, (q.t - q.go) / q.d), e = k * k * (1.6 - .6 * k), mx = (q.fx + to[0]) / 2 + q.bend, my = Math.min(q.fy, to[1]) - 46; q.x = (1 - e) ** 2 * q.fx + 2 * e * (1 - e) * mx + e * e * to[0]; q.y = (1 - e) ** 2 * q.fy + 2 * e * (1 - e) * my + e * e * to[1]; if (k < 1) return true;
      this.held[q.kind] = Math.max(0, this.held[q.kind] - q.v); this.pop.push({ x: q.x, y: q.y, t: 0, kind: q.kind }); if (this.quiet > .035) { const i = Math.min(this.n++, 11), semi = SCALE[i % 6] + (i >= 6 ? 12 : 0); if (q.kind === 'c') play('coin', .5, 0, .84 * 2 ** (semi / 12)); else play('pick', .55, 0, .9 * 2 ** (semi / 24)); this.quiet = 0; } this.landed(q.kind, q.v); return false;
    });
    this.pop = this.pop.filter(q => (q.t += dt) < .28);
  }
  draw(c) {
    const S = sprites(); c.save(); c.globalCompositeOperation = 'lighter'; for (const q of this.p) if (!q.lost) { const r = q.r * 2.3; c.globalAlpha = .7; c.drawImage(S['g' + q.kind], q.x - r, q.y - r, r * 2, r * 2); } for (const q of this.pop) { const k = q.t / .28, r = 14 + 26 * k; c.globalAlpha = .8 * (1 - k); c.drawImage(S['g' + q.kind], q.x - r, q.y - r, r * 2, r * 2); } c.globalCompositeOperation = 'source-over';
    for (const q of this.p) { const w = Math.max(.16, Math.abs(Math.cos(q.spin))) * q.r; c.globalAlpha = q.lost ? Math.max(0, 1 - q.t / q.d) * .75 : 1; if (q.lost) c.filter = 'grayscale(.8) brightness(.8)'; c.drawImage(S[q.kind], q.x - w, q.y - q.r, w * 2, q.r * 2); if (q.lost) c.filter = 'none'; } c.restore();
  }
}

const big = (c, s, x, y, size, fill, k = 1, a = 1, font = 'Michroma, sans-serif') => { c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(k, k); c.font = size + 'px ' + font; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = Math.max(4, size / 5); c.strokeText(s, 0, 0); if (Array.isArray(fill)) { const g = c.createLinearGradient(0, -size * .8, 0, 0); fill.forEach((f, i) => g.addColorStop(i / (fill.length - 1), f)); c.fillStyle = g; } else c.fillStyle = fill; c.fillText(s, 0, 0); c.restore(); };
const GOLD = ['#fff6c8', '#ffd23c', '#e88a10'], RED = ['#ffd0c0', '#ff4a2c', '#a81408'], pop = (t, d = .16, over = .7) => t < d ? 1 + over * (1 - t / d) ** 2 : 1, fade = (t, end, d = .35) => Math.max(0, Math.min(1, (end - t) / d));

/* Everything of this kind that is on screen during a run. */
export class Juice {
  constructor(where) { this.where = where; this.sum = { c: 0, s: 0, t: 9, hit: 9 }; this.coins = new Coins(where, (k, v) => { const u = this.sum; if (u.t > 1.6) u.c = u.s = 0; u[k] += v; u.t = 0; u.hit = 0; }); this.ko = null; this.kills = 0; this.since = 99; this.marks = []; this.shake = 0; this.push = 0; this.red = 0; this.white = 0; this.stop = 0; this.dead = null; this.beat = 0; }
  jolt(v) { if (!calm) this.shake = Math.min(1, this.shake + v); }
  hurt(v) { this.red = Math.min(1, this.red + v); this.jolt(v * .5); }
  hit(x, y) { this.marks.push({ x, y, t: 0, d: .14, r: 7 }); if (this.marks.length > 8) this.marks.shift(); }
  // You destroyed someone. Kills close together count up.
  kill(name, x, y) {
    this.kills = this.since < 9 ? this.kills + 1 : 1; this.since = 0; const n = this.kills; this.ko = { t: 0, n, name, title: n < 2 ? 'Destroyed' : ['', '', 'Double kill', 'Triple kill'][n] || n + ' kills in a row' }; this.marks.push({ x, y, t: 0, d: .5, r: 26, kill: true }); this.stop = calm ? 0 : .07; this.jolt(.55 + Math.min(.3, n * .06)); this.push = 1; this.white = .22;
    play('boom', 1, 0, .58); play('crash', .75, 0, 1.12); play('rail', .4, 0, .7); if (n > 1) play('level', .55, 0, Math.min(1.5, 1 + (n - 2) * .12));
  }
  done(title) { this.ko = { t: 0, n: 1, name: '', title }; this.push = 1; this.jolt(.5); this.white = .18; play('boom', 1, 0, .6); play('crash', .7, 0, 1.05); }
  rating(d) { if (this.ko && this.ko.t < 1) this.ko.r = d; if (this.dead) this.dead.r = d; }
  // You were destroyed: everything you carried is counted down to nothing.
  die(by, loss, x, y) { const L = loss || {}; this.dead = { t: 0, by, n: L.n || 0, s: L.s || 0, a: L.a, h: L.h, tick: 0 }; this.ko = null; this.kills = 0; this.coins.clear(); this.sum.t = 9; this.coins.spill(x, y, Math.min(34, Math.ceil((L.n || 0) / 14)), 'c'); this.coins.spill(x, y, Math.min(14, Math.ceil((L.s || 0) / 4)), 's'); this.shake = calm ? 0 : 1; this.red = 1; this.white = .5; play('boom', 1, 0, .42); play('sink', 1, 0, .62); play('ouch', .9, 0, .6); }
  back() { this.dead = null; this.red = 0; }
  step(dt, hp) {
    this.since += dt; this.sum.t += dt; this.sum.hit += dt; this.stop = Math.max(0, this.stop - dt); this.shake = Math.max(0, this.shake - dt * (this.dead ? .7 : 1.9)); this.push = Math.max(0, this.push - dt * 4); this.white = Math.max(0, this.white - dt * 2.2); this.red = Math.max(0, this.red - dt * 1.7); if (this.ko && (this.ko.t += dt) > 1.9) this.ko = null; this.marks = this.marks.filter(m => (m.t += dt) < m.d);
    this.low = !this.dead && hp > 0 && hp < .3 ? 1 : 0; if (this.low) { this.beat += dt * (hp < .15 ? 1.9 : 1.35); if (this.beat > 1) { this.beat -= 1; play('step', .55, 0, .5); } } else this.beat = 0;
    const D = this.dead; if (D) { D.t += dt; const k = this.left(); if (k < 1 && k > 0 && D.n + D.s && (D.tick -= dt) <= 0) { D.tick = .075; play('coin', .4, 0, .5 + .75 * k); } } this.coins.step(dt);
  }
  left() { const k = Math.max(0, Math.min(1, (this.dead.t - .8) / 1.2)); return 1 - k * k * (3 - 2 * k); }
  camera(cam) { const s = this.shake ** 2, t = performance.now() / 1000; if (s > .0004) { cam.translateX(Math.sin(t * 71) * s * 26); cam.translateY(Math.sin(t * 83 + 2) * s * 22); cam.rotateZ(Math.sin(t * 57 + 1) * s * .012); } if (this.push && !calm) cam.translateZ(-70 * this.push ** 2); cam.updateMatrixWorld(); }
  draw(c, cur) {
    const S = sprites(), low = this.low ? .28 + .3 * Math.exp(-this.beat * 5) : 0, r = Math.min(1, Math.max(this.red * .85, low)); if (r > .01) { c.globalAlpha = r; c.drawImage(S.edge, 0, 0, 1280, 728); c.globalAlpha = 1; } if (this.white > .01) { c.fillStyle = `rgba(255,${this.dead ? '90,60' : '244,214'},${this.white})`; c.fillRect(0, 0, 1280, 728); }
    c.lineCap = 'round'; for (const m of this.marks) { const k = m.t / m.d, R = m.r * (m.kill ? .7 + .7 * Math.min(1, k * 4) : 1), at = m.kill || !cur ? [[m.x, m.y]] : [cur]; for (const [x, y] of m.kill && cur ? [...at, cur] : at) { const q = m.kill && x === cur?.[0] ? R * .62 : R; c.globalAlpha = 1 - k * k; for (const [w, s] of [[m.kill ? 8 : 4, 'rgba(0,0,0,.7)'], [m.kill ? 4.5 : 2, m.kill ? '#ff4a2c' : '#ffffff']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(x + a * q * .42, y + b * q * .42); c.lineTo(x + a * q, y + b * q); } c.stroke(); } } } c.globalAlpha = 1; c.lineCap = 'butt';
    if (this.ko) { const K = this.ko, a = fade(K.t, 1.9), n = Math.min(5, K.n); big(c, K.title, 640, 172, 27 + n * 4, K.n > 1 ? GOLD : ['#ffffff', '#ffe9b0', '#ffb84a'], pop(K.t, .2, .9), a); big(c, K.name + (K.r ? '   rating ' + (K.r > 0 ? '+' : '') + Math.round(K.r) : ''), 640, 200, 13, '#f4f2ea', 1, a * Math.min(1, K.t * 6), 'Verdana, sans-serif'); }
    this.coins.draw(c); const u = this.sum; if (u.t < 1.6 && !this.dead) { const [x, y] = this.where(), a = fade(u.t, 1.6, .4), size = Math.min(40, 19 + Math.sqrt(u.c) * .95), Y = y - 62 - Math.max(0, u.t - .9) * 26; if (u.c) big(c, '+' + num(u.c), x, Y, Math.round(size), GOLD, pop(u.hit, .11, .22), a); if (u.s) big(c, '+' + num(u.s) + ' salvage', x, Y + 18, 13, ['#ffffff', '#b9d2de'], u.c ? 1 : pop(u.hit, .11, .22), a); }
  }
  // Drawn over everything else while you are out.
  end(c, secs, text) {
    const D = this.dead; if (!D) return; const a = Math.min(1, D.t * 2.5), k = this.left(), rows = [D.n && [num(D.n * k) + ' credits', k, '#ffc93c'], D.s && [num(D.s * k) + ' salvage', k, '#d5dee4'], D.a && ['All your ammo', 0], D.h && [num(D.h) + ' salvage from your hangar', 0], D.r < -.4 && ['Rating ' + Math.round(D.r), 0]].filter(Boolean), H = 176 + rows.length * 25, y = 364 - H / 2;
    c.globalAlpha = a; const g = c.createLinearGradient(0, y - 40, 0, y + H + 40); g.addColorStop(0, 'rgba(20,0,0,0)'); g.addColorStop(.18, 'rgba(20,2,0,.86)'); g.addColorStop(.82, 'rgba(20,2,0,.86)'); g.addColorStop(1, 'rgba(20,0,0,0)'); c.fillStyle = g; c.fillRect(0, y - 40, 1280, H + 80); c.globalAlpha = 1;
    big(c, 'Destroyed', 640, y + 62, 48, RED, pop(D.t, .3, 1.4), a); if (D.by) big(c, 'by ' + D.by, 640, y + 90, 15, '#f0ede2', 1, a, 'Verdana, sans-serif'); if (rows.length) big(c, 'You lost', 640, y + 122, 12, '#bdb9ab', 1, a * Math.min(1, Math.max(0, D.t - .4) * 4), 'Verdana, sans-serif');
    rows.forEach(([s, q, col], i) => big(c, s, 640 + (q > 0 && q < 1 && !calm ? rnd(-1.5, 1.5) : 0), y + 147 + i * 25, 18, q > .02 && col ? col : '#ff5a3c', 1, a * Math.min(1, Math.max(0, D.t - .5 - i * .12) * 5), 'Verdana, sans-serif')); big(c, (text || 'Back to the hangar in ' + secs) + (secs > 1 ? ' seconds' : ' second'), 640, y + H - 6, 12, '#bdb9ab', 1, a, 'Verdana, sans-serif');
  }
}

/* Coming home with a haul: the coins pour out of the middle of the screen into the counter at the top right. */
export function payday(box, n, s, best, tick) {
  document.getElementById('payday')?.remove(); const cv = document.createElement('canvas'), k = Math.min(2, Math.max(1, devicePixelRatio || 1) * Math.max(1, box.getBoundingClientRect().width / 1280)); cv.id = 'payday'; cv.width = 1280 * k; cv.height = 800 * k; box.append(cv); const c = cv.getContext('2d'), sum = { c: 0, s: 0, hit: 9 }; let t = 0, last = performance.now(), end = null, on = true; const finish = () => { if (!on) return; on = false; cv.remove(); tick(0, 0); };
  const coins = new Coins(() => [1226, 40], (kind, v) => { sum[kind] += v; sum.hit = 0; tick(coins.held.c, coins.held.s); }), big_ = n + s * 8 >= 400, count = Math.min(60, 12 + Math.sqrt(n) * 1.5); coins.burst(640, 470, n, 'c', { n: Math.round(count), wide: 1.7, wait: .7, gap: Math.min(.05, 1.7 / count), d: .5, size: 1.5 }); coins.burst(640, 470, s, 's', { n: Math.round(Math.min(18, 3 + s / 4)), wide: 1.5, wait: .95, gap: .07, d: .5, size: 1.5 }); tick(n, s); play('crash', .5, 0, 1.3); play('buy', .8, 0, .8);
  const frame = now => {
    if (!on) return; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; sum.hit += dt; coins.step(dt); if (!coins.p.length && end === null) { end = t; play('buy', 1); play('level', big_ || best ? .8 : .45); } const a = Math.min(1, t * 5) * (end === null ? 1 : fade(t, end + 1.5, .4)); if (end !== null && t > end + 1.5) return finish();
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1280, 800); c.globalAlpha = a * .88; const g = c.createLinearGradient(0, 230, 0, 620); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.3, '#000'); g.addColorStop(.7, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 230, 1280, 390); c.globalAlpha = 1; big(c, 'You brought home', 640, 318, 17, '#f4f2ea', 1, a); const P = end === null ? pop(sum.hit, .1, .12) : pop(t - end, .25, .35);
    if (n) big(c, '+' + num(sum.c), 640, 388, 60, GOLD, P, a); big(c, [n && 'credits', s && (n ? 'and ' : '') + num(sum.s) + ' salvage'].filter(Boolean).join('  '), 640, n ? 422 : 385, n ? 17 : 40, ['#ffffff', '#c4d6df'], 1, a); if (best && end !== null) big(c, 'Your best run so far', 640, 458, 18, ['#e8ffe0', '#6fe86a'], pop(t - end, .3, .8), a); coins.draw(c); requestAnimationFrame(frame);
  }; requestAnimationFrame(frame); return finish;
}
