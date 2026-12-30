// Playing together, test version. Every player runs their own game and tells the players nearby where they
// are, ten times a second, straight from browser to browser (WebRTC). There is no game server. To find each
// other, players call out on a public message broker, on a topic named after the part of the world they stand
// in, and exchange the few messages a direct connection needs. Positions only pass through the broker while a
// direct connection has not come up. Monsters are not shared yet. Tabs of one browser also find each other
// without the broker, which is how this is tested. Each visit gets a fresh random id; nothing else is sent.
const Net = env => {
  const { x, stateAt, NS, state } = env;
  const me = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
  const CELL = 256, others = new Map(), places = [null, null, null, null], peers = new Map();
  const enc = new TextEncoder(), dec = new TextDecoder();
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  let ws = null, up = false, tries = 0, subs = new Set(), lastSend = 0, lastPing = 0, lastHello = 0, local = null;
  let sent = 0, got = 0, direct = 0, relayed = 0, cellX = 0, cellZ = 0;

  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;right:10px;bottom:6px;max-width:42%;font:11px system-ui,sans-serif;color:#cfd8e6;opacity:.7;pointer-events:none;text-align:right;z-index:5;text-shadow:0 1px 2px #000';
  document.body.appendChild(note);

  // Nothing is contacted before the player says yes to this.
  let agreed = false, box = null, boxPub = '';
  const keys = new Map(), sealKeys = new Map(), ECDH = { name: 'ECDH', namedCurve: 'P-256' };
  const begin = async () => {
    try {
      box = await crypto.subtle.generateKey(ECDH, false, ['deriveKey']);
      boxPub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', box.publicKey)));
    } catch (e) { note.textContent = 'Playing together needs a secure page (https).'; return; }
    try { local = new BroadcastChannel('wildbeat-3'); local.onmessage = e => take(e.data); } catch (e) {}
    agreed = true; identity(); open();
  };
  if (env.agree) begin();
  else if (!env.quiet) {
    const ask = document.createElement('div');
    ask.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:50;background:rgba(4,6,12,.72);font:15px/1.5 system-ui,sans-serif;color:#e8edf5';
    ask.innerHTML = '<div style="max-width:440px;margin:20px;padding:22px 24px;border:1px solid rgba(255,255,255,.18);border-radius:12px;background:rgba(14,18,28,.94)"><b style="font-size:17px">Multiplayer test</b><p style="margin:10px 0 16px">This page connects your browser directly to other players nearby. A free public service introduces you to each other. <b>That service and the players you connect to can see your internet address (IP).</b> No name or account is sent. A key that marks you as the same player next time is kept in this browser.</p><button data-go="1" style="font:inherit;padding:8px 16px;margin-right:10px;border-radius:8px;border:0;background:#e8edf5;color:#0c1018;cursor:pointer">Play together</button><button data-go="0" style="font:inherit;padding:8px 16px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:none;color:inherit;cursor:pointer">Play alone</button></div>';
    for (const t of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'pointerdown', 'keydown']) ask.addEventListener(t, e => e.stopPropagation());
    ask.addEventListener('click', e => { e.stopPropagation(); const go = e.target && e.target.dataset && e.target.dataset.go; if (go === undefined) return; ask.remove(); if (go === '1') begin(); else note.textContent = 'Playing alone'; });
    document.body.appendChild(ask);
  }
  // The few messages that set up a direct connection are sealed for the one player they are meant for.
  const sealKey = async theirs => {
    let k = sealKeys.get(theirs); if (k) return k;
    const pk = await crypto.subtle.importKey('raw', unb64(theirs), ECDH, false, []);
    k = await crypto.subtle.deriveKey({ name: 'ECDH', public: pk }, box.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    if (sealKeys.size > 200) sealKeys.clear(); sealKeys.set(theirs, k); return k;
  };
  const signal = async (to, m) => {
    const theirs = keys.get(to); if (!theirs) return;
    try {
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(theirs), enc.encode(JSON.stringify(m))));
      let t = ''; for (let i = 0; i < c.length; i += 4096) t += String.fromCharCode(...c.subarray(i, i + 4096));
      const d = { to, from: me, k: boxPub, iv: b64(iv), c: btoa(t) };
      if (local) local.postMessage(d); if (up) pub('wildbeat/3/to/' + to, d);
    } catch (e) {}
  };
  const unseal = async d => {
    if (typeof d.k !== 'string' || d.k.length > 100 || typeof d.iv !== 'string' || typeof d.c !== 'string' || d.c.length > 40000 || typeof d.from !== 'string' || d.from.length > 16) return;
    try {
      const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(d.iv) }, await sealKey(d.k), unb64(d.c))));
      keys.set(d.from, d.k); onSignal(d.from, m);
    } catch (e) {}
  };

  // Where another player is: [id, kind, x, y, z, yaw, vx, vz, acts].
  const hear = (m, how) => {
    if (!Array.isArray(m) || m[0] === me || typeof m[0] !== 'string' || m[0].length > 16 || m.length < 9) return;
    for (let i = 1; i < 9; i++) if (typeof m[i] !== 'number' || !isFinite(m[i])) return;
    got++; if (how) direct++; else relayed++;
    const o = others.get(m[0]);
    others.set(m[0], { kind: m[1] | 0, x: m[2], y: m[3], z: m[4], yaw: m[5], vx: m[6], vz: m[7], acts: (m[8] | 0) | (o ? o.acts : 0), at: performance.now() });
  };

  // Wild creatures are shared over direct connections. Of the players connected to each other, the one with the
  // smallest id runs them; the others show copies, report the harm they deal and are told the harm they take.
  const E = j => 32 + j * 30, num = v => typeof v === 'number' && isFinite(v);
  let host = null, shared = 0;
  const say = (id, o) => { const p = peers.get(id); if (p && p.dc && p.dc.readyState === 'open') { try { p.dc.send(JSON.stringify(o)); } catch (e) {} } };
  const role = () => {
    let least = me, any = false;
    for (const [id, p] of peers) if (p.dc && p.dc.readyState === 'open') { any = true; if (id < least) least = id; }
    const now = any ? least : null, S = state();
    if (now !== host) { const was = host; host = now; if (host && host !== me && (was === null || was === me)) for (let j = 1; j < 20; j++) S[E(j)] = 0; for (let j = 1; j < 24; j++) S[E(j) + 16] = 0; }
    S[20] = host && host !== me ? 1 : 0;
  };
  const data = (from, o) => {
    const S = state();
    if (Array.isArray(o.m) && from === host && host !== me && o.m.length < 20) {
      const seen = new Set(); shared++;
      for (const c of o.m) {
        if (!Array.isArray(c) || c.length < 15 || !c.every(num)) continue;
        const j = c[0] | 0; if (j < 1 || j > 19 || c[1] < 0 || c[1] > 31) continue;
        const a = E(j); seen.add(j);
        if (c[14] === 2) { if (S[a] === 1) { S[a] = 2; S[a + 18] = 0; } continue; }
        if (S[a] !== 1 || S[a + 1] !== (c[1] | 0)) { const owed = S[a + 16]; S.fill(0, a, a + 30); S[a + 2] = c[2]; S[a + 4] = c[4]; S[a + 14] = -1; S[a + 13] = -1; S[a + 24] = 1; S[a + 16] = owed; }
        S[a] = 1; S[a + 1] = c[1] | 0;
        S[a + 2] += (c[2] - S[a + 2]) * .5; S[a + 3] = c[3]; S[a + 4] += (c[4] - S[a + 4]) * .5;
        S[a + 5] = c[5]; S[a + 7] = c[6]; S[a + 23] = (c[7] - S[a + 8]) * 4; S[a + 8] = c[7];
        S[a + 9] = c[8]; S[a + 10] = Math.max(1, c[9]); S[a + 20] = c[10]; S[a + 21] = c[11]; S[a + 17] = c[12]; S[a + 26] = c[13];
        if (c[14] === 3 && S[a + 13] < 0) S[a + 13] = 0;
      }
      for (let j = 1; j < 20; j++) if (S[E(j)] === 1 && !seen.has(j)) S[E(j)] = 0;
    } else if (Array.isArray(o.d) && host === me && o.d.length < 20) {
      for (const c of o.d) { if (!Array.isArray(c) || !num(c[0]) || !num(c[1])) continue; const r = x.wilds_harm(stateAt, NS, c[0] | 0, c[1]); if (r > 0) say(from, { x: [Math.floor(r / 100), r % 100] }); }
    } else if (Array.isArray(o.x) && from === host && num(o.x[0]) && num(o.x[1])) x.wilds_gain(stateAt, NS, o.x[0] | 0, o.x[1]);
    else if (num(o.u) && from === host) x.wilds_hurt(stateAt, NS, o.u);
    else if (o.r) record(from, o.r);
  };
  const share = () => {
    const S = state(), r = v => Math.round(v * 100) / 100;
    if (host === me) {
      const m = [];
      for (let j = 1; j < 20; j++) { const a = E(j); if (S[a] !== 1 && S[a] !== 2) continue; m.push([j, S[a + 1], r(S[a + 2]), r(S[a + 3]), r(S[a + 4]), r(S[a + 5]), r(S[a + 7]), r(S[a + 8]), r(S[a + 9]), S[a + 10], S[a + 20], r(S[a + 21]), S[a + 17], r(S[a + 26]), S[a] === 2 ? 2 : S[a + 13] >= 0 && S[a + 13] < .15 ? 3 : 1]); }
      for (const [id, p] of peers) if (p.dc && p.dc.readyState === 'open') say(id, { m });
      for (let n = 0; n < 4; n++) { const a = E(20 + n) + 16; if (S[a] > 0) { if (places[n]) say(places[n], { u: r(S[a]) }); S[a] = 0; } }
    } else if (host) {
      const d = [];
      for (let j = 1; j < 20; j++) { const a = E(j) + 16; if (S[a] > 0) { d.push([j, r(S[a])]); S[a] = 0; } }
      if (d.length) say(host, { d });
    }
  };

  // Progress is never kept on this device. A signed record of it goes to the players connected to us, who pass
  // it on to the players they meet and give it back when we return. Only a key that proves who we are stays
  // here. Records live in memory alone, so when nobody is playing any more, they are gone.
  const KEPT = 32 + 24 * 30 + 64, ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
  const records = new Map(); let key = null, myKey = '', mine = null, lastSaved = '', lastSave = 0, restored = false;
  const b64 = u => btoa(String.fromCharCode(...u)), unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const signed = r => enc.encode(r.k + '|' + r.n + '|' + JSON.stringify(r.d));
  const identity = async () => {
    try {
      const name = env.keyName || 'wildbeat-key'; let jwk = null;
      try { jwk = JSON.parse(localStorage.getItem(name)); } catch (e) {}
      if (!jwk || !jwk.d) { const pair = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']); jwk = await crypto.subtle.exportKey('jwk', pair.privateKey); try { localStorage.setItem(name, JSON.stringify(jwk)); } catch (e) {} }
      key = await crypto.subtle.importKey('jwk', jwk, ALG, false, ['sign']); myKey = jwk.x + '.' + jwk.y;
    } catch (e) { key = null; }
  };
  const valid = async r => {
    if (!r || typeof r.k !== 'string' || r.k.length > 100 || typeof r.s !== 'string' || r.s.length > 120 || !num(r.n) || !Array.isArray(r.d) || r.d.length !== 163 || !r.d.every(num)) return false;
    try { const [kx, ky] = r.k.split('.'); const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: kx, y: ky }, ALG, false, ['verify']); return await crypto.subtle.verify(SIG, k, unb64(r.s), signed(r)); } catch (e) { return false; }
  };
  const record = async (from, r) => {
    if (!r || typeof r.k !== 'string') return;
    const had = r.k === myKey ? mine : records.get(r.k); if (had && had.n >= r.n) return;
    if (!(await valid(r))) return;
    if (r.k === myKey) {
      // Our own record, given back. It is taken up only by a game that has earned nothing yet.
      const S = state(); if (restored || S[5] > 0 || S[32] !== 1) return;
      S[13] = r.d[1]; S[5] = r.d[2]; for (let i = 0; i < 160; i++) S[KEPT + i] = r.d[3 + i];
      if (x.wilds_restore(stateAt, NS, r.d[0] | 0)) { restored = true; mine = r; lastSaved = JSON.stringify(r.d); }
      return;
    }
    if (records.size >= 200 && !records.has(r.k)) return;
    records.set(r.k, r);
    for (const [id] of peers) if (id !== from) say(id, { r });
  };
  const greet = id => { if (mine) say(id, { r: mine }); let n = 0; for (const r of records.values()) { if (n++ > 60) break; say(id, { r }); } };
  const save = async now => {
    if (!key || now - lastSave < 5000) return; lastSave = now;
    const S = state(); if (S[32] !== 1 || S[5] <= 0) return;
    x.wilds_save(stateAt, NS);
    const d = [S[33] | 0, S[13], S[5]]; for (let i = 0; i < 160; i++) d.push(Math.round(S[KEPT + i] * 1000) / 1000);
    const text = JSON.stringify(d); if (text === lastSaved) return; lastSaved = text;
    const r = { k: myKey, n: Date.now(), d }; r.s = b64(new Uint8Array(await crypto.subtle.sign(SIG, key, signed(r))));
    mine = r; for (const [id] of peers) say(id, { r });
  };

  // Direct connections. Of two players the one with the smaller id calls the other.
  const drop = id => { const p = peers.get(id); if (!p) return; if (env.debug) console.log('net drop', id, p.pc.connectionState, new Error().stack.split('\n')[2]); peers.delete(id); try { p.pc.close(); } catch (e) {} };
  const wire = (id, p, dc) => { p.dc = dc; dc.onmessage = e => { try { const m = JSON.parse(e.data); if (Array.isArray(m)) { if (m[0] === id) { p.heard = performance.now(); hear(m, 1); } } else if (m && typeof m === 'object') data(id, m); } catch (err) {} }; dc.onclose = () => { if (peers.get(id) === p) drop(id); }; dc.onopen = () => greet(id); if (dc.readyState === 'open') greet(id); };
  const settled = pc => new Promise(done => { if (pc.iceGatheringState === 'complete') return done(); const t = setTimeout(done, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); });
  const make = id => {
    if (typeof RTCPeerConnection === 'undefined' || peers.size >= 8) return null;
    const p = { pc: new RTCPeerConnection({ iceServers: ICE }), dc: null, at: performance.now(), n: 0 }; peers.set(id, p);
    p.pc.onconnectionstatechange = () => { if (env.debug) console.log('net state', id, p.pc.connectionState); if (['failed', 'closed'].includes(p.pc.connectionState) && peers.get(id) === p) drop(id); };
    p.pc.ondatachannel = e => wire(id, p, e.channel);
    return p;
  };
  const call = async id => {
    const p = make(id); if (!p) return;
    p.n = 1 + Math.floor(Math.random() * 1e9); wire(id, p, p.pc.createDataChannel('w', { ordered: false, maxRetransmits: 0 }));
    try { await p.pc.setLocalDescription(await p.pc.createOffer()); await settled(p.pc); if (peers.get(id) === p) signal(id, { o: p.pc.localDescription.sdp, n: p.n }); } catch (e) { console.log('net call', String(e)); drop(id); }
  };
  const onSignal = async (from, m) => {
    if (env.debug) console.log('net signal in', from, Object.keys(m)[0], (peers.get(from) || { pc: {} }).pc.signalingState);
    try {
      if (typeof m.o === 'string' && m.o.length < 20000 && from < me) {
        drop(from); const p = make(from); if (!p) return;
        await p.pc.setRemoteDescription({ type: 'offer', sdp: m.o });
        await p.pc.setLocalDescription(await p.pc.createAnswer()); await settled(p.pc); if (peers.get(from) === p) signal(from, { a: p.pc.localDescription.sdp, n: m.n });
      } else if (typeof m.a === 'string' && m.a.length < 20000) {
        const p = peers.get(from); if (p && p.n === m.n && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: m.a });
      }
    } catch (e) { console.log('net signal', String(e)); drop(from); }
  };
  // A call-out: [id, cell x, cell z]. Anyone in a neighbouring cell that hears it may connect.
  const onHello = m => {
    if (!Array.isArray(m) || typeof m[0] !== 'string' || m[0] === me || m[0].length > 16) return;
    if (Math.abs(m[1] - cellX) > 1 || Math.abs(m[2] - cellZ) > 1 || typeof m[3] !== 'string' || m[3].length > 100) return;
    if (keys.size > 500) keys.clear(); keys.set(m[0], m[3]);
    const p = peers.get(m[0]);
    if (p && !(p.dc && p.dc.readyState === 'open') && performance.now() - p.at > 20000) drop(m[0]);
    if (!peers.has(m[0]) && me < m[0]) call(m[0]);
  };
  const take = d => { if (!d || typeof d !== 'object') return; if (d.h) onHello(d.h); else if (d.to === me && d.c) unseal(d); else if (d.p) hear(d.p, 0); };

  // A very small MQTT 3.1.1 client: connect, subscribe, publish, ping. Nothing is kept by the broker.
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, body) => { const len = []; let n = body.length; do { const d = n % 128; n = Math.floor(n / 128); len.push(n ? d | 128 : d); } while (n); const out = new Uint8Array(1 + len.length + body.length); out[0] = head; out.set(len, 1); out.set(body, 1 + len.length); return out; };
  const put = (head, body) => { if (ws && ws.readyState === 1) ws.send(packet(head, body)); };
  const pub = (t, d) => put(0x30, [...str(t), ...enc.encode(JSON.stringify(d))]);
  const topic = (cx, cz) => `wildbeat/3/${cx}/${cz}`;
  const open = () => {
    if (ws || typeof WebSocket === 'undefined') return;
    try { ws = new WebSocket(env.broker || BROKERS[tries++ % BROKERS.length], 'mqtt'); } catch (e) { ws = null; return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => put(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('wb' + me)]);
    ws.onmessage = e => {
      const b = new Uint8Array(e.data); let at = 0;
      while (at < b.length) {
        const type = b[at] >> 4; let len = 0, mul = 1, i = at + 1;
        for (; i < b.length; i++) { len += (b[i] & 127) * mul; mul *= 128; if (!(b[i] & 128)) { i++; break; } }
        if (type === 2) { up = true; subs = new Set(); put(0x82, [0, 1, ...str('wildbeat/3/to/' + me), 0]); }
        if (type === 3 && i + 2 <= b.length) { const tl = (b[i] << 8) | b[i + 1]; try { take(JSON.parse(dec.decode(b.subarray(i + 2 + tl, i + len)))); } catch (err) {} }
        at = i + len;
      }
    };
    ws.onclose = ws.onerror = () => { if (ws) { ws.onclose = ws.onerror = null; try { ws.close(); } catch (e) {} } ws = null; up = false; setTimeout(open, 4000); };
  };

  const tick = now => {
    if (!agreed) return;
    const S = state(), px = S[34], py = S[35], pz = S[36];
    cellX = Math.floor(px / CELL); cellZ = Math.floor(pz / CELL);
    if (up) {
      const want = new Set();
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add(topic(cellX + i, cellZ + j));
      for (const t of want) if (!subs.has(t)) { put(0x82, [0, 1, ...str(t), 0]); subs.add(t); }
      for (const t of subs) if (!want.has(t)) { put(0xA2, [0, 2, ...str(t)]); subs.delete(t); }
      if (now - lastPing > 30000) { lastPing = now; put(0xC0, []); }
    }
    if (now - lastHello > 2000) { lastHello = now; const d = { h: [me, cellX, cellZ, boxPub] }; if (local) local.postMessage(d); if (up) pub(topic(cellX, cellZ), d); }
    if (now - lastSend > 100 && S[32] === 1) {
      lastSend = now; sent++;
      const r = v => Math.round(v * 100) / 100;
      const m = [me, S[33] | 0, r(px), r(py), r(pz), r(S[40]), r(S[37]), r(S[39]), (S[45] >= 0 && S[45] < .15 ? 1 : 0) | (S[46] >= 0 && S[46] < .15 ? 2 : 0)];
      const text = JSON.stringify(m); let waiting = false;
      for (const [, p] of peers) { if (p.dc && p.dc.readyState === 'open') { try { p.dc.send(text); } catch (e) {} } else if (now - p.at > 5000) waiting = true; }
      role(); share(); save(now);
      // Only while a direct connection has not come up do positions take the long way round.
      if (waiting) { if (up) pub(topic(cellX, cellZ), { p: m }); else if (local) local.postMessage({ p: m }); }
    }
    // The four nearest players within 200 m take the four places; one who has been silent for 3 s is gone.
    for (const [id, o] of others) if (now - o.at > 3000) others.delete(id);
    for (const [id, p] of peers) if (p.heard && now - p.heard > 12000) drop(id);
    const near = [...others].map(([id, o]) => [Math.hypot(o.x - px, o.z - pz), id, o]).filter(a => a[0] < 200).sort((a, b) => a[0] - b[0]).slice(0, 4);
    for (let n = 0; n < 4; n++) if (places[n] && !near.some(a => a[1] === places[n])) { places[n] = null; x.wilds_peer(stateAt, NS, n, 0, 0, 0, 0, 0, 0, 0, 0, 0); }
    for (const [, id, o] of near) {
      let n = places.indexOf(id); if (n < 0) { n = places.indexOf(null); if (n < 0) continue; places[n] = id; }
      x.wilds_peer(stateAt, NS, n, 1, o.kind, o.x, o.y, o.z, o.yaw, o.vx, o.vz, o.acts); o.acts = 0;
    }
    const k = places.filter(Boolean).length, n = open_();
    note.textContent = 'Multiplayer test. ' + (n ? 'Connected directly to ' + n + (n > 1 ? ' players.' : ' player.') : k ? 'A player is nearby, but no direct connection has come up: you see each other, creatures and progress are not shared.' : up ? 'Nobody nearby.' : 'Looking for others.');
  };
  const link = () => { const S = state(); return location.origin + location.pathname + '#at=' + Math.round(S[34]) + ',' + Math.round(S[36]); };
  const open_ = () => [...peers.values()].filter(p => p.dc && p.dc.readyState === 'open').length;
  return { tick, me, others, peers, link, stats: () => ({ up, sent, got, direct, relayed, host: host === null ? 'none' : host === me ? 'me' : 'other', shared, held: records.size, saved: mine ? mine.n : 0, restored, open: open_(), near: places.filter(Boolean).length }) };
};
