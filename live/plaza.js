// Junglewires Live Plaza: everyone on the page right now, as little 3D explorers.
// Connects to the Junglewires Live server (Cloudflare Worker) only while the
// section is on screen. No names, accounts or tracking: each visitor gets a
// random animal name and their own color, and disappears when they leave.
import * as THREE from 'three';

const DEFAULT_URL = 'wss://junglewires-live.0kevindelacruz0.workers.dev/plaza';
const root = document.getElementById('plaza');
if (root) start(root);

function liveUrl() {
  const q = new URLSearchParams(location.search).get('live');
  const local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);
  return q && local ? q : (root.dataset.server || DEFAULT_URL);
}

function colorFor(slot) {
  const c = new THREE.Color();
  c.setHSL(((slot * 137.508) % 360) / 360, 0.72, 0.6);
  return c;
}
const cssColor = (slot) => '#' + colorFor(slot).getHexString();

function makeLabel(text, you) {
  const cv = document.createElement('canvas');
  const s = 2; cv.width = 256 * s; cv.height = 64 * s;
  const g = cv.getContext('2d');
  g.scale(s, s);
  g.font = '600 26px Inter, system-ui, sans-serif';
  const w = Math.min(240, g.measureText(text).width + 30);
  g.fillStyle = you ? 'rgba(236,247,239,.95)' : 'rgba(4,16,11,.72)';
  g.beginPath(); g.roundRect((256 - w) / 2, 10, w, 42, 21); g.fill();
  g.fillStyle = you ? '#04100B' : '#ECF7EF';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(2.2, 0.55, 1);
  sp.position.y = 1.95;
  sp.renderOrder = 10;
  return sp;
}

function makeAvatar(p, you) {
  const col = colorFor(p.slot);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.05 });
  const headMat = new THREE.MeshStandardMaterial({ color: col.clone().offsetHSL(0, -0.05, 0.08), roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 6, 16), mat);
  body.position.y = 0.6;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 16), headMat);
  head.position.y = 1.2;
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const black = new THREE.MeshBasicMaterial({ color: 0x0a0f0c });
  for (const sx of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), white);
    eye.position.set(sx, 1.24, 0.24);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), black);
    pupil.position.set(sx, 1.24, 0.31);
    g.add(eye, pupil);
  }
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x7ddc6a, roughness: 0.5 }));
  leaf.scale.set(1, 0.35, 0.6); leaf.position.set(0.06, 1.52, 0); leaf.rotation.z = -0.5;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 6),
    new THREE.MeshStandardMaterial({ color: 0x5aa64c }));
  stem.position.set(0, 1.47, 0);
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.28, 4, 8);
  const armL = new THREE.Group(); const armR = new THREE.Group();
  const aL = new THREE.Mesh(armGeo, mat); aL.position.y = -0.18; armL.add(aL);
  const aR = new THREE.Mesh(armGeo, mat); aR.position.y = -0.18; armR.add(aR);
  armL.position.set(-0.36, 0.88, 0); armR.position.set(0.36, 0.88, 0);
  armL.rotation.z = 0.15; armR.rotation.z = -0.15;
  const legGeo = new THREE.CapsuleGeometry(0.08, 0.16, 4, 8);
  const legL = new THREE.Mesh(legGeo, mat); legL.position.set(-0.13, 0.16, 0);
  const legR = new THREE.Mesh(legGeo, mat); legR.position.set(0.13, 0.16, 0);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01;
  const rig = new THREE.Group();
  rig.add(body, head, leaf, stem, armL, armR, legL, legR);
  for (const c of g.children.slice()) { g.remove(c); rig.add(c); }
  g.add(rig, shadow);
  if (you) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 40),
      new THREE.MeshBasicMaterial({ color: 0x5cffb0, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
    g.add(ring);
  }
  g.add(makeLabel(you ? `You · ${p.name}` : p.name, you));
  g.scale.setScalar(1.35);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.r || 0;
  return { g, rig, armL, armR, legL, legR, p: { ...p }, target: { x: p.x, z: p.z, r: p.r || 0 },
    anim: p.a || 0, animT: 0, walk: 0 };
}

