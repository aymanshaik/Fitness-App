// 3D exercise viewer. Builds an original mannequin and simple gym equipment from the
// same pose data as figures.js, then lets you drag to rotate and pinch to zoom.
// Build: npx esbuild src/viewer3d.src.js --bundle --minify --format=iife --global-name=Viewer3D --outfile=viewer3d.js
import * as THREE from 'three';

const Z_SH = 15, Z_HIP = 8.5;
const COL = { skin: 0xd9d9de, hl: 0xff5fa2, frame: 0x4a4a55, pad: 0x3a3a48, metal: 0xa3a3ae, mat: 0x3b2a35, floor: 0x1b2330 };

function mats() {
  return {
    skin: new THREE.MeshStandardMaterial({ color: COL.skin, roughness: 0.48, metalness: 0.04 }),
    hl: new THREE.MeshStandardMaterial({ color: COL.hl, roughness: 0.45, metalness: 0.02 }),
    frame: new THREE.MeshStandardMaterial({ color: COL.frame, roughness: 0.35, metalness: 0.6 }),
    pad: new THREE.MeshStandardMaterial({ color: COL.pad, roughness: 0.85, metalness: 0 }),
    metal: new THREE.MeshStandardMaterial({ color: COL.metal, roughness: 0.25, metalness: 0.85 }),
    mat: new THREE.MeshStandardMaterial({ color: COL.mat, roughness: 0.9 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x8d8d99, roughness: 0.4, metalness: 0.6 })
  };
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpD = new THREE.Vector3();
const V = (p, z) => new THREE.Vector3(p[0], p[1], z || 0);

// A segment is a unit-height tapered cylinder that is stretched between two points.
function segMesh(r1, r2, mat) {
  const g = new THREE.CylinderGeometry(r2, r1, 1, 20, 1);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function place(mesh, a, b) {
  tmpD.subVectors(b, a);
  const len = Math.max(0.001, tmpD.length());
  mesh.position.copy(a).addScaledVector(tmpD, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, tmpD.normalize());
  mesh.scale.set(1, len, 1);
}
function ball(r, mat, sx, sy, sz) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat);
  m.scale.set(sx || 1, sy || 1, sz || 1);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function dumbbell(M, len) {
  const g = new THREE.Group();
  const bar = segMesh(1.4, 1.4, M.metal); place(bar, new THREE.Vector3(0, -len / 2, 0), new THREE.Vector3(0, len / 2, 0)); g.add(bar);
  [-1, 1].forEach((s) => { const p = segMesh(4.5, 4.5, M.frame); place(p, new THREE.Vector3(0, s * len / 2 - 2.5, 0), new THREE.Vector3(0, s * len / 2 + 2.5, 0)); g.add(p); });
  return g; // long axis = local Y
}
const AXIS_Z = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, 0, 1));

function buildFigure(ex, M) {
  const h = ex.hl || [];
  const pick = (on) => (on ? M.hl : M.skin);
  const legs = h.includes('legs'), hams = h.includes('hams'), calves = h.includes('calves');
  const arms = h.includes('arms'), ua = arms || h.includes('ua');
  const torsoHl = h.includes('core') || h.includes('back') || h.includes('chest');
  const f = {
    pelvis: ball(10.5, pick(h.includes('glutes')), 1, 0.85, 1.45),
    abdomen: segMesh(9.5, 10.5, pick(h.includes('core'))),
    chest: ball(11, pick(h.includes('chest') || h.includes('back')), 0.82, 1.3, 1.5),
    neck: segMesh(3.6, 3.4, M.skin),
    head: ball(8.2, M.skin, 0.95, 1.22, 0.92),
    limbs: []
  };
  f.torsoHl = torsoHl;
  [1, -1].forEach((side) => {
    const L = {
      side,
      shoulder: ball(5.6, pick(ua), 1, 1, 1),
      ua: segMesh(4.9, 3.9, pick(ua)), elbow: ball(3.9, pick(ua)),
      fa: segMesh(3.8, 2.9, pick(arms)), hand: ball(3.4, M.skin, 1.05, 1.3, 0.8),
      hip: ball(7.2, pick(legs || hams || h.includes('glutes'))),
      th: segMesh(7.6, 5.2, pick(legs || hams)), knee: ball(5.2, pick(legs || hams)),
      sh: segMesh(5.1, 3.6, pick(legs || calves)), ankle: ball(3.6, M.skin),
      foot: segMesh(3.4, 2.6, M.skin)
    };
    f.limbs.push(L);
  });
  const g = new THREE.Group();
  [f.pelvis, f.abdomen, f.chest, f.neck, f.head].forEach((m) => g.add(m));
  f.limbs.forEach((L) => Object.values(L).forEach((m) => { if (m && m.isObject3D) g.add(m); }));
  f.group = g;
  return f;
}

