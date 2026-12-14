// Junglewires Live: shows everyone on junglewires.com as a little 3D explorer.
// One Durable Object ("Plaza") holds the room. Each visitor gets a random
// animal name and the first free color slot. Nothing personal is stored:
// no IP, no cookies, and a visitor disappears when they leave.
import { DurableObject } from "cloudflare:workers";

const ALLOWED_ORIGINS = [
  "https://junglewires.com",
  "https://www.junglewires.com",
  "https://centerdata27.github.io",
];
const MAX_PEOPLE = 40;
const ROOM_RADIUS = 9;
const ANIMALS = ["Jaguar", "Tiger", "Monkey", "Gorilla", "Sloth", "Tree Frog", "Toucan", "Parrot",
  "Capybara", "Elephant", "Turtle", "Chameleon"];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 0));
const round = (v) => Math.round(v * 100) / 100;

export class Plaza extends DurableObject {
  people() {
    return this.ctx.getWebSockets().map((ws) => ({ ws, p: ws.deserializeAttachment() })).filter((x) => x.p);
  }

  broadcast(msg, except) {
    const data = JSON.stringify(msg);
    for (const { ws } of this.people()) {
      if (ws !== except) {
        try { ws.send(data); } catch { /* closing */ }
      }
    }
  }

  // AI poll: one shared tally, stored in this object's storage. No IPs, no cookies.
  async poll(request) {
    const OPTIONS = 4;
    let counts = (await this.ctx.storage.get("ai1")) || new Array(OPTIONS).fill(0);
    if (request.method === "POST") {
      let c = -1;
      try { const body = await request.text(); if (body.length < 100) c = JSON.parse(body).c; } catch { /* bad body */ }
      if (!Number.isInteger(c) || c < 0 || c >= OPTIONS) {
        return Response.json({ error: "bad choice" }, { status: 400 });
      }
      counts = counts.slice();
      counts[c]++;
      await this.ctx.storage.put("ai1", counts);
    }
    return Response.json({ counts, total: counts.reduce((a, b) => a + b, 0) });
  }

  async fetch(request) {
    if (new URL(request.url).pathname === "/poll") return this.poll(request);
    const current = this.people();
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    if (current.length >= MAX_PEOPLE) {
      server.send(JSON.stringify({ t: "full", max: MAX_PEOPLE }));
      server.close(1013, "room full");
      return new Response(null, { status: 101, webSocket: client });
    }
    const usedSlots = new Set(current.map((x) => x.p.slot));
    let slot = 0;
    while (usedSlots.has(slot)) slot++;
    // A different animal for everyone; once all are taken, number the repeats ("Jaguar 2").
    const usedNames = new Set(current.map((x) => x.p.name));
    const free = ANIMALS.filter((a) => !usedNames.has(a));
    let name = free.length ? free[Math.floor(Math.random() * free.length)] : null;
    if (!name) {
      const base = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
      let n = 2;
      while (usedNames.has(`${base} ${n}`)) n++;
      name = `${base} ${n}`;
    }
    const angle = Math.random() * Math.PI * 2;
    const me = {
      id: crypto.randomUUID().slice(0, 8),
      slot,
      name,
      x: round(Math.cos(angle) * 3),
      z: round(Math.sin(angle) * 3),
      r: 0,
      a: 0,
      last: 0,
    };
    server.serializeAttachment(me);
    const pub = ({ id, slot, name, x, z, r, a }) => ({ id, slot, name, x, z, r, a });
    server.send(JSON.stringify({ t: "hi", you: pub(me), peers: current.map((x) => pub(x.p)) }));
    this.broadcast({ t: "join", p: pub(me) }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    const me = ws.deserializeAttachment();
    if (!me || typeof raw !== "string" || raw.length > 200) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const now = Date.now();
    if (m.t === "s") {
      if (now - me.last < 50) return; // max ~20 updates/second per person
      const x = clamp(m.x, -ROOM_RADIUS, ROOM_RADIUS);
      const z = clamp(m.z, -ROOM_RADIUS, ROOM_RADIUS);
      const len = Math.hypot(x, z);
      const k = len > ROOM_RADIUS ? ROOM_RADIUS / len : 1;
      me.x = round(x * k); me.z = round(z * k);
      me.r = round(clamp(m.r, -10, 10));
      me.a = [0, 1, 2, 3].includes(m.a) ? m.a : 0;
      me.last = now;
      ws.serializeAttachment(me);
      this.broadcast({ t: "s", id: me.id, x: me.x, z: me.z, r: me.r, a: me.a }, ws);
    } else if (m.t === "ping") {
      ws.send('{"t":"pong"}');
    }
  }

  leave(ws) {
    const me = ws.deserializeAttachment();
    if (!me) return;
    ws.serializeAttachment(null);
    this.broadcast({ t: "bye", id: me.id }, ws);
  }

  async webSocketClose(ws) { this.leave(ws); }
  async webSocketError(ws) { this.leave(ws); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      return new Response("Junglewires Live is running.", { headers: { "content-type": "text/plain" } });
    }
    if (url.pathname === "/poll") {
      const origin = request.headers.get("Origin") || "";
      const devOrigin = env.ALLOW_LOCAL === "1" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      const ok = ALLOWED_ORIGINS.includes(origin) || devOrigin;
      const cors = { "Access-Control-Allow-Origin": ok ? origin : ALLOWED_ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "content-type", "Vary": "Origin" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (request.method === "POST" && !ok) return new Response("Forbidden", { status: 403, headers: cors });
      if (request.method !== "GET" && request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });
      const res = await env.PLAZA.get(env.PLAZA.idFromName("poll")).fetch(request);
      const h = new Headers(res.headers);
      for (const [k, v] of Object.entries(cors)) h.set(k, v);
      h.set("Cache-Control", "no-store");
      return new Response(res.body, { status: res.status, headers: h });
    }
    if (url.pathname !== "/plaza") return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const origin = request.headers.get("Origin") || "";
    const devOrigin = env.ALLOW_LOCAL === "1" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    if (!ALLOWED_ORIGINS.includes(origin) && !devOrigin) {
      return new Response("Forbidden", { status: 403 });
    }
    const stub = env.PLAZA.get(env.PLAZA.idFromName("main"));
    return stub.fetch(request);
  },
};
