// Dish Fight: game server.
// Serves the files in ./public and relays player state between phones in the
// same room over WebSockets. Run with: npm install && npm start
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const MAX_PER_ROOM = 8;          // 4 fighters + spectators
const MAX_MSG = 4096;            // bytes

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: MAX_MSG });
const rooms = new Map(); // room name -> Set of sockets

function broadcast(room) {
  const set = rooms.get(room);
  if (!set) return;
  const msg = JSON.stringify({ t: 'peers', peers: [...set].map(c => ({ id: c.id, presence: c.presence })) });
  for (const c of set) if (c.readyState === 1) c.send(msg);
}

wss.on('connection', ws => {
  ws.id = crypto.randomBytes(6).toString('hex');
  ws.presence = {};
  ws.room = null;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    if (m.t === 'join' && typeof m.room === 'string' && !ws.room) {
      const name = m.room.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 48);
      if (!name) return;
      const set = rooms.get(name) || new Set();
      if (set.size >= MAX_PER_ROOM) return ws.close(4000, 'room full');
      set.add(ws); rooms.set(name, set); ws.room = name;
      ws.send(JSON.stringify({ t: 'welcome', id: ws.id }));
      broadcast(name);
    } else if (m.t === 'presence' && ws.room && m.p && typeof m.p === 'object') {
      ws.presence = m.p;
      broadcast(ws.room);
    }
  });
  ws.on('close', () => {
    if (!ws.room) return;
    const set = rooms.get(ws.room);
    set.delete(ws);
    if (set.size) broadcast(ws.room); else rooms.delete(ws.room);
  });
});

server.listen(PORT, () => console.log(`Dish Fight running at http://localhost:${PORT}`));