function poseFigure(f, s) {
  const hipC = V(s.hip), shC = V(s.shoulder);
  const dir = tmpA.subVectors(shC, hipC).normalize().clone();
  f.pelvis.position.copy(hipC).addScaledVector(dir, 3);
  f.pelvis.quaternion.setFromUnitVectors(UP, dir);
  const chestC = shC.clone().addScaledVector(dir, -14);
  f.chest.position.copy(chestC); f.chest.quaternion.setFromUnitVectors(UP, dir);
  place(f.abdomen, hipC.clone().addScaledVector(dir, 4), chestC);
  const headC = V(s.head);
  const hd = tmpB.subVectors(headC, shC).normalize().clone();
  const neckTop = shC.clone().addScaledVector(hd, 9);
  place(f.neck, shC.clone().addScaledVector(hd, 1), neckTop);
  f.head.position.copy(headC).addScaledVector(hd, 1.5);
  f.head.quaternion.setFromUnitVectors(UP, hd);
  f.limbs.forEach((L) => {
    const n = L.side > 0;
    const zs = Z_SH * L.side, zh = Z_HIP * L.side;
    const sh = V(s.shoulder, zs), el = V(n ? s.ne : s.fe, zs), ha = V(n ? s.nh : s.fh, zs);
    const hp = V(s.hip, zh), kn = V(n ? s.nk : s.fk, zh), an = V(n ? s.na : s.fa, zh), to = V(n ? s.ntoe : s.ftoe, zh);
    L.shoulder.position.copy(sh); place(L.ua, sh, el); L.elbow.position.copy(el); place(L.fa, el, ha);
    L.hand.position.copy(ha); L.hand.quaternion.setFromUnitVectors(UP, tmpD.subVectors(ha, el).normalize());
    L.hip.position.copy(hp); place(L.th, hp, kn); L.knee.position.copy(kn); place(L.sh, kn, an);
    L.ankle.position.copy(an); place(L.foot, an, to.clone().addScaledVector(tmpD.subVectors(to, an).normalize(), 2));
  });
}

