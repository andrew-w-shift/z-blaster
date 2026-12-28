// The parts of the display that make things feel good or bad: flying slugs and scrap, kill banners, red edges and the losses when you are destroyed.
import { play } from './audio.js';
import { payPanel } from './frame.js';

const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2, num = n => Math.round(n).toLocaleString('en');
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SCALE = [0, 2, 4, 7, 9, 12]; // each coin that lands is a step higher
const make = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; };
let art = null, sheet = null; const CELL = 64, STEPS = 16;
export const setBits = c => { sheet = c; }; // pictures of the turning parts, rendered from 3D models while the game loads
function sprites() {
  if (art) return art; const edge = make(320, 182, c => { c.scale(1, 182 / 320); const g = c.createRadialGradient(160, 160, 88, 160, 160, 205); g.addColorStop(0, 'rgba(200,10,0,0)'); g.addColorStop(1, 'rgba(200,10,0,.95)'); c.fillStyle = g; c.fillRect(0, 0, 320, 320); }); return art = { edge };
}
// row: 0 is a brass slug, 1 to 4 are scrap. turn: how far it has turned, in radians.
export function bit(c, row, turn, x, y, r) { if (sheet) c.drawImage(sheet, (Math.floor(turn / TAU * STEPS) % STEPS + STEPS) % STEPS * CELL, row * CELL, CELL, CELL, x - r, y - r, r * 2, r * 2); }
// Green figures on a dark display, like the rest of the console.
const MONO = '"Share Tech Mono", Consolas, monospace', lit = (c, s, x, y, size, col = '#b8ffb0', glow = '#35c23a', align = 'center') => { c.save(); c.font = size + 'px ' + MONO; c.textAlign = align; c.shadowColor = glow; c.shadowBlur = size * .3; c.fillStyle = col; c.fillText(s, x, y); c.restore(); };
const cut = (c, x, y, w, h, k) => { c.beginPath(); for (const [a, b] of [[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]]) c.lineTo(a, b); c.closePath(); };
function tag(c, x, y, k, a, rows) { // a small steel-framed display. rows: [text, size, colour]
  c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(k, k); let w = 0, h = 6; for (const [s, z] of rows) { c.font = z + 'px ' + MONO; w = Math.max(w, c.measureText(s).width); h += z + 1; } w += 22; c.shadowColor = '#000'; c.shadowBlur = 8; cut(c, -w / 2 - 3, -h - 3, w + 6, h + 6, 6); c.fillStyle = '#8f8775'; c.fill(); c.shadowBlur = 0; c.strokeStyle = '#17130d'; c.lineWidth = 1; c.stroke(); cut(c, -w / 2, -h, w, h, 4); c.fillStyle = '#0a1c0e'; c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < h; i += 3) c.fillRect(-w / 2, -h + i, w, 1.1); c.restore(); let Y = -h + 2; for (const [s, z, col] of rows) { Y += z; lit(c, s, 0, Y - z * .12, z, col); } c.restore();
}

