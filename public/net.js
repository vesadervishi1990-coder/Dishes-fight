// Dish Fight: multiplayer client.
// Talks to server.js over a WebSocket. Each player shares one small "presence"
// object (name, position, health, recent throws); the server relays everyone's
// presence to everyone else in the same room.
window.DishNet = {
  join(roomName) {
    return new Promise((resolve, reject) => {
      const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
      let ws;
      try { ws = new WebSocket(url); } catch (e) { reject(e); return; }
      let myId = null, mine = {}, handlers = [], joined = false;
      const toPeers = list => list.map(p => ({
        peer: p.id, isMe: p.id === myId, sameTab: p.id === myId, kind: 'viewer', presence: p.presence || {}
      }));
      const api = {
        presence(patch) {
          Object.assign(mine, patch);
          if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'presence', p: mine }));
          return Promise.resolve();
        },
        onPeers(fn) { handlers.push(fn); return () => { handlers = handlers.filter(h => h !== fn); }; },
        leave() { handlers = []; ws.close(); return Promise.resolve(); }
      };
      const timer = setTimeout(() => { if (!joined) { ws.close(); reject(new Error('timeout')); } }, 8000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: roomName }));
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch (_) { return; }
        if (m.t === 'welcome') { myId = m.id; joined = true; clearTimeout(timer); resolve(api); }
        else if (m.t === 'peers' && Array.isArray(m.peers)) { const peers = toPeers(m.peers); handlers.forEach(h => h({ peers })); }
      };
      ws.onerror = () => { if (!joined) { clearTimeout(timer); reject(new Error('connection failed')); } };
    });
  }
};