// ---------- Equipment ----------
function buildStatic(ex, M, g) {
  (ex.props || []).forEach((p) => {
    if (p.type === 'rect') {
      const isPad = p.fill === '#4a4a56', isLight = p.fill === '#55555f';
      const d = isPad ? 34 : (p.h > 60 ? 40 : 46);
      const b = box(p.w, p.h, d, isPad ? M.pad : (isLight ? M.frame : M.frame));
      b.position.set(p.x + p.w / 2, p.y + p.h / 2, 0); g.add(b);
    }
    if (p.type === 'line') {
      const isPad = p.c === '#4a4a56';
      for (let i = 0; i < p.p.length - 1; i++) {
        const a = V(p.p[i]), b = V(p.p[i + 1]);
        if (isPad) {
          const len = a.distanceTo(b), bx = box(p.w, len + 6, 34, M.pad);
          bx.position.copy(a).add(b).multiplyScalar(0.5);
          bx.quaternion.setFromUnitVectors(UP, tmpD.subVectors(b, a).normalize()); g.add(bx);
        } else {
          const r = (p.w || 4) / 2;
          [-1, 1].forEach((zz) => {
            if (p.p.length === 2 && p.w <= 4 && zz < 0) return;
            const z = p.w > 4 ? zz * 14 : 0;
            const m = segMesh(r, r, M.frame); place(m, V(p.p[i], z), V(p.p[i + 1], z)); g.add(m);
            const j = ball(r, M.frame); j.position.copy(V(p.p[i + 1], z)); g.add(j);
          });
        }
      }
    }
    if (p.type === 'circle') {
      const m = p.ring ? new THREE.Mesh(new THREE.TorusGeometry(p.r, 2.2, 12, 40), M.frame) : new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 10, 32), p.r > 8 ? M.frame : M.metal);
      if (!p.ring) m.quaternion.copy(AXIS_Z);
      m.position.set(p.c[0], p.c[1], 0); m.castShadow = true; g.add(m);
    }
    if (p.type === 'mat') {
      const x1 = p.x1 !== undefined ? p.x1 : -100, x2 = p.x2 !== undefined ? p.x2 : 100;
      const m = box(x2 - x1, 1.6, 64, M.mat); m.position.set((x1 + x2) / 2, 0.8, 0); g.add(m);
    }
    if (p.type === 'wall') { const m = box(8, 170, 160, M.pad); m.position.set(p.x + 4, 85, 0); g.add(m); }
    if (p.type === 'bench' || p.type === 'step') {
      const top = box(p.x2 - p.x1, 7, 38, M.pad); top.position.set((p.x1 + p.x2) / 2, p.h - 3.5, 0); g.add(top);
      const base = box(p.x2 - p.x1 - 6, p.h - 7, 32, M.frame); base.position.set((p.x1 + p.x2) / 2, (p.h - 7) / 2, 0); g.add(base);
    }
    if (p.type === 'chair') {
      const seat = box(p.x2 - p.x1, 4, 38, M.pad); seat.position.set((p.x1 + p.x2) / 2, p.seat, 0); g.add(seat);
      const back = box(4, 44, 38, M.pad); back.position.set(p.x1 - 1, p.seat + 22, 0); g.add(back);
      [[p.x1, 16], [p.x1, -16], [p.x2, 16], [p.x2, -16]].forEach(([x, z]) => { const l = segMesh(1.6, 1.6, M.frame); place(l, new THREE.Vector3(x, 0, z), new THREE.Vector3(x, p.seat, z)); g.add(l); });
    }
  });
}

function buildDyn(ex, M, g) {
  const D = {};
  const hasDb = (ex.props || []).some((p) => p.type === 'db');
  if (hasDb) { D.dbN = dumbbell(M, 14); D.dbF = dumbbell(M, 14); g.add(D.dbN, D.dbF); }
  (ex.dyn || []).forEach((d, i) => {
    const k = 'd' + i;
    if (d.type === 'cable') D[k] = segMesh(0.8, 0.8, M.cable);
    if (d.type === 'lever') { D[k] = [segMesh(2.5, 2.5, M.frame), segMesh(2.5, 2.5, M.frame)]; }
    if (d.type === 'grip') D[k] = segMesh(1.8, 1.8, M.metal);
    if (d.type === 'bar') D[k] = segMesh(1.6, 1.6, M.metal);
    if (d.type === 'goblet' || d.type === 'hipdb') D[k] = dumbbell(M, d.type === 'goblet' ? 16 : 26);
    if (d.type === 'cuff') D[k] = new THREE.Mesh(new THREE.TorusGeometry(4.2, 1.4, 10, 24), M.frame);
    if (d.type === 'seat') D[k] = box(26, 6, 30, M.pad);
    if (d.type === 'crank') D[k] = [segMesh(1.8, 1.8, M.metal), segMesh(1.8, 1.8, M.metal), box(8, 2, 10, M.frame), box(8, 2, 10, M.frame)];
    if (d.type === 'lp-plate') D[k] = box(38, 4, 56, M.frame);
    if (d.type === 'roller') D[k] = [segMesh(2.5, 2.5, M.frame), new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 34, 24), M.pad)];
    const add = (o) => { if (Array.isArray(o)) o.forEach((x) => g.add(x)); else if (o) g.add(o); };
    add(D[k]);
  });
  return D;
}

