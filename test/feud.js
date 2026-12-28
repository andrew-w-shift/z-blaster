// Two real players on a real server: one destroys the other three times, then the other quits in the middle of a fight.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert'; import WebSocket from 'ws';
import { route } from '../server/bots.js'; import { newProfile, accept } from '../public/shared/profile.js'; import { UP, DOWN, LEFT, RIGHT, FIRE, AIM, cast, makeArena } from '../public/shared/sim.js';
const PORT = 20000 + Math.floor(Math.random() * 2000), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zfeud-')), sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT, DATA_DIR: dir, BOTS: 0 } }); let err = ''; srv.stderr.on('data', d => { err += d; }); await new Promise(r => srv.stdout.on('data', d => String(d).includes('running') && r()));
class P {
  constructor(name, extra) { this.p = Object.assign(newProfile(name.toLowerCase() + '-0123456789abcdef', name), extra); this.pay = []; this.n = 0; this.w = 2; }
  async on() { this.ws = new WebSocket('ws://localhost:' + PORT); this.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'room') { this.room = m; this.A = makeArena(m.div, m.x, m.y); } else if (m.t === 's') this.s = m; else if (m.t === 'gain' && /destroyed/.test(m.m)) this.pay.push(m.m); else if (m.t === 'lost') this.lost = m; else if (m.t === 'out') this.room = this.s = null; else if (m.t === 'save') { const q = accept(this.p, m.p); assert(q, 'a save was refused'); this.p = q; } }); await new Promise(r => this.ws.on('open', r)); }
  async enter() { this.p.hp.scout = 1; this.ws.send(JSON.stringify({ t: 'enter', p: this.p })); for (let i = 0; i < 100 && !(this.room && this.s); i++) await sleep(30); assert(this.s, this.p.name + ' did not get in'); }
  me() { return this.s?.e.find(q => q[0] === this.room.you); }
  go(q, fire) { // walk round the walls until the other one is in clear view
    const m = this.me(); if (!m || !q) return; const A = this.A, see = !cast(A, m[1], m[2], q[1], q[2], 8), d = Math.hypot(q[1] - m[1], q[2] - m[2]), [x, y] = see && d < 150 ? [m[1], m[2]] : route(A, m[1], m[2], q[1], q[2]), dx = x - m[1], dy = y - m[2];
    const b = AIM | (fire && see ? FIRE : 0) | (dx > 6 ? RIGHT : dx < -6 ? LEFT : 0) | (dy > 6 ? DOWN : dy < -6 ? UP : 0); for (let i = 0; i < 2; i++) this.ws.send(JSON.stringify([++this.n, b, this.w, 0, Math.atan2(q[2] - m[2], q[1] - m[1])]));
  }
}
try {
  const a = new P('Ann', {}), b = new P('Bob', { salvage: 40, salvaged: 40 }); await a.on(); await b.on(); await a.enter(); for (let i = 0; i < 40 && a.room.turret; i++) { a.ws.send(JSON.stringify({ t: 'exit' })); while (a.room) await sleep(20); await a.enter(); } assert(!a.room.turret, 'an arena without a turret, which would take part in the fight'); const homes = [];
  const fight = async until => { const t = Date.now(); while (!until()) { assert(Date.now() - t < 15000, 'the fight took too long: ' + JSON.stringify([a.me(), b.me(), a.room && [a.room.x, a.room.y], b.room && [b.room.x, b.room.y], a.s?.me, b.s?.me])); if (a.room && b.room && (a.room.x !== b.room.x || a.room.y !== b.room.y)) throw new Error('they lost each other'); a.go(b.room && a.s?.e.find(q => q[0] === b.room.you), true); b.go(b.s && a.me(), false); await sleep(50); } };
  for (let i = 0; i < 3; i++) { b.lost = null; await b.enter(); await fight(() => b.lost); homes.push(b.lost.h); for (let k = 0; k < 200 && b.room; k++) await sleep(50); assert(!b.room, 'sent back to the hangar'); }
  console.log(a.pay.join('\n')); assert.equal(a.pay.length, 3); assert(!/%/.test(a.pay[0]) && /66%/.test(a.pay[1]) && /40%/.test(a.pay[2])); assert.deepEqual(homes, [2, 1, 1]); assert.equal(b.p.salvage, 36); assert.equal(b.p.deaths, 3);
  await b.enter(); await fight(() => b.s?.me.bt > 0 && b.s.me.hp < b.s.me.max); b.ws.close(); await sleep(400); assert.equal(a.pay.length, 4); assert(/33%/.test(a.pay[3])); console.log('quitting in a fight: ' + a.pay[3]); await sleep(1800); const f = JSON.parse(fs.readFileSync(path.join(dir, 'feuds.json'))); assert.deepEqual(Object.values(f.net), [4]); assert.equal(err, ''); console.log('feud: repeat kills paid less, the loser lost 4 saved salvage in all, the count was saved');
} finally { srv.kill(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true }); }
process.exit(0);