/* Slugs and scrap jump out of something, hang for a moment and fly to a target. Each one carries a part of the amount, so the counter climbs as they land. */
export class Coins {
  constructor(target, landed) { this.p = []; this.pop = []; this.target = target; this.landed = landed; this.n = 0; this.quiet = 9; this.held = { c: 0, s: 0 }; }
  burst(x, y, amount, kind, o = {}) {
    if (amount <= 0) return; const n = Math.min(amount, o.n || (kind === 'c' ? Math.round(Math.min(30, 6 + amount / 9)) : Math.round(Math.min(12, 2 + amount / 3)))), wide = o.wide || 1; this.held[kind] += amount;
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 210) * wide; this.p.push({ kind, v: Math.floor(amount * (i + 1) / n) - Math.floor(amount * i / n), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .55 - rnd(90, 230), g: y + rnd(4, 40) * wide, t: 0, go: (o.wait ?? .42) + i * (o.gap ?? Math.min(.045, .9 / n)) + (kind === 's' ? .12 : 0), d: o.d || rnd(.3, .38), spin: rnd(0, 6), vs: rnd(6, 13), row: kind === 'c' ? 0 : 1 + i % 4, r: (kind === 'c' ? 11 : 12.5) * (o.size || 1), bend: rnd(-70, 70) }); }
  }
  // Coins you lose: they scatter, turn grey and are gone.
  spill(x, y, n, kind) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(120, 420); this.p.push({ lost: true, kind, v: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .55 - rnd(120, 330), g: y + rnd(0, 80), t: 0, d: rnd(1.6, 2.6), spin: rnd(0, 6), vs: rnd(6, 13), row: kind === 'c' ? 0 : 1 + i % 4, r: 11.5 }); } }
  clear() { this.p.length = this.pop.length = 0; this.held.c = this.held.s = 0; }
  step(dt) {
    this.quiet += dt; if (this.quiet > 1.1) this.n = 0; const to = this.p.length ? this.target() : null;
    this.p = this.p.filter(q => {
      q.t += dt; q.spin += q.vs * dt; if (q.lost || q.t < q.go) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > q.g && q.vy > 0) { q.y = q.g; q.vy *= -.42; q.vx *= .6; } return !q.lost || q.t < q.d; }
      if (q.fx === undefined) { q.fx = q.x; q.fy = q.y; } const k = Math.min(1, (q.t - q.go) / q.d), e = k * k * (1.6 - .6 * k), mx = (q.fx + to[0]) / 2 + q.bend, my = Math.min(q.fy, to[1]) - 46; q.x = (1 - e) ** 2 * q.fx + 2 * e * (1 - e) * mx + e * e * to[0]; q.y = (1 - e) ** 2 * q.fy + 2 * e * (1 - e) * my + e * e * to[1]; if (k < 1) return true;
      this.held[q.kind] = Math.max(0, this.held[q.kind] - q.v); this.pop.push({ x: q.x, y: q.y, t: 0, kind: q.kind, a: rnd(0, TAU) }); if (this.quiet > .035) { const i = Math.min(this.n++, 11), semi = SCALE[i % 6] + (i >= 6 ? 12 : 0); if (q.kind === 'c') play('coin', .5, 0, .84 * 2 ** (semi / 12)); else play('pick', .55, 0, .9 * 2 ** (semi / 24)); this.quiet = 0; } this.landed(q.kind, q.v); return false;
    });
    this.pop = this.pop.filter(q => (q.t += dt) < .28);
  }
  draw(c) {
    c.save(); for (const q of this.p) { const lie = q.lost || q.t < q.go; if (lie && q.y > q.g - 60) { c.globalAlpha = .35 * (1 - (q.g - q.y) / 60) * (q.lost ? Math.max(0, 1 - q.t / q.d) : 1); c.fillStyle = '#000'; c.beginPath(); c.ellipse(q.x, q.g + q.r * .6, q.r * .8, q.r * .3, 0, 0, TAU); c.fill(); } c.globalAlpha = q.lost ? Math.max(0, 1 - q.t / q.d) : 1; bit(c, q.row, q.spin, q.x, q.y, q.r); }
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (const q of this.pop) { const k = q.t / .28; c.globalAlpha = 1 - k; c.strokeStyle = q.kind === 'c' ? '#ffb765' : '#e8efff'; c.lineWidth = 1.6 * (1 - k) + .4; c.beginPath(); for (let i = 0; i < 6; i++) { const a = q.a + i * 1.05 + (i % 2) * .3, r = 5 + (12 + i * 2.5) * k; c.moveTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r + k * k * 8); c.lineTo(q.x + Math.cos(a) * (r + 7 * (1 - k)), q.y + Math.sin(a) * (r + 7 * (1 - k)) + k * k * 8); } c.stroke(); } c.restore();
  }
}