function poseDyn(ex, D, s) {
  const handC = V([(s.nh[0] + s.fh[0]) / 2, (s.nh[1] + s.fh[1]) / 2]);
  if (D.dbN) {
    D.dbN.position.copy(V(s.nh, Z_SH)); D.dbN.quaternion.copy(AXIS_Z);
    D.dbF.position.copy(V(s.fh, -Z_SH)); D.dbF.quaternion.copy(AXIS_Z);
  }
  (ex.dyn || []).forEach((d, i) => {
    const o = D['d' + i];
    if (d.type === 'cable') {
      const to = d.at === 'na' ? V(s.na, Z_HIP) : handC;
      place(o, V(d.from), to);
    }
    if (d.type === 'lever') { place(o[0], V(d.from, Z_SH + 4), V(s.nh, Z_SH)); place(o[1], V(d.from, -Z_SH - 4), V(s.fh, -Z_SH)); }
    if (d.type === 'grip') place(o, V(s.nh, Z_SH + 4), V(s.fh, -Z_SH - 4));
    if (d.type === 'bar') place(o, V(s.nh, 36), V(s.fh, -36));
    if (d.type === 'goblet') { o.position.copy(handC).add(new THREE.Vector3(-3, 2, 0)); o.quaternion.identity(); }
    if (d.type === 'hipdb') { o.position.copy(V(s.hip)).add(new THREE.Vector3(0, 10, 0)); o.quaternion.copy(AXIS_Z); }
    if (d.type === 'cuff') { o.position.copy(V(s.na, Z_HIP)); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmpD.subVectors(V(s.na), V(s.nk)).normalize()); }
    if (d.type === 'seat') o.position.set(s.hip[0], 17, 0);
    if (d.type === 'crank') {
      place(o[0], V(d.c, 7), V(s.na, Z_HIP)); place(o[1], V(d.c, -7), V(s.fa, -Z_HIP));
      o[2].position.copy(V(s.na, Z_HIP)).add(new THREE.Vector3(2, -2, 0)); o[3].position.copy(V(s.fa, -Z_HIP)).add(new THREE.Vector3(2, -2, 0));
    }
    if (d.type === 'lp-plate') {
      const u = new THREE.Vector3(d.d[0], d.d[1], 0);
      o.position.copy(V(s.na)).addScaledVector(u, 7).addScaledVector(new THREE.Vector3(-u.y, u.x, 0), 7);
      o.quaternion.setFromUnitVectors(UP, u);
    }
    if (d.type === 'roller') {
      const sx = (s.na[0] - s.nk[0]) / 36, sy = (s.na[1] - s.nk[1]) / 36;
      const nx = -sy * d.side, ny = sx * d.side;
      const c = [s.na[0] + nx * 8 - sx * 4, s.na[1] + ny * 8 - sy * 4];
      place(o[0], V(d.pivot, 20), V(c, 20));
      o[1].position.copy(V(c)); o[1].quaternion.copy(AXIS_Z);
    }
  });
}

