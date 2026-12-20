// Dish Fight: voice chat between the players in a room.
// Every player gets a voice id (published in their presence as `vc`) and calls
// the others directly over WebRTC through the free PeerJS service. Everyone can
// hear as soon as they join a room; the mic stays off until the player taps it.
window.DishVoice = (() => {
  let peer = null, myId = null, ac = null, silent = null, mic = null, micOn = false, wanted = new Set();
  const calls = new Map();   // remote voice id -> { call, audio }
  const opts = () => Object.assign({ debug: 0 }, window.DISH_PEER || {});

  function track() { return (micOn && mic) ? mic.getAudioTracks()[0] : silent.getAudioTracks()[0]; }
  function stream() { return new MediaStream([track()]); }

  function attach(id, call) {
    const old = calls.get(id); if (old && old.call !== call) { try { old.call.close(); } catch (_) {} old.audio.remove(); }
    const audio = document.createElement('audio'); audio.autoplay = true; audio.setAttribute('playsinline', ''); audio.hidden = true; document.body.append(audio);
    calls.set(id, { call, audio });
    call.on('stream', s => { audio.srcObject = s; audio.play().catch(() => {}); });
    const drop = () => { const c = calls.get(id); if (c && c.call === call) { calls.delete(id); audio.remove(); } };
    call.on('close', drop); call.on('error', drop);
  }

  function dial(id) {
    if (!peer || !peer.open || calls.has(id) || !(myId < id)) return;   // the lower id calls, so each pair connects once
    try { attach(id, peer.call(id, stream())); } catch (_) {}
  }

  return {
    // Join voice for this session. Returns this player's voice id (or null if voice can't start).
    start() {
      if (peer || !window.Peer || !window.RTCPeerConnection) return Promise.resolve(myId);
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        silent = ac.createMediaStreamDestination().stream;
      } catch (_) { return Promise.resolve(null); }
      myId = 'dfv2-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      return new Promise(resolve => {
        const p = new Peer(myId, opts()); peer = p;
        const done = setTimeout(() => resolve(myId), 6000);
        p.on('open', () => { clearTimeout(done); resolve(myId); wanted.forEach(dial); });
        p.on('call', call => { if (!wanted.has(call.peer)) { call.close(); return; } call.answer(stream()); attach(call.peer, call); });
        p.on('disconnected', () => { if (peer === p) try { p.reconnect(); } catch (_) {} });
        p.on('error', () => {});
      });
    },
    // Voice ids of the other players in the room right now.
    update(ids) {
      wanted = new Set(ids.filter(x => typeof x === 'string' && x !== myId && /^dfv2-[a-z0-9]{6,20}$/.test(x)));
      for (const [id, c] of calls) if (!wanted.has(id)) { try { c.call.close(); } catch (_) {} c.audio.remove(); calls.delete(id); }
      wanted.forEach(dial);
    },
    // Turn the mic on or off. Resolves to the new state (false if permission was refused).
    async setMic(on) {
      if (on && !mic) {
        try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
        catch (_) { return false; }
      }
      micOn = !!on && !!mic;
      for (const { call } of calls.values()) {
        const s = call.peerConnection && call.peerConnection.getSenders().find(x => x.track && x.track.kind === 'audio' || !x.track);
        if (s) s.replaceTrack(track()).catch(() => {});
      }
      return micOn;
    },
    // Browsers only play sound after a tap: call this from a tap to unstick any silent speaker.
    resume() { if (ac) ac.resume().catch(() => {}); for (const { audio } of calls.values()) if (audio.paused && audio.srcObject) audio.play().catch(() => {}); },
    talking() { return micOn; },
    stop() {
      for (const c of calls.values()) { try { c.call.close(); } catch (_) {} c.audio.remove(); }
      calls.clear(); wanted.clear();
      if (mic) mic.getTracks().forEach(t => t.stop());
      mic = null; micOn = false;
      try { peer && peer.destroy(); } catch (_) {}
      peer = null; myId = null;
    },
    get id() { return myId; },
    get count() { return calls.size; }
  };
})();
