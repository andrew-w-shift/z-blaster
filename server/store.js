// What this PC keeps on disk: your own profile, this server's name and online keys, and its high scores. Visitors' progress stays with them.
import fs from 'node:fs';
import path from 'node:path';
export class Store {
  constructor(dir) { this.dir = dir; fs.mkdirSync(dir, { recursive: true }); this.server = this.read('server.json') || { name: 'My server' }; this.scores = this.read('scores.json') || {}; }
  read(f) { const p = path.join(this.dir, f); if (!fs.existsSync(p)) return null; try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { const bad = p + '.unreadable-' + Date.now(); fs.renameSync(p, bad); console.warn(f + ' could not be read. It was kept as ' + bad + '.'); return null; } }
  write(f, o) { const p = path.join(this.dir, f), tmp = p + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(o)); fs.renameSync(tmp, p); }
  profile() { return this.read('profile.json'); }
  saveProfile(p) { this.write('profile.json', p); }
  set(o) { Object.assign(this.server, o); this.write('server.json', this.server); }
  later(f, o) { this.wait ||= {}; this.wait[f] = o; if (!this.timer) this.timer = setTimeout(() => this.flush(), 1500); }
  score(p) { if (!p.kills) return; this.scores[p.id] = { name: p.name, tag: p.tag, rating: Math.round(p.rating), kills: p.kills, deaths: p.deaths, mech: p.mech }; this.later('scores.json', this.scores); }
  flush() { if (!this.timer) return; clearTimeout(this.timer); this.timer = null; const w = this.wait; this.wait = null; for (const f in w) this.write(f, w[f]); }
  top() { return Object.values(this.scores).sort((a, b) => b.rating - a.rating || b.kills - a.kills).slice(0, 20); }
}