const big = (c, s, x, y, size, fill, k = 1, a = 1, font = 'Michroma, sans-serif') => { c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(k, k); c.font = size + 'px ' + font; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = Math.max(4, size / 5); c.strokeText(s, 0, 0); if (Array.isArray(fill)) { const g = c.createLinearGradient(0, -size * .8, 0, 0); fill.forEach((f, i) => g.addColorStop(i / (fill.length - 1), f)); c.fillStyle = g; } else c.fillStyle = fill; c.fillText(s, 0, 0); c.restore(); };
const STEEL = ['#fffaf0', '#c9c2b2', '#7d766a'], CUT = ['#fffaf0', '#a9a294', '#5a5349', '#a8341f', '#ea6a40'], RED = ['#ffd0c0', '#ff4a2c', '#a81408'], pop = (t, d = .16, over = .7) => t < d ? 1 + over * (1 - t / d) ** 2 : 1, fade = (t, end, d = .35) => Math.max(0, Math.min(1, (end - t) / d));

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
    if (this.ko) { const K = this.ko, a = fade(K.t, 1.9), n = Math.min(5, K.n); big(c, K.title, 640, 172, 27 + n * 4, K.n > 1 ? CUT : STEEL, pop(K.t, .2, .9), a); big(c, K.name + (K.r ? '   rating ' + (K.r > 0 ? '+' : '') + Math.round(K.r) : ''), 640, 200, 13, '#f4f2ea', 1, a * Math.min(1, K.t * 6), 'Verdana, sans-serif'); }
    this.coins.draw(c); const u = this.sum; if (u.t < 1.6 && !this.dead) { const [x, y] = this.where(), a = fade(u.t, 1.6, .4), z = Math.round(Math.min(34, 18 + Math.sqrt(u.c) * .8)); tag(c, x, y - 44 - Math.max(0, u.t - .9) * 26, pop(u.hit, .11, .16), a, [u.c && ['+' + num(u.c), z, '#ffd98a'], u.s && ['+' + num(u.s) + ' salvage', u.c ? 13 : 17, '#dbe6ec']].filter(Boolean)); }
  }
  // Drawn over everything else while you are out.
  end(c, secs, text) {
    const D = this.dead; if (!D) return; const a = Math.min(1, D.t * 2.5), k = this.left(), rows = [D.n && [num(D.n * k) + ' credits', k, '#d9a552'], D.s && [num(D.s * k) + ' salvage', k, '#d5dee4'], D.a && ['All your ammo', 0], D.h && [num(D.h) + ' salvage from your hangar', 0], D.r < -.4 && ['Rating ' + Math.round(D.r), 0]].filter(Boolean), H = 176 + rows.length * 25, y = 364 - H / 2;
    c.globalAlpha = a; const g = c.createLinearGradient(0, y - 40, 0, y + H + 40); g.addColorStop(0, 'rgba(20,0,0,0)'); g.addColorStop(.18, 'rgba(20,2,0,.86)'); g.addColorStop(.82, 'rgba(20,2,0,.86)'); g.addColorStop(1, 'rgba(20,0,0,0)'); c.fillStyle = g; c.fillRect(0, y - 40, 1280, H + 80); c.globalAlpha = 1;
    big(c, 'Destroyed', 640, y + 62, 48, RED, pop(D.t, .3, 1.4), a); if (D.by) big(c, 'by ' + D.by, 640, y + 90, 15, '#f0ede2', 1, a, 'Verdana, sans-serif'); if (rows.length) big(c, 'You lost', 640, y + 122, 12, '#bdb9ab', 1, a * Math.min(1, Math.max(0, D.t - .4) * 4), 'Verdana, sans-serif');
    rows.forEach(([s, q, col], i) => big(c, s, 640 + (q > 0 && q < 1 && !calm ? rnd(-1.5, 1.5) : 0), y + 147 + i * 25, 18, q > .02 && col ? col : '#ff5a3c', 1, a * Math.min(1, Math.max(0, D.t - .5 - i * .12) * 5), 'Verdana, sans-serif')); big(c, (text || 'Back to the hangar in ' + secs) + (secs > 1 ? ' seconds' : ' second'), 640, y + H - 6, 12, '#bdb9ab', 1, a, 'Verdana, sans-serif');
  }
}

