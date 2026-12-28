// Talks to public Nostr relays: free message boards that anyone can use without an account.
// The game uses them only to find servers and set up connections. Messages are marked to expire after five minutes, and nothing in them shows an IP address.
export const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://nostr.mom', 'wss://purplerelay.com', 'wss://offchain.pub'];
export const KIND = 25817;

/* ---------- signatures (BIP-340, required by relays) ---------- */
const P = 2n ** 256n - 2n ** 32n - 977n, N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n, GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;
const m = a => { const r = a % P; return r < 0n ? r + P : r; }, inv = a => { let [x, y, u, v] = [m(a), P, 1n, 0n]; while (x > 1n) { const q = y / x; [x, y, u, v] = [y - q * x, x, v - q * u, u]; } return m(u); };
const dbl = ([X, Y, Z]) => { const A = m(X * X), B = m(Y * Y), C = m(B * B), D = m(2n * ((X + B) ** 2n - A - C)), E = m(3n * A), x = m(E * E - 2n * D); return [x, m(E * (D - x) - 8n * C), m(2n * Y * Z)]; };
const add = (p, q) => { if (!p) return q; const [X, Y, Z] = p, [x, y, z] = q, a = m(Z * Z), b = m(z * z), u = m(X * b), h = m(x * a - u), s = m(Y * b * z), r = m(y * a * Z - s); if (!h) return r ? null : dbl(p); const h2 = m(h * h), h3 = m(h * h2), v = m(u * h2), X3 = m(r * r - h3 - 2n * v); return [X3, m(r * (v - X3) - s * h3), m(h * Z * z)]; };
let table; const mulG = k => { if (!table) { table = [[GX, GY, 1n]]; for (let i = 1; i < 256; i++) table.push(dbl(table[i - 1])); } let r = null; for (let i = 0; k; i++, k >>= 1n) if (k & 1n) r = add(r, table[i]); const z = inv(r[2]), z2 = m(z * z); return [m(r[0] * z2), m(r[1] * z2 * z)]; };
export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), big = b => BigInt('0x' + hex(b)), b32 = n => bytes(n.toString(16).padStart(64, '0')), sha = async (...a) => new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(a.flatMap(x => [...x])))), utf = s => new TextEncoder().encode(s);
const tagged = async (t, ...a) => { const h = await sha(utf('BIP0340/' + t)); return sha(h, h, ...a); };
export const random = n => crypto.getRandomValues(new Uint8Array(n));
export class Key {
  constructor(secret = hex(random(32))) { this.secret = secret; const d = big(bytes(secret)); if (!d || d >= N) throw new Error('bad key'); const [x, y] = mulG(d); this.d = y & 1n ? N - d : d; this.x = b32(x); this.pub = hex(this.x); }
  async sign(msg, aux = random(32)) { const t = await tagged('aux', aux), k0 = big(await tagged('nonce', b32(this.d ^ big(t)), this.x, msg)) % N, [rx, ry] = mulG(k0), k = ry & 1n ? N - k0 : k0, r = b32(rx), e = big(await tagged('challenge', r, this.x, msg)) % N; return hex(r) + hex(b32((k + e * this.d) % N)); }
  async event(tags, content) { const now = Math.floor(Date.now() / 1000), e = { pubkey: this.pub, created_at: now, kind: KIND, tags: [...tags, ['expiration', String(now + 300)]], content }, id = await sha(utf(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))); return { ...e, id: hex(id), sig: await this.sign(id) }; }
}

/* ---------- a few relays at once, so one being down does not matter ---------- */
export class Pool {
  constructor(urls, onevent, onstate) { this.on = true; this.filters = []; this.seen = new Set(); this.onevent = onevent; this.onstate = onstate; this.log = {}; this.r = urls.map(url => ({ url, wait: 2000, ws: null, queue: [] })); for (const r of this.r) this.open(r); }
  get up() { return this.r.filter(r => r.ws?.readyState === 1).length; }
  open(r) {
    if (!this.on) return; let ws; try { ws = r.ws = new WebSocket(r.url); } catch { return; }
    ws.onopen = () => { r.wait = 2000; if (this.filters.length) this.ask(r); for (const [t, s] of r.queue) if (Date.now() - t < 8000) ws.send(s); r.queue = []; this.onstate?.(); };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } if (!Array.isArray(d)) return; if (d[0] === 'OK' || d[0] === 'NOTICE' || d[0] === 'CLOSED') this.log[r.url] = d; if (d[0] === 'EOSE') r.live = true; if (d[0] === 'EVENT' && r.live && d[2]?.kind === KIND && typeof d[2].id === 'string' && typeof d[2].content === 'string' && d[2].content.length < 20000 && Array.isArray(d[2].tags) && /^[0-9a-f]{64}$/.test(d[2].pubkey) && !this.seen.has(d[2].id)) { this.seen.add(d[2].id); if (this.seen.size > 3000) this.seen = new Set([...this.seen].slice(1500)); this.onevent(d[2]); } };
    ws.onclose = () => { if (r.ws !== ws) return; r.ws = null; this.onstate?.(); if (this.on) { r.timer = setTimeout(() => this.open(r), r.wait); r.wait = Math.min(120000, r.wait * 2); } }; ws.onerror = () => {};
  }
  listen(filters) { this.filters = filters; for (const r of this.r) if (r.ws?.readyState === 1) this.ask(r); }
  ask(r) { r.live = false; r.ws.send(JSON.stringify(['REQ', 'tw', ...this.filters.map(f => ({ ...f, limit: 1 }))])); } // anything sent before the relay says it has caught up is old, so it is ignored
  send(ev) { const s = JSON.stringify(['EVENT', ev]); for (const r of this.r) if (r.ws?.readyState === 1) r.ws.send(s); else { r.queue.push([Date.now(), s]); if (r.queue.length > 10) r.queue.shift(); } }
  close() { this.on = false; for (const r of this.r) { clearTimeout(r.timer); r.ws?.close(); } }
}
