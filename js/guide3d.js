/* 3D guide character (Three.js). Sculpted lathe/extrude geometry, CatmullRom tapered toon-shaded hair locks,
   canvas-texture anime face, nested bone hierarchy, idle animation, 3-point lighting, diorama pedestal. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const DEFAULT_COLORS = { coat: '#2F5D8E', hair: '#5B2D82', skin: '#F6D7C3', eyes: '#2A9D8F', scarf: '#E9A93A', trim: '#3B2A22' };

/* ---------- geometry helpers ---------- */
const V2 = (x, y) => new THREE.Vector2(x, y);
function smoothProfile(pts, n = 48) { return new THREE.SplineCurve(pts.map(p => V2(p[0], p[1]))).getPoints(n); }
function lathe(pts, seg = 48, smooth = true, phiStart = 0, phiLen = Math.PI * 2) {
  return new THREE.LatheGeometry(smooth ? smoothProfile(pts) : pts.map(p => V2(p[0], p[1])), seg, phiStart, phiLen);
}
/* tapered tube: radius shrinks along the curve so strands end in sharp points */
function taperTube(points, r0, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const tSeg = opts.seg || 40, rSeg = opts.rSeg || 10;
  const geo = new THREE.TubeGeometry(curve, tSeg, r0, rSeg, false);
  const pos = geo.attributes.position, flat = opts.flat || 1;
  const frames = curve.computeFrenetFrames(tSeg, false);
  for (let i = 0; i <= tSeg; i++) {
    const t = i / tSeg, c = curve.getPointAt(t);
    const taper = opts.taper ? opts.taper(t) : Math.pow(1 - t, 0.85) * (0.55 + 0.45 * Math.sin(Math.min(1, t * 4 + 0.35) * Math.PI / 2));
    for (let j = 0; j <= rSeg; j++) {
      const k = i * (rSeg + 1) + j, v = new THREE.Vector3().fromBufferAttribute(pos, k).sub(c);
      if (opts.center) {
        // hair: widen the lock around the head and thin it radially so it lies on the scalp
        const rad = c.clone().add(opts.center).normalize(), tan = frames.tangents[i];
        const side = new THREE.Vector3().crossVectors(tan, rad).normalize(), up = new THREE.Vector3().crossVectors(side, tan).normalize();
        const a = v.dot(side), b = v.dot(up);
        v.copy(side).multiplyScalar(a * flat).addScaledVector(up, b * (opts.thin || 0.55));
      } else {
        // flatten into a ribbon along the binormal
        const b = frames.binormals[i], along = v.dot(b);
        v.addScaledVector(b, along * (flat - 1));
      }
      v.multiplyScalar(i === tSeg ? 0 : Math.max(taper, 0.002)); v.add(c); pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  if (opts.colors) {
    const col = new Float32Array(pos.count * 3), cc = new THREE.Color();
    for (let i = 0; i <= tSeg; i++) { cc.copy(opts.colors[0]).lerp(opts.colors[1], Math.pow(i / tSeg, 0.8)); for (let j = 0; j <= rSeg; j++) col.set([cc.r, cc.g, cc.b], (i * (rSeg + 1) + j) * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  geo.computeVertexNormals();
  return geo;
}
/* vertex-colour gradient along one axis (for the hair cap) */
function paintGradient(geo, c0, c1, axis, from, to) {
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cc = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const t = Math.min(1, Math.max(0, (pos.getComponent(i, axis === 'y' ? 1 : 0) - from) / (to - from))); cc.copy(c0).lerp(c1, t); col.set([cc.r, cc.g, cc.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
let TOON_RAMP = null;
function toonRamp() {
  if (TOON_RAMP) return TOON_RAMP;
  TOON_RAMP = new THREE.DataTexture(new Uint8Array([70, 135, 195, 240]), 4, 1, THREE.RedFormat);
  TOON_RAMP.minFilter = TOON_RAMP.magFilter = THREE.NearestFilter; TOON_RAMP.generateMipmaps = false; TOON_RAMP.needsUpdate = true; return TOON_RAMP;
}
/* capsule with tapered radius (thick top, thin bottom), hanging down from origin */
function taperCapsule(r, len, endScale = 0.75, sx = 1, sz = 1) {
  const g = new THREE.CapsuleGeometry(r, len, 8, 20);
  const p = g.attributes.position, half = len / 2 + r;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = (half - y) / (2 * half), s = 1 + (endScale - 1) * t;
    p.setXYZ(i, p.getX(i) * s, y, p.getZ(i) * s);
  }
  g.translate(0, -half + r * 0.4, 0); g.scale(sx, 1, sz); g.computeVertexNormals();
  return g;
}
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function bevelExtrude(shape, depth, bevel = 0.01, segs = 4) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 24 });
  g.translate(0, 0, -depth / 2); return g;
}

/* ---------- face texture ---------- */
const HEAD_PROFILE = [[0.0, -0.19], [0.05, -0.185], [0.095, -0.155], [0.135, -0.1], [0.166, -0.03], [0.183, 0.045], [0.178, 0.115], [0.158, 0.178], [0.118, 0.224], [0.062, 0.25], [0.0, 0.256]];
function drawFace(colors, closed) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = colors.skin; x.fillRect(0, 0, W, H);
  // subtle top-left skin shading baked in
  const pts = smoothProfile(HEAD_PROFILE), n = pts.length;
  const vAt = y => { let best = 0; for (let i = 0; i < n; i++) if (Math.abs(pts[i].y - y) < Math.abs(pts[best].y - y)) best = i; return best / (n - 1); };
  const py = y => (1 - vAt(y)) * H, cx = W / 2, ex = 118;
  const eyeY = py(0.0), browY = py(0.072), mouthY = py(-0.105), blushY = py(-0.048);
  // blush
  [-1, 1].forEach(s => { const g = x.createRadialGradient(cx + s * 165, blushY, 4, cx + s * 165, blushY, 70);
    g.addColorStop(0, 'rgba(255,120,140,.55)'); g.addColorStop(1, 'rgba(255,120,140,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(cx + s * 165, blushY, 80, 42, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(230,90,110,.45)'; x.lineWidth = 4; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(cx + s * 140 + k * 18 - 10, blushY + 10); x.lineTo(cx + s * 140 + k * 18, blushY - 10); x.stroke(); } });
  // eyebrows
  x.strokeStyle = shade(colors.hair, -0.25); x.lineCap = 'round'; x.lineWidth = 14;
  [-1, 1].forEach(s => { x.beginPath(); x.moveTo(cx + s * (ex - 52), browY + 6); x.quadraticCurveTo(cx + s * ex, browY - 18, cx + s * (ex + 58), browY + 4); x.stroke(); });
  // eyes
  [-1, 1].forEach(s => {
    const ecx = cx + s * ex;
    if (closed) {
      x.strokeStyle = '#2B1A22'; x.lineWidth = 12; x.beginPath(); x.moveTo(ecx - 56, eyeY + 4); x.quadraticCurveTo(ecx, eyeY + 34, ecx + 56, eyeY + 4); x.stroke(); return;
    }
    x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(ecx, eyeY + 8, 54, 66, 0, 0, Math.PI * 2); x.fill();
    const ig = x.createLinearGradient(0, eyeY - 60, 0, eyeY + 70);
    ig.addColorStop(0, shade(colors.eyes, -0.6)); ig.addColorStop(0.45, colors.eyes); ig.addColorStop(1, shade(colors.eyes, 0.45));
    x.fillStyle = ig; x.beginPath(); x.ellipse(ecx + s * 4, eyeY + 12, 42, 58, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = shade(colors.eyes, -0.75); x.beginPath(); x.ellipse(ecx + s * 4, eyeY + 14, 20, 30, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = shade(colors.eyes, -0.7); x.lineWidth = 5; x.beginPath(); x.ellipse(ecx + s * 4, eyeY + 12, 42, 58, 0, 0, Math.PI * 2); x.stroke();
    // highlights
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ecx - 14, eyeY - 14, 15, 19, -0.4, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(ecx + 18, eyeY + 38, 8, 0, Math.PI * 2); x.fill();
    // upper lash line
    x.strokeStyle = '#24151C'; x.lineWidth = 15; x.beginPath(); x.moveTo(ecx - 62, eyeY - 18); x.quadraticCurveTo(ecx, eyeY - 82, ecx + 64, eyeY - 30); x.stroke();
    x.lineWidth = 8; x.beginPath(); x.moveTo(ecx + s * 60, eyeY - 26); x.lineTo(ecx + s * 80, eyeY - 38); x.stroke();
    x.strokeStyle = 'rgba(40,20,30,.5)'; x.lineWidth = 4; x.beginPath(); x.moveTo(ecx - 36, eyeY + 76); x.quadraticCurveTo(ecx, eyeY + 84, ecx + 36, eyeY + 74); x.stroke();
  });
  // nose + mouth
  x.strokeStyle = shade(colors.skin, -0.25); x.lineWidth = 5; x.beginPath(); x.moveTo(cx + 4, py(-0.04)); x.lineTo(cx - 4, py(-0.055)); x.stroke();
  x.strokeStyle = '#9C3B4A'; x.lineWidth = 7; x.beginPath(); x.moveTo(cx - 24, mouthY); x.quadraticCurveTo(cx, mouthY + 18, cx + 24, mouthY); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function shade(hex, amt) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt * (amt > 0 ? 1 - hsl.l : hsl.l)))); return '#' + c.getHexString(); }
function glowSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,240,200,.7)'); g.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- character ---------- */
function buildCharacter(colors) {
  const M = {
    skin: new THREE.MeshStandardMaterial({ color: colors.skin, roughness: 0.6 }),
    coat: new THREE.MeshStandardMaterial({ color: colors.coat, roughness: 0.92, side: THREE.DoubleSide }),
    coatDark: new THREE.MeshStandardMaterial({ color: shade(colors.coat, -0.35), roughness: 0.95, side: THREE.DoubleSide }),
    trim: new THREE.MeshStandardMaterial({ color: colors.trim, roughness: 0.5 }),
    hairToon: new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide }),
    scarf: new THREE.MeshStandardMaterial({ color: colors.scarf, roughness: 0.85, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: '#3A241A', roughness: 0.55 }),
    pants: new THREE.MeshStandardMaterial({ color: '#2B2D42', roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: '#F2C46D', roughness: 0.28, metalness: 1 }),
  };
  const faceOpen = drawFace(colors, false), faceClosed = drawFace(colors, true);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceOpen, roughness: 0.6 });
  const mesh = (g, m, parent, pos) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; if (pos) o.position.set(...pos); parent.add(o); return o; };
  const grp = (parent, pos, name) => { const g = new THREE.Group(); g.name = name || ''; if (pos) g.position.set(...pos); parent.add(g); return g; };

  const root = new THREE.Group(); root.name = 'root';
  const hips = grp(root, [0, 0.98, 0], 'hips');
  const spine = grp(hips, [0, 0.14, 0], 'spine');
  const chest = grp(spine, [0, 0.2, 0], 'chest');
  const neck = grp(chest, [0, 0.355, 0], 'neck');
  const head = grp(neck, [0, 0.2, 0], 'head');
  const sway = [];

  // --- coat skirt (lathe, flared) on hips
  const skirt = mesh(lathe([[0.165, 0.16], [0.178, 0.06], [0.2, -0.08], [0.245, -0.28], [0.29, -0.48], [0.305, -0.56]], 64), M.coat, hips);
  skirt.scale.set(1, 1, 0.82);
  mesh(lathe([[0.296, -0.53], [0.31, -0.555], [0.312, -0.585], [0.3, -0.6]], 64), M.trim, hips).scale.set(1, 1, 0.82);
  // --- belt + buckle
  const belt = mesh(lathe([[0.174, 0.085], [0.182, 0.1], [0.183, 0.13], [0.176, 0.145]], 64), M.leather, hips); belt.scale.set(1, 1, 0.84);
  const buckle = mesh(bevelExtrude(roundedRectShape(0.07, 0.055, 0.012), 0.012, 0.006), M.metal, hips, [0, 0.115, 0.158]);
  const bHole = new THREE.Shape(); bHole.copy(roundedRectShape(0.07, 0.055, 0.012)); bHole.holes.push(roundedRectShape(0.04, 0.03, 0.006));
  buckle.geometry.dispose(); buckle.geometry = bevelExtrude(bHole, 0.01, 0.006);

  // --- torso (lathe) in chest, flattened front-to-back
  const torso = mesh(lathe([[0.168, -0.21], [0.185, -0.08], [0.205, 0.06], [0.2, 0.18], [0.16, 0.27], [0.09, 0.32], [0.055, 0.335]], 64), M.coat, chest);
  torso.scale.set(1, 1, 0.74);
  // coat lapel trim strip + buttons
  const lapel = new THREE.Shape(); lapel.moveTo(-0.012, -0.2); lapel.lineTo(0.012, -0.2); lapel.lineTo(0.05, 0.24); lapel.lineTo(0.02, 0.26); lapel.lineTo(-0.02, 0.26); lapel.lineTo(-0.05, 0.24); lapel.closePath();
  mesh(bevelExtrude(lapel, 0.006, 0.004), M.trim, chest, [0, 0, 0.148]).rotation.x = -0.12;
  for (let i = 0; i < 3; i++) { const b = new THREE.Shape(); b.absarc(0, 0, 0.012, 0, Math.PI * 2); mesh(bevelExtrude(b, 0.006, 0.004), M.metal, chest, [0, -0.13 + i * 0.1, 0.158 - i * 0.004]); }
  // high collar (overlaps neck joint)
  mesh(lathe([[0.075, 0.29], [0.09, 0.33], [0.11, 0.38], [0.125, 0.41], [0.118, 0.42]], 48), M.coatDark, chest).scale.set(1, 1, 0.9);

  // --- neck
  mesh(taperCapsule(0.045, 0.16, 0.9), M.skin, neck, [0, 0.14, 0]);
  // --- head: sculpted lathe with face texture (front at u = 0.5)
  const headMesh = mesh(new THREE.LatheGeometry(smoothProfile(HEAD_PROFILE, 64), 96, Math.PI, Math.PI * 2), faceMat, head);
  headMesh.scale.set(0.96, 1, 0.94);

  // --- hair: scalp cap + CatmullRom locks with thick roots, sharp tips, root-to-tip toon gradient
  const rootC = new THREE.Color(shade(colors.hair, -0.5)), tipC = new THREE.Color(shade(colors.hair, 0.12));
  const capGeo = lathe([[0.0, 0.292], [0.07, 0.285], [0.135, 0.254], [0.181, 0.2], [0.199, 0.14], [0.2, 0.115]], 64, true);
  paintGradient(capGeo, rootC, rootC.clone().lerp(tipC, 0.2), 'y', 0.29, 0.11);
  mesh(capGeo, M.hairToon, head).scale.set(1.02, 1, 0.98);
  const napeGeo = lathe([[0.2, 0.1], [0.206, 0.0], [0.192, -0.1], [0.156, -0.17], [0.132, -0.2]], 48, true, Math.PI / 2, Math.PI);
  paintGradient(napeGeo, rootC, rootC.clone().lerp(tipC, 0.35), 'y', 0.1, -0.2);
  mesh(napeGeo, M.hairToon, head).scale.set(1.02, 1, 1.05);
  // polar helper around the head: a = 0 faces forward (+z)
  const P = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const lock = (pts, r, amp, flat = 1.7) => {
    const piv = grp(head, pts[0]); const local = pts.map(p => [p[0] - pts[0][0], p[1] - pts[0][1], p[2] - pts[0][2]]);
    const geo = taperTube(local, r, { flat, seg: 44, rSeg: 12, center: new THREE.Vector3(...pts[0]), thin: 0.6, taper: t => Math.pow(1 - t, 1.25) * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.6))), colors: [rootC, tipC] });
    mesh(geo, M.hairToon, piv); sway.push({ g: piv, amp, ph: Math.random() * 6.28, len: pts.length }); return piv;
  };
  // asymmetric bangs: swept toward the character's left, uneven lengths, gentle S-curve
  const bangs = [[-1.15, 0.06, 0.04], [-0.9, 0.08, 0.046], [-0.66, 0.05, 0.05], [-0.42, 0.085, 0.052], [-0.18, 0.035, 0.054], [0.06, 0.075, 0.054], [0.3, 0.045, 0.052], [0.54, 0.0, 0.05], [0.78, -0.04, 0.046], [1.02, 0.02, 0.04]];
  bangs.forEach(([a0, tipY, r], i) => {
    const sw = 0.3 + i * 0.012, w = (i % 2 ? 1 : -1) * 0.045;
    lock([P(a0 - 0.28, 0.1, 0.282), P(a0 - 0.06 + w, 0.19, 0.245), P(a0 + sw * 0.4 - w, 0.212, 0.18), P(a0 + sw * 0.78 + w, 0.21, (0.18 + tipY) / 2 + 0.01), P(a0 + sw, 0.203, tipY - 0.03)], r * 1.1, 0.025, 2.1);
  });
  // temple fillers where the cap ends above the ears
  [-1, 1].forEach(s => [0.75, 0.95].forEach((a, j) => lock([P(s * a, 0.15, 0.25), P(s * (a + 0.2), 0.205, 0.17), P(s * (a + 0.28), 0.212, 0.08), P(s * (a + 0.24), 0.208, 0.0 - j * 0.03)], 0.045, 0.03, 1.9)));
  // side locks framing the face, S-curve flow, left side longer than right
  [[-1, -0.36, -0.28], [1, -0.26, -0.2]].forEach(([s, tipA, tipB]) => {
    lock([P(s * 1.18, 0.17, 0.215), P(s * 1.32, 0.212, 0.08), P(s * 1.2, 0.218, -0.05), P(s * 1.38, 0.212, -0.17), P(s * 1.26, 0.22, tipA)], 0.046, 0.05, 1.8);
    lock([P(s * 1.5, 0.16, 0.22), P(s * 1.62, 0.214, 0.06), P(s * 1.72, 0.222, -0.08), P(s * 1.6, 0.22, -0.2), P(s * 1.7, 0.21, tipB)], 0.044, 0.06, 1.7);
  });
  // sweeping back locks: alternating S-curves fanning down the back
  for (let i = 0; i < 13; i++) {
    const a = Math.PI + (i - 6) * 0.2, k = i % 2 ? 1 : -1, len = 0.58 + ((i * 7) % 4) * 0.04;
    lock([P(a, 0.12, 0.25), P(a + k * 0.06, 0.214, 0.12), P(a - k * 0.1, 0.228, -0.08), P(a + k * 0.12, 0.215, -0.3), P(a - k * 0.06, 0.2, -0.3 - len * 0.45), P(a + k * 0.1, 0.17, -0.2 - len)], 0.056, 0.07, 1.5);
  }
  // crown layer: short locks that break up the cap silhouette
  for (let i = 0; i < 7; i++) {
    const a = 0.9 + i * 0.75;
    lock([P(a, 0.03, 0.29), P(a + 0.2, 0.12, 0.285), P(a + 0.35, 0.19, 0.23), P(a + 0.45, 0.215, 0.15)], 0.03, 0.02, 1.4);
  }
  // ahoge (cowlick)
  lock([[0, 0.28, 0.02], [0.02, 0.36, 0.0], [0.06, 0.4, -0.03], [0.09, 0.37, -0.05]], 0.016, 0.12, 1.2);

  // --- scarf: loop around collar + two flowing tails
  const loop = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; loop.push(new THREE.Vector3(Math.sin(a) * 0.125, Math.cos(a * 2) * 0.008 - Math.cos(a) * 0.02, Math.cos(a) * 0.115)); }
  const scarfGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 64, 0.045, 14, true); scarfGeo.scale(1, 1.25, 1); scarfGeo.translate(0, 0.365, 0);
  mesh(scarfGeo, M.scarf, chest);
  mesh(lathe([[0, 0.04], [0.035, 0.03], [0.045, 0], [0.035, -0.03], [0, -0.04]], 24), M.scarf, chest, [0.07, 0.35, 0.115]).scale.set(1, 1, 0.7); // knot
  [[0, 0.06, 0.13], [1, 0.1, 0.11]].forEach(([k, x0, z0]) => {
    const piv = grp(chest, [x0, 0.34, z0]);
    mesh(taperTube([[0, 0, 0], [0.02 + k * 0.03, -0.1, 0.035], [0.03 + k * 0.05, -0.24, 0.045], [0.02 + k * 0.07, -0.36 + k * 0.06, 0.04]], 0.05, { flat: 0.32, taper: t => 1 - Math.pow(t, 2.2) * 0.85 }), M.scarf, piv);
    // fringe tips end in points
    for (let f = -1; f <= 1; f++) mesh(taperTube([[0.02 + k * 0.07 + f * 0.018, -0.35 + k * 0.06, 0.04], [0.02 + k * 0.07 + f * 0.022, -0.4 + k * 0.06, 0.042]], 0.01, { seg: 8 }), M.scarf, piv);
    sway.push({ g: piv, amp: 0.08, ph: k * 1.7, len: 4 });
  });

  // --- arms
  const arms = [];
  [-1, 1].forEach(s => {
    const sh = grp(chest, [s * 0.2, 0.22, 0], 'shoulder');
    sh.rotation.z = s * 0.16; sh.rotation.x = 0.05;
    mesh(lathe([[0.0, 0.07], [0.06, 0.065], [0.088, 0.03], [0.09, -0.02], [0.08, -0.05]], 32), M.coatDark, sh);
    mesh(taperCapsule(0.062, 0.2, 0.78), M.coat, sh);
    const elbow = grp(sh, [0, -0.31, 0], 'elbow'); elbow.rotation.x = -0.25;
    mesh(lathe([[0.058, 0.03], [0.064, 0.0], [0.06, -0.03]], 32), M.coatDark, elbow); // elbow patch hides joint
    mesh(taperCapsule(0.05, 0.18, 0.8), M.coat, elbow);
    mesh(lathe([[0.042, -0.18], [0.058, -0.21], [0.07, -0.25], [0.066, -0.26]], 32), M.trim, elbow); // cuff
    const hand = grp(elbow, [0, -0.27, 0], 'hand');
    const hm = mesh(taperCapsule(0.038, 0.05, 0.8, 0.7, 1.05), M.skin, hand); hm.rotation.x = 0.1;
    const th = mesh(taperCapsule(0.016, 0.03, 0.7), M.skin, hand, [s * -0.0, -0.01, 0.03]); th.rotation.set(0.5, 0, s * 0.6);
    arms.push({ sh, elbow, s });
  });

  // --- legs + beveled extruded boots
  const bootShape = new THREE.Shape();
  bootShape.moveTo(-0.055, 0.32); bootShape.lineTo(0.05, 0.32); bootShape.quadraticCurveTo(0.055, 0.17, 0.05, 0.1);
  bootShape.quadraticCurveTo(0.08, 0.075, 0.14, 0.06); bootShape.quadraticCurveTo(0.175, 0.045, 0.17, 0.0);
  bootShape.lineTo(-0.075, 0.0); bootShape.quadraticCurveTo(-0.08, 0.06, -0.06, 0.1); bootShape.quadraticCurveTo(-0.06, 0.2, -0.055, 0.32);
  const bootGeo = bevelExtrude(bootShape, 0.07, 0.016, 5); bootGeo.rotateY(-Math.PI / 2);
  const legs = [];
  [-1, 1].forEach(s => {
    const hip = grp(hips, [s * 0.09, -0.03, 0], 'hip');
    mesh(taperCapsule(0.075, 0.3, 0.78), M.pants, hip);
    const knee = grp(hip, [0, -0.44, 0], 'knee');
    mesh(taperCapsule(0.058, 0.28, 0.82), M.pants, knee);
    const boot = mesh(bootGeo, M.leather, knee, [0, -0.52, 0.0]);
    mesh(lathe([[0.066, -0.2], [0.078, -0.22], [0.082, -0.25], [0.07, -0.26]], 32), M.trim, knee); // boot cuff
    legs.push({ hip, knee, s });
  });
  legs[0].hip.rotation.z = 0.03; legs[1].hip.rotation.z = -0.03; legs[0].hip.rotation.y = 0.12; legs[1].hip.rotation.y = -0.12;

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, hips, spine, chest, neck, head, arms, legs, sway, M, faceMat, faceOpen, faceClosed };
}

