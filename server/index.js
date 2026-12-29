import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { DT, VERSION } from '../public/shared/defs.js';
import { KITS } from '../public/shared/book.js';
import { check, clean } from '../public/shared/profile.js';
import { Store } from './store.js';
import { World } from './world.js';
import { Feuds } from './feuds.js';
import { bank, health } from './room.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
// The installed app runs this file as a helper process. It uses its own ports and only listens on this PC, because online play goes through the page.
const APP = process.parentPort, HOST = APP ? '127.0.0.1' : undefined, FIRST = APP ? 47800 : 8080;
let port = Number(process.env.PORT) || FIRST; const FIXED = !!process.env.PORT, OPEN = process.argv.includes('--open'); // --open: show the game in the browser once it is running
const store = new Store(process.env.DATA_DIR || path.join(ROOT, 'data'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8' };

// Third-party files the browser needs, served straight from node_modules. Nothing else in there is reachable.
const NM = path.join(ROOT, 'node_modules');
const VENDOR = [
  [/^\/vendor\/three\/(three\.(?:module|core)\.js)$/, m => path.join(NM, 'three', 'build', m[1])],
  [/^\/vendor\/jsm\/((?:postprocessing|shaders|utils|math)\/[A-Za-z0-9]+\.js)$/, m => path.join(NM, 'three', 'examples', 'jsm', m[1])],
  [/^\/vendor\/fonts\/((michroma|share-tech-mono)-latin-400-normal\.woff2)$/, m => path.join(NM, '@fontsource', m[2], 'files', m[1])]
];
const secret = v => typeof v === 'string' ? v.replace(/[\p{C}]/gu, '').trim().slice(0, 40) : ''; // the password of a private server
const json = (res, o, any) => { const h = { 'content-type': 'application/json', 'cache-control': 'no-store' }; if (any) h['access-control-allow-origin'] = '*'; res.writeHead(200, h); res.end(JSON.stringify(o)); };
// Your profile file is only for a browser on this PC, on a page this server sent. The Host check stops other sites reaching it through a trick domain.
const LOOP = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']), local = req => LOOP.has(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '') && !req.headers['x-forwarded-for'] && !req.headers['cf-connecting-ip'] && (!req.headers.origin || req.headers.origin === 'http://' + req.headers.host) && (!req.headers['sec-fetch-site'] || ['same-origin', 'none'].includes(req.headers['sec-fetch-site']));
function mine(req, res) {
  if (!local(req)) { res.writeHead(403).end(); return; } if (req.method === 'GET') return json(res, { profile: store.profile(), ...store.server }); if (req.method !== 'PUT') { res.writeHead(405).end(); return; }
  let body = ''; req.on('data', d => { body += d; if (body.length > 20000) req.destroy(); }); req.on('end', () => { try { const m = JSON.parse(body); if (m.profile && check(m.profile)) store.saveProfile(m.profile); if (m.name) { const n = clean(m.name, 28); if (n) store.set({ name: n }); } if (typeof m.online === 'boolean') store.set({ online: m.online }); if (typeof m.password === 'string') store.set({ password: secret(m.password) }); if (m.keys && typeof m.keys === 'object') store.set({ keys: m.keys }); json(res, { ok: true }); } catch { res.writeHead(400).end(); } });
}
const server = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/mine') return mine(req, res);
  if (p === '/info') return json(res, info(), true); // other players' server lists ask for this
  if (p === '/') p = '/index.html';
  let f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB + path.sep)) { res.writeHead(403).end(); return; }
  for (const [re, to] of VENDOR) { const m = re.exec(p); if (m) { f = to(m); break; } }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(buf);
  });
});

const conns = new Set(), world = new World(new Feuds(store.read('feuds.json'), o => store.later('feuds.json', o)));
const info = () => ({ game: 'tidewreck', v: VERSION, name: store.server.name, lock: !!store.server.password, players: [...conns].filter(c => c.ent).length, div: world.count() });
class Conn {
  constructor(ws) { this.ws = ws; this.pilot = null; this.ent = null; this.budget = 150; this.chatT = 0; this.tries = 0; this.in = false; }
  get open() { return this.in || !store.server.password; } // may this player see and use the server?
  leave() { const [n, s] = out(this); this.send({ t: 'out', n, s }); }
  raw(s) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 1 << 20) this.ws.send(s); }
  send(o) { this.raw(JSON.stringify(o)); }
  save() { const e = this.ent; if (!e) return; health(e); const n = Date.now(), t = Math.floor((n - this.since) / 1000); this.pilot.time += t; this.since += t * 1000; e.unsaved = false; store.score(this.pilot); this.send({ t: 'save', p: this.pilot }); } // the player keeps this
}
function out(c) { const e = c.ent; if (!e) return [0, 0]; const n = e.crew ? e.crew.bank(e, c.pilot) : bank(e); c.save(); c.ent = null; if (e.crew) e.crew.leave(e); else e.room?.remove(e); return n; }

