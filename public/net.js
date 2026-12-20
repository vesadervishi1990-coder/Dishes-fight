// Dish Fight: multiplayer client.
// Each player shares one small "presence" object (name, position, health,
// recent throws) and receives everyone's presence in the same room.
//
// Two ways to connect, tried in this order:
// 1. Game server (server.js) over a WebSocket. Used when you run `npm start`
//    yourself or host on Render, Railway, Fly and so on. To use a game server
//    on another address, set window.DISH_SERVER = 'wss://your-server' before
//    this file loads.
// 2. Peer to peer (WebRTC through the free PeerJS service). Used on static
//    hosts like Vercel or Netlify, which can't run server.js. The first player
//    in a room becomes its host and relays everyone's presence; if the host
//    leaves, the next player takes over automatically.
(() => {
  const MAX_PER_ROOM = 8;   // 4 fighters + spectators
  const MAX_MSG = 4096;     // bytes of presence per player

  const toPeers = (list, myId) => list.map(p => ({
    peer: p.id, isMe: p.id === myId, sameTab: p.id === myId, kind: 'viewer', presence: p.presence || {}
  }));

  // ---------- 1. WebSocket game server ----------
  function joinServer(roomName, url, wait) {
    return new Promise((resolve, reject) => {
      let ws;
      try { ws = new WebSocket(url); } catch (e) { reject(e); return; }
      let myId = null, mine = {}, handlers = [], joined = false;
      const api = {
        mode: 'server',
        presence(patch) {
          Object.assign(mine, patch);
          if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'presence', p: mine }));
          return Promise.resolve();
        },
        onPeers(fn) { handlers.push(fn); return () => { handlers = handlers.filter(h => h !== fn); }; },
        leave() { handlers = []; ws.close(); return Promise.resolve(); }
      };
      const fail = err => { if (!joined) { clearTimeout(timer); try { ws.close(); } catch (_) {} reject(err); } };
      const timer = setTimeout(() => fail(new Error('timeout')), wait);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: roomName }));
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch (_) { return; }
        if (m.t === 'welcome') { myId = m.id; joined = true; clearTimeout(timer); resolve(api); }
        else if (m.t === 'peers' && Array.isArray(m.peers)) { const peers = toPeers(m.peers, myId); handlers.forEach(h => h({ peers })); }
      };
      ws.onerror = () => fail(new Error('connection failed'));
      ws.onclose = () => fail(new Error('closed'));
    });
  }

  // ---------- 2. Peer to peer (no server needed) ----------
  function joinP2P(roomName) {
    if (!window.Peer) return Promise.reject(new Error('peerjs missing'));
    const opts = Object.assign({ debug: 0 }, window.DISH_PEER || {});
    const hostId = 'dishfight-v2-' + roomName.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
    const myId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    let mine = {}, handlers = [], left = false, peer = null, hostConn = null, retryT = 0, joinedOnce = false, lastHost = 0;
    const guests = new Map(); // host only: PeerJS connection id -> { conn, id, presence }

    return new Promise((resolve, reject) => {
      const api = {
        mode: 'p2p',
        presence(patch) {
          Object.assign(mine, patch);
          if (guests.size || (peer && peer.id === hostId)) broadcast();
          else if (hostConn && hostConn.open) send(hostConn, { t: 'presence', p: mine });
          return Promise.resolve();
        },
        onPeers(fn) { handlers.push(fn); return () => { handlers = handlers.filter(h => h !== fn); }; },
        leave() { left = true; handlers = []; clearTimeout(retryT); clearInterval(beat); removeEventListener('pagehide', api.leave); try { peer && peer.destroy(); } catch (_) {} return Promise.resolve(); }
      };
      // Heartbeat: a closed tab doesn't always close its WebRTC link, so the
      // host drops guests it hasn't heard from, and guests replace a silent host.
      const beat = setInterval(() => {
        const now = Date.now();
        if (peer && peer.id === hostId && peer.open) {
          for (const [k, g] of guests) if (now - g.seen > 8000) { guests.delete(k); try { g.conn.close(); } catch (_) {} }
          broadcast();
        } else if (hostConn && hostConn.open) {
          send(hostConn, { t: 'ping' });
          if (now - lastHost > 7000) retry();
        }
      }, 2000);
      addEventListener('pagehide', api.leave);
      const emit = list => { const peers = toPeers(list, myId); handlers.forEach(h => h({ peers })); };
      const ready = () => { if (!joinedOnce) { joinedOnce = true; clearTimeout(giveUp); resolve(api); } };
      const giveUp = setTimeout(() => { if (!joinedOnce) { api.leave(); reject(new Error('timeout')); } }, 15000);
      function send(c, m) { try { if (c.open) c.send(m); } catch (_) {} }

      function broadcast() {
        const list = [{ id: myId, presence: mine }, ...[...guests.values()].map(g => ({ id: g.id, presence: g.presence }))];
        const msg = { t: 'peers', peers: list };
        for (const g of guests.values()) send(g.conn, msg);
        emit(list);
      }

      // Try to become the room's host. If someone already is, join them instead.
      function elect() {
        if (left) return;
        clearTimeout(retryT);
        try { peer && peer.destroy(); } catch (_) {}
        guests.clear(); hostConn = null;
        const p = new Peer(hostId, opts); peer = p;
        p.on('open', () => { if (p !== peer) return; ready(); broadcast(); });
        p.on('connection', conn => {
          conn.on('data', m => {
            if (!m || typeof m !== 'object') return;
            const g0 = guests.get(conn.connectionId); if (g0) g0.seen = Date.now();
            if (m.t === 'join' && typeof m.id === 'string' && !guests.has(conn.connectionId)) {
              if (guests.size + 1 >= MAX_PER_ROOM) { send(conn, { t: 'full' }); setTimeout(() => conn.close(), 200); return; }
              guests.set(conn.connectionId, { conn, id: m.id.slice(0, 24), presence: {}, seen: Date.now() });
              broadcast();
            } else if (m.t === 'presence' && m.p && typeof m.p === 'object') {
              const g = guests.get(conn.connectionId);
              if (!g) return;
              try { if (JSON.stringify(m.p).length > MAX_MSG) return; } catch (_) { return; }
              g.presence = m.p; broadcast();
            }
          });
          const drop = () => { if (guests.delete(conn.connectionId)) broadcast(); };
          conn.on('close', drop); conn.on('error', drop);
        });
        p.on('disconnected', () => { if (p === peer && !left) try { p.reconnect(); } catch (_) {} });
        p.on('error', err => {
          if (p !== peer || left) return;
          if (err.type === 'unavailable-id') joinHost();
          else retry(err);
        });
      }

      function joinHost() {
        try { peer && peer.destroy(); } catch (_) {}
        const p = new Peer(opts); peer = p;
        p.on('open', () => {
          if (p !== peer) return;
          const c = p.connect(hostId, { reliable: true, serialization: 'json' }); hostConn = c; lastHost = Date.now();
          c.on('open', () => { send(c, { t: 'join', id: myId }); send(c, { t: 'presence', p: mine }); });
          c.on('data', m => {
            if (!m || typeof m !== 'object') return;
            lastHost = Date.now();
            if (m.t === 'peers' && Array.isArray(m.peers)) { ready(); emit(m.peers); }
            else if (m.t === 'full' && !joinedOnce) { left = true; clearTimeout(giveUp); reject(new Error('room full')); }
          });
          c.on('close', () => { if (c === hostConn) { hostConn = null; retry(); } });   // host left: someone takes over
        });
        p.on('error', err => { if (p === peer && !left) retry(err); });
        setTimeout(() => { if (p === peer && !left && !(hostConn && hostConn.open)) retry(); }, 8000);
      }

      // Wait a moment (random, so two players don't grab host at once) and try again.
      function retry() {
        if (left) return;
        clearTimeout(retryT);
        retryT = setTimeout(elect, 300 + Math.random() * 900);
      }

      elect();
    });
  }

  window.DishNet = {
    join(roomName) {
      if (window.DISH_SERVER) return joinServer(roomName, window.DISH_SERVER, 8000);
      const sameHost = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
      return joinServer(roomName, sameHost, 4000).catch(() => joinP2P(roomName));
    }
  };
})();