/* ---------- pedestal diorama ---------- */
function buildPedestal(kind) {
  const g = new THREE.Group();
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const stoneMat = new THREE.MeshStandardMaterial({ color: kind === 'tech' ? '#2B2D42' : '#5A544E', roughness: kind === 'tech' ? 0.35 : 0.9, metalness: kind === 'tech' ? 0.6 : 0 });
  const base = new THREE.Mesh(lathe([[0, -0.32], [0.62, -0.32], [0.66, -0.29], [0.66, -0.2], [0.72, -0.17], [0.74, -0.1], [0.72, -0.03], [0.7, 0], [0, 0]], 72, false), stoneMat);
  base.receiveShadow = base.castShadow = true; g.add(base);
  if (kind === 'tech') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.705, 0.012, 12, 96), new THREE.MeshStandardMaterial({ color: '#7FD6C8', emissive: '#2ADBC8', emissiveIntensity: 2.2 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = -0.1; g.add(ring);
    const hex = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; i ? hex.lineTo(Math.cos(a) * 0.075, Math.sin(a) * 0.075) : hex.moveTo(Math.cos(a) * 0.075, Math.sin(a) * 0.075); }
    const hg = bevelExtrude(hex, 0.02, 0.008, 2); hg.rotateX(-Math.PI / 2);
    const hm = new THREE.MeshStandardMaterial({ color: '#4A5164', roughness: 0.3, metalness: 0.8 });
    for (let q = -5; q <= 5; q++) for (let r = -5; r <= 5; r++) {
      const x = 0.15 * (q + r / 2), z = 0.13 * r; if (x * x + z * z > 0.6 * 0.6) continue;
      const m = new THREE.Mesh(hg, (q + r) % 4 === 0 ? new THREE.MeshStandardMaterial({ color: '#3E8FD6', emissive: '#1E6FB6', emissiveIntensity: 0.8, roughness: 0.3 }) : hm);
      m.position.set(x, 0.012, z); m.receiveShadow = m.castShadow = true; g.add(m);
    }
    return g;
  }
  // cobblestones: irregular beveled extrusions
  const cols = kind === 'moss' ? ['#7C7A70', '#6B6A62', '#8A877C'] : ['#7E746A', '#6A6159', '#8C8174', '#5E564F'];
  for (let r = 0.05; r < 0.66; r += 0.13) {
    const n = Math.max(1, Math.round(r * 2 * Math.PI / 0.14));
    for (let i = 0; i < n; i++) {
      const a = (i + rnd() * 0.3) / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const s = new THREE.Shape(), k = 7, rr = 0.05 + rnd() * 0.015;
      for (let j = 0; j < k; j++) { const b = j / k * Math.PI * 2, q = rr * (0.8 + rnd() * 0.3); j ? s.lineTo(Math.cos(b) * q * 1.2, Math.sin(b) * q) : s.moveTo(Math.cos(b) * q * 1.2, Math.sin(b) * q); }
      const geo = bevelExtrude(s, 0.012 + rnd() * 0.01, 0.014, 3); geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cols[Math.floor(rnd() * cols.length)], roughness: 0.85 }));
      m.position.set(x, 0.012, z); m.rotation.y = rnd() * 6; m.receiveShadow = m.castShadow = true; g.add(m);
    }
  }
  if (kind === 'moss') {
    const mm = new THREE.MeshStandardMaterial({ color: '#4C8A3A', roughness: 1 });
    for (let i = 0; i < 40; i++) {
      const a = rnd() * 6.28, r = 0.45 + rnd() * 0.27, tuft = new THREE.Mesh(lathe([[0, 0.05 + rnd() * 0.03], [0.03, 0.035], [0.05, 0.01], [0.05, 0]], 12), mm);
      tuft.position.set(Math.cos(a) * r, -0.005, Math.sin(a) * r); tuft.scale.setScalar(0.7 + rnd() * 0.8); tuft.castShadow = true; g.add(tuft);
    }
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28, d = new THREE.Mesh(lathe([[0, 0.02], [0.05, 0.01], [0.06, -0.06], [0, -0.07]], 10), mm); d.position.set(Math.cos(a) * 0.72, -0.04 - rnd() * 0.04, Math.sin(a) * 0.72); g.add(d); }
  }
  return g;
}