/* ---------- messages ---------- */
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
const H = {
  enter(c, m) {
    if (c.ent) return; if (store.server.password && secret(m.w) !== store.server.password) { c.send({ t: 'refused', lock: 1, m: m.w ? 'Wrong password.' : 'This server is private. You need its password.' }); if (m.w && ++c.tries >= 5) c.ws.close(); return; } const p = check(m.p); if (!p) return c.send({ t: 'refused', m: 'This server did not accept your profile, because some of its values are not possible.' });
    for (const o of conns) if (o !== c && o.pilot?.id === p.id && o.ent) { out(o); o.send({ t: 'kicked' }); }
    const e = world[m.run === 1 ? 'salvage' : 'enter']({ name: p.name, tag: p.tag, mech: p.mech, rating: p.rating, paint: p.paint, arms: p.arms, armor: p.armor, shield: p.shield, special: p.special, conn: c, pilot: p, risk: m.r, day: m.dy === 1, kit: typeof m.kt === 'string' && Object.hasOwn(KITS, m.kt) ? m.kt : '' }, m.d); if (!e) return c.send({ t: 'refused', m: 'All arenas in your division are full. Try again in a moment.' }); c.pilot = p; c.name = p.name; c.ent = e; c.in = true; c.since = Date.now();
  },
  choose(c, m) { const e = c.ent; if (e?.crew && Number.isInteger(m.i) && (e.room.phase === 'clear' || e.room.phase === 'start')) e.crew.choose(e, m.i); }, // an upgrade in a Salvage Run
  exit(c) { const e = c.ent; if (e && !e.crew && !e.dead && e.bt > 0) return c.send({ t: 'busy' }); c.leave(); }, // no leaving in the middle of a fight
  scores(c) { if (c.open) c.send({ t: 'scores', list: store.top() }); },
  chat(c, m) { if (!c.open) return; const s = typeof m.m === 'string' ? m.m.replace(/[\p{C}]/gu, '').trim().slice(0, 140) : '', n = clean(m.n, 16) || 'Player'; if (!s || Date.now() < c.chatT) return; c.chatT = Date.now() + 700; const o = JSON.stringify({ t: 'chat', n: c.ent ? c.pilot.name : n, m: s }); for (const q of conns) if (q.open) q.raw(o); }
};

const wss = new WebSocketServer({ server, maxPayload: 8192 }); wss.on('error', () => {}); // players connect from their own PC's page, so any origin is allowed
wss.on('connection', ws => {
  const c = new Conn(ws); conns.add(c); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {}); c.send({ t: 'hi', name: store.server.name });
  ws.on('message', raw => {
    if (--c.budget < 0) { if (c.budget < -400) ws.terminate(); return; } let m; try { m = JSON.parse(raw); } catch { return; }
    if (Array.isArray(m)) { const e = c.ent; if (e?.room && Number.isSafeInteger(m[0])) e.room.input(e, [m[0], num(m[1], 0, 511) | 0, num(m[2], 0, 9) | 0, num(m[3], 0, 14), num(m[4], -4, 4)]); return; } // [number, buttons, weapon slot, view delay in ticks, aim angle]
    if (!m || typeof m !== 'object') return; if (m.t === 'ping') return c.send({ t: 'pong', c: m.c }); if (typeof m.t === 'string' && Object.hasOwn(H, m.t)) H[m.t](c, m);
  });
  ws.on('close', () => { conns.delete(c); out(c); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 15000).unref();
setInterval(() => { for (const c of conns) { c.budget = Math.min(150, c.budget + 160); if (c.ent && (c.ent.unsaved || (Date.now() - c.since) > 30000)) c.save(); } }, 2000);

/* ---------- fixed-rate simulation ---------- */
let last = performance.now(), acc = 0;
setInterval(() => { const n = performance.now(); acc = Math.min(.25, acc + (n - last) / 1000); last = n; while (acc >= DT) { acc -= DT; world.step(); } }, 8);

const home = p => 'http://localhost:' + p;
function show() { if (!OPEN) return; const [c, ...a] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', home(port)] : [process.platform === 'darwin' ? 'open' : 'xdg-open', home(port)]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
server.on('error', async e => {
  if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1); }
  let same = false; if (!APP) try { same = (await (await fetch(home(port) + '/info', { signal: AbortSignal.timeout(2000) })).json()).game === 'tidewreck'; } catch { /* some other program */ }
  if (same) { console.log('Z-blaster is already running at ' + home(port)); show(); setTimeout(() => process.exit(0), 500); return; }
  if (FIXED || port >= FIRST + 19) { console.error(`Port ${port} is already in use by another program.`); process.exit(1); } server.listen(++port, HOST);
});
server.on('listening', () => {
  if (APP) return APP.postMessage({ port });
  console.log('\n  Z-BLASTER is running. Close this window to stop your server.\n\n  On this PC:        ' + home(port));
  for (const [n, list] of Object.entries(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) console.log(`  Same network:      http://${a.address}:${port}   (${n})`);
  console.log('\n  Press the power button in the game to let other players find your server.\n'); show();
});
server.listen(port, HOST);
const quit = () => { for (const c of conns) out(c); store.flush(); process.exit(0); };
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, quit);
APP?.on('message', e => { if (e.data === 'stop') quit(); });