// ---------- Viewer ----------
export function open(container, key, opts) {
  opts = opts || {};
  const F = window.Figures, ex = F.get(key);
  F._prep(key);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
  container.innerHTML = ''; container.appendChild(canvas);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
  catch (e) { container.innerHTML = '<div style="padding:30px;text-align:center;color:#8a8a93">3D needs WebGL, which this browser has turned off.</div>'; return null; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090d);
  scene.fog = new THREE.Fog(0x07090d, 420, 900);
  const M = mats();

  // Floor with a soft sheen, like a studio set.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(520, 64), new THREE.MeshStandardMaterial({ color: COL.floor, roughness: 0.32, metalness: 0.25 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  scene.add(new THREE.HemisphereLight(0xbfd3ff, 0x0b0d12, 0.55));
  const key1 = new THREE.SpotLight(0xffffff, 2.1, 0, Math.PI / 6, 0.7, 0);
  key1.position.set(60, 360, 160); key1.castShadow = true; key1.shadow.mapSize.set(1024, 1024); key1.shadow.bias = -0.0004;
  scene.add(key1); scene.add(key1.target);
  const rim = new THREE.DirectionalLight(0x8fb4ff, 1.1); rim.position.set(-220, 160, -200); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(200, 60, 120); scene.add(fill);

  const root = new THREE.Group(); scene.add(root);
  const fig = buildFigure(ex, M); root.add(fig.group);
  const eq = new THREE.Group(); root.add(eq);
  buildStatic(ex, M, eq);
  const D = buildDyn(ex, M, eq);

  // Centre the subject.
  const vb = ex._vb; const cx = vb[0] + vb[2] / 2, cy = Math.max(40, (vb[3] - 10) / 2);
  root.position.x = -cx; key1.target.position.set(0, cy, 0);
  const target = new THREE.Vector3(0, cy, 0);
  const span = Math.max(vb[2], vb[3]);
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 3000);
  const VIEWS = { side: [0, 0.1], front: [Math.PI / 2, 0.1], three: [0.42, 0.2], back: [-0.75, 0.22], top: [0.4, 1.1] };
  const start = ex.cam || VIEWS.three;
  let theta = start[0], phi = start[1], dist = span * 1.7, zoom = 1;
  let wantT = theta, wantP = phi;
  VIEWS.three = start;
  function setCam() {
    const d = dist / zoom;
    camera.position.set(target.x + d * Math.cos(phi) * Math.sin(theta) * 1, target.y + d * Math.sin(phi), target.z + d * Math.cos(phi) * Math.cos(theta));
    camera.lookAt(target);
  }

  function resize() {
    const w = container.clientWidth || 300, h = container.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(container);

  // Drag to rotate, pinch or wheel to zoom.
  const pts = new Map(); let lastPinch = 0, userMoved = false;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); userMoved = true; });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) {
      wantT -= (e.clientX - prev[0]) * 0.011; wantP = Math.min(1.35, Math.max(0.02, wantP + (e.clientY - prev[1]) * 0.008));
      theta = wantT; phi = wantP;
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (lastPinch) zoom = Math.min(2.6, Math.max(0.6, zoom * dd / lastPinch));
      lastPinch = dd;
    }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) lastPinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.min(2.6, Math.max(0.6, zoom * (e.deltaY < 0 ? 1.08 : 0.93))); }, { passive: false });

  let playing = true, speed = 1, t0 = performance.now(), phase = 0, last = t0, raf = 0, spin = !!opts.spin;
  const period = (ex.period || 2.6) * 1000;
  function frame(now) {
    const dt = now - last; last = now;
    if (playing) phase = (phase + dt * speed / period) % 1;
    let k = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
    k = Math.min(1, Math.max(0, (k - 0.06) / 0.88));
    const s = F._frame(key, k, phase);
    poseFigure(fig, s); poseDyn(ex, D, s);
    theta += (wantT - theta) * 0.18; phi += (wantP - phi) * 0.18;
    if (spin && !userMoved) { wantT += dt * 0.00025; }
    setCam();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    view(name) { const v = VIEWS[name]; if (v) { wantT = v[0]; wantP = v[1]; zoom = 1; userMoved = true; } },
    play(on) { playing = on === undefined ? !playing : on; return playing; },
    speed(x) { speed = x; },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      Object.values(M).forEach((m) => m.dispose());
      renderer.dispose(); container.innerHTML = '';
    }
  };
}
