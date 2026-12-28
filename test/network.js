// Starts a real server on a spare port with a throwaway save folder and drives it with fake browsers.
import { spawn } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert';
import WebSocket from 'ws'; import { webcrypto } from 'node:crypto';
import { newProfile, check, accept } from '../public/shared/profile.js';
const PORT = 18000 + Math.floor(Math.random() * 2000), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidewreck-')), URL_ = 'http://localhost:' + PORT, sleep = ms => new Promise(r => setTimeout(r, ms));
const boot = () => new Promise((ok, no) => { const p = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT, DATA_DIR: dir } }); p.err = ''; p.stderr.on('data', d => { p.err += d; }); p.stdout.on('data', d => { if (String(d).includes('running')) ok(p); }); p.on('exit', c => no(new Error('server exited ' + c + p.err))); });
const ask = (method, headers, body) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: PORT, path: '/mine', method, headers }, s => { let t = ''; s.on('data', d => { t += d; }); s.on('end', () => ok([s.statusCode, t])); }); r.on('error', no); r.end(body); });
class C {
  constructor(o) { this.got = {}; this.n = 0; this.snaps = this.bytes = 0; this.ws = new WebSocket(URL_.replace('http', 'ws'), o); this.ws.on('error', () => {}); this.closed = new Promise(r => this.ws.on('close', r)); this.open = new Promise(r => { this.ws.on('open', () => r(true)); this.ws.on('close', () => r(false)); }); this.ws.on('message', d => { const m = JSON.parse(d); this.got[m.t] = m; if (m.t === 's') { this.snaps++; this.bytes += d.length; } }); }
  send(t, o) { this.ws.send(JSON.stringify({ t, ...o })); }
  async wait(t, ok = () => true, ms = 6000) { const e = Date.now() + ms; while (Date.now() < e) { if (this.got[t] && ok(this.got[t])) return this.got[t]; await sleep(15); } throw new Error('timed out waiting for ' + t); }
}
let srv = await boot(); globalThis.crypto ??= webcrypto; const { Key } = await import('../public/js/nostr.js');
try {
  for (const p of ['/', '/js/main.js', '/js/game.js', '/shared/profile.js', '/style.css', '/icon.svg', '/sounds/gun1.flac', '/sounds/music3.ogg', '/vendor/three/three.module.js', '/vendor/fonts/michroma-latin-400-normal.woff2', '/vendor/fonts/share-tech-mono-latin-400-normal.woff2']) assert.equal((await fetch(URL_ + p)).status, 200, p);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/data/profile.json', '/..%5cpackage.json', '/data/profile.json']) assert.notEqual((await fetch(URL_ + p)).status, 200, p); console.log('files served, paths outside the game refused');

  assert.equal((await new Key('3'.padStart(64, '0')).sign(new Uint8Array(32), new Uint8Array(32))).toUpperCase(), 'E907831F80848D1069A5371B402410364BDF1C5F8307B0084C55F1CE2DCA821525F66A4A85EA8B71E482A74F382D2CE5EBEEE8FDB2172F477DF4900D310536C0'); // official BIP-340 example
  const A = newProfile('ada-0123456789abcdef', 'Ada'), B = newProfile('bo-0123456789abcdef', 'Bo'), host = 'localhost:' + PORT;
  assert.equal((await ask('PUT', { host }, JSON.stringify({ profile: A, name: 'Test server' })))[0], 200); assert.equal(JSON.parse((await ask('GET', { host }))[1]).profile.name, 'Ada');
  for (const h of [{ host: 'evil.example:' + PORT }, { host, origin: 'http://evil.example' }, { host, 'sec-fetch-site': 'cross-site' }, { host, 'x-forwarded-for': '1.2.3.4' }]) assert.equal((await ask('GET', h))[0], 403, JSON.stringify(h)); console.log('your saved profile can only be read from this PC and this page');
  const inf = await fetch(URL_ + '/info'); assert.equal(inf.headers.get('access-control-allow-origin'), '*'); const I = await inf.json(); assert.equal(I.name, 'Test server'); assert.equal(I.div.length, 6); assert(!JSON.stringify(I).includes(A.id));

  const a = new C({ origin: 'http://localhost:9999' }), b = new C(); assert(await a.open); assert(await b.open); // a page from another player's own server may connect
  for (const p of [null, {}, { ...A, credits: 99999 }, { ...A, rating: 1100, best: 1100 }, { ...A, armor: 10 }, { ...A, mech: 'constructor' }]) { a.got.refused = null; a.send('enter', { p }); await a.wait('refused'); } assert(!a.got.room); console.log('made-up profiles are refused');
  a.send('enter', { p: A }); const ra = await a.wait('room'); b.send('enter', { p: B }); const rb = await b.wait('room'); assert.equal(ra.div, 0); assert.deepEqual([rb.x, rb.y], [ra.x, ra.y], 'players in the same division should meet'); assert(!JSON.stringify(rb.list).includes(A.id), 'profile ids must stay private');
  const V = Object.assign(newProfile('vet-0123456789abcdef', 'Vet'), { kills: 900, crates: 300, time: 40000, earned: 50000, credits: 50000, rating: 850, best: 900 }), v = new C(); await v.open; v.send('enter', { p: V }); assert.equal((await v.wait('room')).div, 4); v.ws.close(); console.log('players are placed by rating: 0 in division 1, 850 in division 5');

  await a.wait('s'); a.snaps = a.bytes = 0; let far = 0, x = a.got.s.me; const t0 = Date.now(); for (let i = 0; i < 80; i++) { for (let j = 0; j < 3; j++) a.ws.send(JSON.stringify([++a.n, 129, 0, 0, -1.57])); a.ws.send('[1e999]'); a.ws.send('nope'); await sleep(25); const m = a.got.s.me; if (!m.dead && !x.dead && a.got.room === ra) far += Math.min(60, Math.hypot(m.x - x.x, m.y - x.y)); x = m; }
  const sec = (Date.now() - t0) / 1000; assert(far / sec < 230, 'sending more input made the mech faster: ' + far / sec); console.log(`arena running: ${(a.snaps / sec).toFixed(1)} updates a second, ${(a.bytes / sec / 1024).toFixed(1)} KB/s per player, extra input gives no speed`);
  await sleep(4500); for (let i = 0; i < 40 && !a.got.out; i++) { a.send('exit'); await sleep(500); } await a.wait('out'); const s = await a.wait('save'); assert(check(s.p)); assert(accept(A, s.p)); assert(s.p.time >= 5); a.got.room = null; a.send('enter', { p: s.p }); await a.wait('room');
  for (const bad of [{ ...s.p, id: B.id }, { ...s.p, credits: 0 }, { ...s.p, mechs: [] }, { ...s.p, arms: {} }, null]) assert.equal(accept({ ...A, credits: 100, arms: { ...A.arms, gun: { p: 2, m: 1, a: 0 } } }, bad), null); console.log('leaving and rejoining keeps progress, and a server cannot take it away');
  const a2 = new C(); await a2.open; a2.send('enter', { p: s.p }); await a.wait('kicked'); await a2.wait('room'); b.send('chat', { m: 'hi\u0007 <b>', n: 'x' }); assert.equal((await a2.wait('chat')).m, 'hi <b>'); assert.equal(a2.got.chat.n, 'Bo');
  await a2.wait('s', m => m.mp); assert.equal(a2.got.s.mp.length, 9); assert(a2.got.s.mp.every(Number.isInteger));
  // A private server: only people with the password get in, and nobody is told what it is.
  assert.equal((await ask('PUT', { host }, JSON.stringify({ password: 'sesame' })))[0], 200); const pi = await (await fetch(URL_ + '/info')).text(); assert(JSON.parse(pi).lock); assert(!pi.includes('sesame')); const c = new C(), G = newProfile('gus-0123456789abcdef', 'Gus'); await c.open;
  for (const w of [undefined, 'wrong', { a: 1 }]) { c.got.refused = null; c.send('enter', { p: G, w }); assert.equal((await c.wait('refused')).lock, 1); } c.send('scores'); a2.send('chat', { m: 'secret' }); await a2.wait('chat', m => m.m === 'secret'); await sleep(100); assert(!c.got.room && !c.got.chat && !c.got.scores, 'somebody without the password saw something');
  c.send('enter', { p: G, w: 'sesame' }); await c.wait('room'); const z = new C(); await z.open; for (let i = 0; i < 5; i++) z.send('enter', { p: G, w: 'guess' + i }); await z.closed; assert.equal((await ask('PUT', { host }, JSON.stringify({ password: '' })))[0], 200); c.ws.close(); console.log('a private server lets in only those with the password, and stops guessing');
  assert.equal(srv.err, ''); srv.removeAllListeners('exit'); srv.kill(); await a2.closed; srv = await boot(); assert.equal(JSON.parse((await ask('GET', { host }))[1]).profile.name, 'Ada'); console.log('one arena per player, chat cleaned, saves survive a restart');
} finally { srv.removeAllListeners('exit'); srv.kill(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true }); }
process.exit(0);