/* Coming home with a haul: a counter comes down, and everything pours out of its slot and into the display at the top right. */
export function payday(box, n, s, best, tick) {
  document.getElementById('payday')?.remove(); const cv = document.createElement('canvas'), k = Math.min(2, Math.max(1, devicePixelRatio || 1) * Math.max(1, box.getBoundingClientRect().width / 1280)); cv.id = 'payday'; cv.width = 1280 * k; cv.height = 800 * k; box.append(cv); const c = cv.getContext('2d'), sum = { c: 0, s: 0, hit: 9 }; let t = 0, last = performance.now(), end = null, on = true; const finish = () => { if (!on) return; on = false; cv.remove(); tick(0, 0); };
  const coins = new Coins(() => [1226, 40], (kind, v) => { sum[kind] += v; sum.hit = 0; tick(coins.held.c, coins.held.s); }), big_ = n + s * 8 >= 400, count = Math.min(60, 12 + Math.sqrt(n) * 1.5); coins.burst(640, 448, n, 'c', { n: Math.round(count), wide: 1.7, wait: .7, gap: Math.min(.05, 1.7 / count), d: .5, size: 1.5 }); coins.burst(640, 448, s, 's', { n: Math.round(Math.min(18, 3 + s / 4)), wide: 1.5, wait: .95, gap: .07, d: .5, size: 1.5 }); tick(n, s); play('crash', .5, 0, 1.3); play('buy', .8, 0, .8);
  const frame = now => {
    if (!on) return; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; sum.hit += dt; coins.step(dt); if (!coins.p.length && end === null) { end = t; play('mine', .8); play('buy', 1); play('level', big_ || best ? .8 : .45); } const a = Math.min(1, t * 5) * (end === null ? 1 : fade(t, end + 1.5, .4)); if (end !== null && t > end + 1.5) return finish();
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1280, 800); c.fillStyle = `rgba(8,7,5,${.62 * a})`; c.fillRect(0, 0, 1280, 800); c.clearRect(953, 13, 298, 86);
    // It drops on its pipes, knocks once, and goes back up at the end.
    const down = calm ? 1 : Math.min(1, t / .28), knock = down < 1 ? 0 : Math.sin(Math.min(1, (t - .28) / .22) * Math.PI) * -9 * (calm ? 0 : 1), up = end === null ? 0 : Math.max(0, (t - end - 1.15) / .35), y = 222 - (1 - down * down) * 470 + knock - up * up * 480 + (sum.hit < .06 && !calm ? 1.5 : 0), X = 380;
    c.save(); c.globalAlpha = calm ? a : 1; c.fillStyle = '#2b2720'; if (y > 0) for (const q of [X + 118, X + 402]) { c.fillRect(q - 5, 0, 10, y + 4); c.fillStyle = '#6f6757'; c.fillRect(q - 2, 0, 2, y + 4); c.fillStyle = '#2b2720'; } c.drawImage(payPanel(), X, y, 520, 236);
    c.font = '15px Michroma, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,248,226,.6)'; c.fillText('Brought home', 640, y + 65); c.fillStyle = c.strokeStyle = '#14110c'; c.lineWidth = .6; c.fillText('Brought home', 640, y + 64); c.strokeText('Brought home', 640, y + 64);
    const flash = end !== null && t - end < .5 && Math.floor((t - end) * 12) % 2 === 0; lit(c, num(sum.c), 842, y + 136, 66, flash ? '#ffffff' : '#b8ffb0', '#35c23a', 'right'); lit(c, 'credits', 436, y + 134, 20, '#7df07a', '#35c23a', 'left'); lit(c, num(sum.s) + ' salvage', 432, y + 182, 20, '#dbe6ec', '#6b8f9c', 'left'); if (best && end !== null) lit(c, 'Best run so far', 712, y + 181, 13, '#ffc93c', '#c78a10', 'right'); c.restore(); coins.draw(c); requestAnimationFrame(frame);
  }; requestAnimationFrame(frame); return finish;
}