/* ---------- public API ---------- */
export function createGuide(container, opts = {}) {
  const colors = Object.assign({}, DEFAULT_COLORS, opts.colors || {});
  const portrait = !!opts.portrait;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(portrait ? 26 : 32, 1, 0.05, 50);
  // 3-point rig: warm key (top-left), cool fill, crisp rim
  const key = new THREE.DirectionalLight('#FFE2B8', 2.6); key.position.set(-2.2, 3.6, 2.6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -1.2; key.shadow.camera.right = 1.2; key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -0.6;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5; scene.add(key);
  const fill = new THREE.DirectionalLight('#9CC2FF', 0.9); fill.position.set(2.6, 1.6, 2.2); scene.add(fill);
  const rim = new THREE.DirectionalLight('#E8F4FF', 3.4); rim.position.set(0.6, 2.6, -3.2); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#BFD8FF', '#3A2E28', 0.45));

  let ch = buildCharacter(colors);
  const world = new THREE.Group(); scene.add(world);
  world.add(ch.root); ch.root.position.y = 0.035;
  let ped = buildPedestal(opts.pedestal || 'cobble'); world.add(ped);

  // floating particles
  const N = 140, pPos = new Float32Array(N * 3), pSpeed = [];
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, r = 0.2 + Math.random() * 0.9; pPos.set([Math.cos(a) * r, Math.random() * 2.4, Math.sin(a) * r], i * 3); pSpeed.push(0.04 + Math.random() * 0.08); }
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ size: 0.045, map: glowSprite(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#FFE6A8' });
  const points = new THREE.Points(pGeo, pMat); world.add(points);

  const target = portrait ? new THREE.Vector3(0, 1.86, 0) : new THREE.Vector3(0, 1.0, 0);
  camera.position.copy(portrait ? new THREE.Vector3(0.2, 1.93, 1.35) : new THREE.Vector3(1.2, 1.6, 4.8));
  let controls = null;
  if (!portrait && opts.controls !== false) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.07; controls.target.copy(target);
    controls.minDistance = 1.2; controls.maxDistance = 8; controls.maxPolarAngle = Math.PI * 0.58; controls.enablePan = false;
    controls.update();
  } else camera.lookAt(target);

  function resize() { const w = container.clientWidth || 300, h = container.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  const clock = new THREE.Clock(); let raf = 0, nextBlink = 2, blinkUntil = 0, talking = false;
  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    // idle breathing + sway
    const br = Math.sin(t * 1.7);
    ch.chest.scale.set(1 + br * 0.012, 1 + br * 0.016, 1 + br * 0.018);
    ch.spine.rotation.z = Math.sin(t * 0.6) * 0.022; ch.spine.rotation.x = Math.sin(t * 1.7 + 0.6) * 0.012;
    ch.hips.rotation.y = Math.sin(t * 0.45) * 0.05; ch.hips.position.y = 0.98 + br * 0.004;
    ch.head.rotation.y = Math.sin(t * 0.38) * 0.16; ch.head.rotation.x = Math.sin(t * 0.8 + 1) * 0.035 + (talking ? Math.sin(t * 9) * 0.02 : 0);
    ch.head.rotation.z = Math.sin(t * 0.55) * 0.035;
    ch.arms.forEach(a => { a.sh.rotation.z = a.s * (0.16 + br * 0.02); a.sh.rotation.x = 0.05 + Math.sin(t * 0.9 + a.s) * 0.03; a.elbow.rotation.x = -0.25 - Math.sin(t * 1.1 + a.s) * 0.04; });
    ch.sway.forEach(s => { s.g.rotation.x = Math.sin(t * 1.3 + s.ph) * s.amp * 0.6 + Math.sin(t * 2.7 + s.ph) * s.amp * 0.15; s.g.rotation.z = Math.sin(t * 1.05 + s.ph * 1.3) * s.amp * 0.5; });
    // blink
    if (t > nextBlink) { ch.faceMat.map = ch.faceClosed; blinkUntil = t + 0.12; nextBlink = t + 2.5 + Math.random() * 3; }
    if (blinkUntil && t > blinkUntil) { ch.faceMat.map = ch.faceOpen; blinkUntil = 0; }
    // particles drift upward
    const p = pGeo.attributes.position;
    for (let i = 0; i < N; i++) { let y = p.getY(i) + pSpeed[i] * dt; if (y > 2.5) y = 0.05; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * 0.0008); }
    p.needsUpdate = true; pMat.opacity = 0.75 + Math.sin(t * 2) * 0.15;
    if (controls) controls.update();
    renderer.render(scene, camera);
  }
  tick();

  function disposeObj(o) { o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); }
  return {
    setColors(c) { Object.assign(colors, c); world.remove(ch.root); disposeObj(ch.root); ch = buildCharacter(colors); ch.root.position.y = 0.035; world.add(ch.root); },
    setPedestal(kind) { world.remove(ped); disposeObj(ped); ped = buildPedestal(kind); world.add(ped); },
    setTalking(v) { talking = v; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); if (controls) controls.dispose(); disposeObj(scene); renderer.dispose(); renderer.domElement.remove(); }
  };
}
window.Guide3D = { createGuide, DEFAULT_COLORS };
window.dispatchEvent(new Event('guide3d-ready'));