function start(root) {
  const stage = root.querySelector('.pz-stage');
  const canvas = root.querySelector('canvas');
  const statusEl = root.querySelector('.pz-status');
  const countEl = root.querySelector('.pz-count');
  const listEl = root.querySelector('.pz-list');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  } catch {
    statusEl.textContent = 'Your browser can’t show 3D here.';
    return;
  }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04100b);
  scene.fog = new THREE.Fog(0x04100b, 16, 34);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xcffff0, 0x0b2418, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d6, 1.6);
  sun.position.set(5, 10, 6); scene.add(sun);
  const glow = new THREE.PointLight(0x5cffb0, 6, 18, 1.6); glow.position.set(0, 3, 0); scene.add(glow);

  // The clearing
  const floor = new THREE.Mesh(new THREE.CircleGeometry(10, 64),
    new THREE.MeshStandardMaterial({ color: 0x0d2a1c, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const edge = new THREE.Mesh(new THREE.RingGeometry(9.3, 9.42, 96),
    new THREE.MeshBasicMaterial({ color: 0x5cffb0, transparent: true, opacity: 0.35 }));
  edge.rotation.x = -Math.PI / 2; edge.position.y = 0.01; scene.add(edge);
  const inner = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.26, 64),
    new THREE.MeshBasicMaterial({ color: 0xc6ff4d, transparent: true, opacity: 0.18 }));
  inner.rotation.x = -Math.PI / 2; inner.position.y = 0.01; scene.add(inner);
  const outer = new THREE.Mesh(new THREE.RingGeometry(10, 40, 64),
    new THREE.MeshStandardMaterial({ color: 0x07160f, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.01; scene.add(outer);

  // Trees and ferns around the edge
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.9 });
  const leafMats = [0x14532d, 0x166534, 0x1f6f3f].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.sin(i * 7.3) * 0.08;
    const rad = 11 + (i % 3) * 1.6 + Math.sin(i * 3.1) * 0.6;
    const h = 2.8 + ((i * 37) % 10) / 4;
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, h, 8), trunkMat);
    trunk.position.y = h / 2; t.add(trunk);
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3 - k * 0.3, 1.5, 9), leafMats[(i + k) % 3]);
      cone.position.y = h + k * 0.75 - 0.2; t.add(cone);
    }
    t.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
    t.rotation.y = i;
    scene.add(t);
  }
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x1f7a45, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + 0.2;
    const rad = 9.7 + (i % 4) * 0.25;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 5), fernMat);
    f.position.set(Math.cos(a) * rad, 0.35, Math.sin(a) * rad);
    scene.add(f);
  }

  // Fireflies
  const N = 70;
  const fpos = new Float32Array(N * 3); const fseed = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 10;
    fpos.set([Math.cos(a) * r, 0.5 + Math.random() * 3.5, Math.sin(a) * r], i * 3);
    fseed.push(Math.random() * 10);
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const flies = new THREE.Points(fgeo, new THREE.PointsMaterial({ color: 0xffe27a, size: 0.09, transparent: true, opacity: 0.85 }));
  scene.add(flies);
  const fbase = fpos.slice();

  // People
  const people = new Map(); // id -> avatar
  let me = null;
  let solo = false;

  function addPerson(p, you) {
    if (people.has(p.id)) return;
    const av = makeAvatar(p, you);
    people.set(p.id, av);
    scene.add(av.g);
    if (you) me = av;
    renderList();
  }
  function removePerson(id) {
    const av = people.get(id);
    if (!av) return;
    scene.remove(av.g);
    av.g.traverse((o) => { o.geometry?.dispose?.(); if (o.material?.map) o.material.map.dispose(); });
    people.delete(id);
    renderList();
  }
  function clearPeople() { for (const id of [...people.keys()]) removePerson(id); me = null; }

  function renderList() {
    const n = people.size;
    countEl.textContent = n === 1 ? (solo ? 'Just you (offline)' : 'Just you right now') : `${n} people here now`;
    const items = [...people.values()].sort((a, b) => (b === me) - (a === me) || a.p.slot - b.p.slot);
    listEl.innerHTML = '';
    for (const av of items.slice(0, 12)) {
      const li = document.createElement('li');
      const dot = document.createElement('i'); dot.style.background = cssColor(av.p.slot);
      li.append(dot, document.createTextNode(av === me ? `${av.p.name} (you)` : av.p.name));
      listEl.append(li);
    }
    if (items.length > 12) {
      const li = document.createElement('li'); li.textContent = `+${items.length - 12} more`; listEl.append(li);
    }
  }

  // Network
  let ws = null, retry = 0, wantOnline = false, lastSent = 0, lastPing = 0, dirty = true;
  function setStatus(t, cls) { statusEl.textContent = t; statusEl.dataset.state = cls; }

  function goSolo(msg) {
    if (solo && me) { setStatus(msg, 'off'); return; }
    solo = true;
    clearPeople();
    addPerson({ id: 'me', slot: 0, name: 'Explorer', x: 0, z: 3, r: 0, a: 0 }, true);
    setStatus(msg, 'off');
  }

  function connect() {
    if (ws || !wantOnline) return;
    setStatus('Connecting…', 'wait');
    let sock;
    try { sock = new WebSocket(liveUrl()); } catch { goSolo('Live view is offline right now. You can still walk around.'); return; }
    ws = sock;
    const timeout = setTimeout(() => { if (sock.readyState !== 1) sock.close(); }, 8000);
    sock.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hi') {
        clearTimeout(timeout);
        retry = 0; solo = false;
        clearPeople();
        addPerson(m.you, true);
        for (const p of m.peers) addPerson(p, false);
        setStatus('Live', 'on');
        dirty = true;
      } else if (m.t === 'join') addPerson(m.p, false);
      else if (m.t === 'bye') removePerson(m.id);
      else if (m.t === 's') {
        const av = people.get(m.id);
        if (!av || av === me) return;
        av.target = { x: m.x, z: m.z, r: m.r };
        if (m.a !== av.p.a) { av.p.a = m.a; if (m.a >= 2) { av.anim = m.a; av.animT = 0; } }
        av.remoteWalk = m.a === 1;
      } else if (m.t === 'full') {
        goSolo('The plaza is full right now. Try again in a bit.');
        wantOnline = false;
      }
    };
    sock.onclose = () => {
      clearTimeout(timeout);
      if (ws === sock) ws = null;
      if (!wantOnline) return;
      goSolo('Live view is offline right now. You can still walk around.');
      retry = Math.min(retry + 1, 6);
      setTimeout(connect, 1000 * 2 ** retry);
    };
    sock.onerror = () => sock.close();
  }
  function disconnect() {
    wantOnline = false;
    if (ws) { const s = ws; ws = null; s.close(); }
    clearPeople(); solo = false; renderList();
    setStatus('Paused', 'wait');
  }
  function send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

  // Controls
  const keys = new Set();
  let tapTarget = null;
  let myAnim = 0, myAnimT = 0;
  const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  stage.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); tapTarget = null; e.preventDefault(); }
    else if (e.code === 'Space') { emote(3); e.preventDefault(); }
    else if (e.code === 'KeyE') emote(2);
  });
  stage.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
  stage.addEventListener('blur', () => keys.clear());

  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  canvas.addEventListener('pointerdown', (e) => {
    stage.focus({ preventScroll: true });
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(floor)[0];
    if (hit) tapTarget = { x: hit.point.x, z: hit.point.z };
  });
  function emote(a) {
    if (!me || myAnim >= 2) return;
    myAnim = a; myAnimT = 0; me.anim = a; me.animT = 0; dirty = true;
  }
  root.querySelector('[data-emote="wave"]').addEventListener('click', () => emote(2));
  root.querySelector('[data-emote="jump"]').addEventListener('click', () => emote(3));

  // Layout
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 600 ? 55 : 45;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // Loop
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3(0, 8, 11), camLook = new THREE.Vector3();
  let visible = false, raf = 0, hideTimer = 0;
  const angleLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

  function animateAvatar(av, dt, moving) {
    av.walk += dt * (moving ? 9 : 0);
    const sw = moving ? Math.sin(av.walk) : 0;
    av.legL.position.z = sw * 0.12; av.legR.position.z = -sw * 0.12;
    av.armL.rotation.x = -sw * 0.6; av.armR.rotation.x = sw * 0.6;
    av.armR.rotation.z = -0.15;
    let y = moving && !reduce ? Math.abs(Math.sin(av.walk)) * 0.06 : 0;
    if (av.anim === 2) { // wave
      av.animT += dt;
      av.armR.rotation.z = -2.6 + Math.sin(av.animT * 14) * 0.35;
      av.armR.rotation.x = 0;
      if (av.animT > 1.3) av.anim = 0;
    } else if (av.anim === 3) { // jump
      av.animT += dt;
      const t = av.animT / 0.6;
      y = t < 1 ? Math.sin(t * Math.PI) * 0.9 : 0;
      av.armL.rotation.z = 0.15 + (t < 1 ? 1.2 : 0); av.armR.rotation.z = -0.15 - (t < 1 ? 1.2 : 0);
      if (t >= 1) { av.anim = 0; av.armL.rotation.z = 0.15; }
    }
    if (!reduce && !moving && av.anim === 0) y += Math.sin(performance.now() / 600 + av.p.slot) * 0.015;
    av.rig.position.y = y;
  }

  function frame() {
    raf = visible ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    const now = performance.now();

    if (me) {
      let vx = 0, vz = 0;
      if (keys.has('u')) vz -= 1; if (keys.has('d')) vz += 1;
      if (keys.has('l')) vx -= 1; if (keys.has('r')) vx += 1;
      if (!vx && !vz && tapTarget) {
        const dx = tapTarget.x - me.g.position.x, dz = tapTarget.z - me.g.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.15) tapTarget = null; else { vx = dx / d; vz = dz / d; }
      }
      const moving = !!(vx || vz);
      if (moving) {
        const len = Math.hypot(vx, vz);
        let nx = me.g.position.x + (vx / len) * 3.4 * dt, nz = me.g.position.z + (vz / len) * 3.4 * dt;
        const rr = Math.hypot(nx, nz);
        if (rr > 8.8) { nx *= 8.8 / rr; nz *= 8.8 / rr; }
        me.g.position.x = nx; me.g.position.z = nz;
        me.g.rotation.y = angleLerp(me.g.rotation.y, Math.atan2(vx, vz), 1 - Math.exp(-14 * dt));
        dirty = true;
      }
      if (myAnim >= 2) { myAnimT += dt; if (myAnimT > (myAnim === 2 ? 1.3 : 0.6)) { myAnim = 0; dirty = true; } }
      const a = myAnim >= 2 ? myAnim : moving ? 1 : 0;
      if (me.lastA !== a) { me.lastA = a; dirty = true; }
      animateAvatar(me, dt, moving);
      if (!solo && ((dirty && now - lastSent > 70) || now - lastSent > 4000)) {
        send({ t: 's', x: +me.g.position.x.toFixed(2), z: +me.g.position.z.toFixed(2), r: +me.g.rotation.y.toFixed(2), a });
        lastSent = now; dirty = false;
      }
      if (!solo && now - lastPing > 25000) { send({ t: 'ping' }); lastPing = now; }
      // camera follows you, gently
      const wide = camera.aspect < 0.9;
      const want = new THREE.Vector3(me.g.position.x * 0.6, wide ? 9.5 : 7.2, me.g.position.z * 0.6 + (wide ? 11 : 9.5));
      camPos.lerp(want, 1 - Math.exp(-3 * dt));
      camLook.lerp(new THREE.Vector3(me.g.position.x * 0.7, 0.8, me.g.position.z * 0.7), 1 - Math.exp(-4 * dt));
    }
    camera.position.copy(camPos); camera.lookAt(camLook);

    for (const av of people.values()) {
      if (av === me) continue;
      const k = 1 - Math.exp(-10 * dt);
      const px = av.g.position.x, pz = av.g.position.z;
      av.g.position.x += (av.target.x - px) * k;
      av.g.position.z += (av.target.z - pz) * k;
      av.g.rotation.y = angleLerp(av.g.rotation.y, av.target.r, k);
      const moving = av.remoteWalk || Math.hypot(av.target.x - px, av.target.z - pz) > 0.05;
      animateAvatar(av, dt, moving);
    }

    if (!reduce) {
      const t = now / 1000;
      for (let i = 0; i < N; i++) {
        fpos[i * 3] = fbase[i * 3] + Math.sin(t * 0.4 + fseed[i]) * 0.5;
        fpos[i * 3 + 1] = fbase[i * 3 + 1] + Math.sin(t * 0.7 + fseed[i] * 2) * 0.3;
        fpos[i * 3 + 2] = fbase[i * 3 + 2] + Math.cos(t * 0.35 + fseed[i]) * 0.5;
      }
      fgeo.attributes.position.needsUpdate = true;
      flies.material.opacity = 0.6 + Math.sin(t * 2) * 0.25;
    }
    renderer.render(scene, camera);
  }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) {
      clearTimeout(hideTimer);
      if (!wantOnline) { wantOnline = true; connect(); }
      if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); }
    } else {
      hideTimer = setTimeout(disconnect, 20000); // leave the room 20s after you scroll away
    }
  }, { threshold: 0.15 }).observe(stage);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hideTimer = setTimeout(disconnect, 20000);
    else if (visible) { clearTimeout(hideTimer); if (!wantOnline) { wantOnline = true; connect(); } }
  });
  renderList();
}
