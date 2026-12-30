// Playing together, first version. Every player runs their own game and tells the others nearby where they
// are, ten times a second. There is no game server: players meet on a topic of a public message broker named
// after the part of the world they stand in, so only people who are close hear each other. Monsters are not
// shared yet. In the same browser, tabs also hear each other directly, which is how this is tested.
const Net = env => {
  const { x, stateAt, NS, state } = env;
  const me = Math.random().toString(36).slice(2, 10), CELL = 256, others = new Map(), places = [null, null, null, null];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  let ws = null, up = false, tries = 0, subs = new Set(), lastSend = 0, lastPing = 0, local = null, sent = 0, got = 0;

  const hear = m => {
    if (!Array.isArray(m) || m[0] === me || typeof m[0] !== 'string' || m.length < 9) return;
    for (let i = 1; i < 9; i++) if (typeof m[i] !== 'number' || !isFinite(m[i])) return;
    got++; others.set(m[0], { kind: m[1] | 0, x: m[2], y: m[3], z: m[4], yaw: m[5], vx: m[6], vz: m[7], acts: m[8] | 0, at: performance.now() });
  };
  try { local = new BroadcastChannel('wildbeat-1'); local.onmessage = e => hear(e.data); } catch (e) {}

  // A very small MQTT 3.1.1 client: connect, subscribe, publish, ping. Nothing is kept by the broker.
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); len.push(n ? d | 128 : d); } while (n); return new Uint8Array([head, ...len, ...body]); };
  const put = (head, body) => { if (ws && ws.readyState === 1) ws.send(packet(head, body)); };
  const topic = (cx, cz) => `wildbeat/1/${cx}/${cz}`;
  const open = () => {
    if (ws || typeof WebSocket === 'undefined') return;
    const url = env.broker || BROKERS[tries++ % BROKERS.length];
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { ws = null; return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => put(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('wb' + me)]);
    ws.onmessage = e => {
      const b = new Uint8Array(e.data); let at = 0;
      while (at < b.length) {
        const type = b[at] >> 4; let len = 0, mul = 1, i = at + 1;
        for (; i < b.length; i++) { len += (b[i] & 127) * mul; mul *= 128; if (!(b[i] & 128)) { i++; break; } }
        if (type === 2) { up = true; subs = new Set(); }
        if (type === 3 && i + 2 <= b.length) { const tl = (b[i] << 8) | b[i + 1]; try { hear(JSON.parse(dec.decode(b.subarray(i + 2 + tl, i + len)))); } catch (err) {} }
        at = i + len;
      }
    };
    ws.onclose = ws.onerror = () => { if (ws) { ws.onclose = ws.onerror = null; try { ws.close(); } catch (e) {} } ws = null; up = false; setTimeout(open, 4000); };
  };
  if (!env.quiet) open();

  const tick = now => {
    const S = state(), px = S[34], py = S[35], pz = S[36];
    if (now - lastSend > 100 && S[32] === 1) {
      lastSend = now; sent++;
      const r = v => Math.round(v * 100) / 100;
      const m = [me, S[33] | 0, r(px), r(py), r(pz), r(S[40]), r(S[37]), r(S[39]), (S[45] >= 0 && S[45] < .15 ? 1 : 0) | (S[46] >= 0 && S[46] < .15 ? 2 : 0)];
      if (local) local.postMessage(m);
      if (up) {
        const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL), want = new Set();
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add(topic(cx + i, cz + j));
        for (const t of want) if (!subs.has(t)) { put(0x82, [0, 1, ...str(t), 0]); subs.add(t); }
        for (const t of subs) if (!want.has(t)) { put(0xA2, [0, 2, ...str(t)]); subs.delete(t); }
        put(0x30, [...str(topic(cx, cz)), ...enc.encode(JSON.stringify(m))]);
        if (now - lastPing > 30000) { lastPing = now; put(0xC0, []); }
      }
    }
    // The four nearest players within 200 m take the four places; one who has been silent for 3 s is gone.
    for (const [id, o] of others) if (now - o.at > 3000) others.delete(id);
    const near = [...others].map(([id, o]) => [Math.hypot(o.x - px, o.z - pz), id, o]).filter(a => a[0] < 200).sort((a, b) => a[0] - b[0]).slice(0, 4);
    for (let n = 0; n < 4; n++) if (places[n] && !near.some(a => a[1] === places[n])) { places[n] = null; x.wilds_peer(stateAt, NS, n, 0, 0, 0, 0, 0, 0, 0, 0, 0); }
    for (const [, id, o] of near) {
      let n = places.indexOf(id); if (n < 0) { n = places.indexOf(null); if (n < 0) continue; places[n] = id; }
      x.wilds_peer(stateAt, NS, n, 1, o.kind, o.x, o.y, o.z, o.yaw, o.vx, o.vz, o.acts); o.acts = 0;
    }
  };
  const link = () => { const S = state(); return location.origin + location.pathname + '#at=' + Math.round(S[34]) + ',' + Math.round(S[36]); };
  return { tick, me, others, link, stats: () => ({ up, sent, got, near: places.filter(Boolean).length }) };
};
