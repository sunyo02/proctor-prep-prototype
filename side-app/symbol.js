/* 진행 링 심볼 (3D) — 모션 아티팩트 「진행 링 심볼 모션」의 유리 배지 재질 · 레퍼런스 타이밍을 옮김.
   사용: <div class="symbol" data-kind="check|alert" style="--size:156px"></div>
   화면에 들어올 때 Symbol.mount(el) 이 공용 캔버스를 그 칸으로 옮기고 등장 모션을 다시 재생한다.
   WebGL·three.js 가 없으면 칸 안의 <img> (피그마 PNG) 를 그대로 보여 준다. */
(() => {
  // 모션 아티팩트 「차분하게」 프리셋: 정면 1.2s 멈춤, 반 바퀴 1.2s, 링 0.15s 먼저 출발 · 0.25s 늦게 착지
  const P = { hold: 1200, flip: 1200, lead: 150, trail: 250, pitch: 0.2, bob: 0.03 };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const api = { mount() {}, ready: false };
  window.Symbol3D = api;
  if (!window.THREE) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const canvas = renderer.domElement;
  canvas.className = 'symbol-canvas';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 4.7);  // 링이 칸을 거의 채우도록(피그마 156px 심볼 비율)
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#8f98ae'), side: THREE.BackSide })));
  function softbox(w, h, pos, strength, hex) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(strength), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envScene.add(m);
  }
  softbox(7, 3, [-4, 5, 5], 3.2, '#ffffff');
  softbox(2.5, 7, [6, 0, 3], 3, '#ffffff');
  softbox(9, 2, [0, -6, 3], 1.4, '#e0ecff');
  softbox(5, 5, [0, 3, -7], 2, '#ffffff');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-3, 4, 5); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc2d6f0, 0.35));
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

  const KINDS = {
    // 체크·보라 모두 블루톤(2026-12-15 요청: 심볼은 전부 파랑 계열)
    check: { ring: ['#e3efff', '#f5f9ff', '#cfeaff', '#9fd8ff', '#7fb4ff', '#8fb3f7', '#b0ccff', '#d6e8ff', '#e3efff'], track: '#f2f6ff',
             front: '#4f7dff', front2: '#6cc6ff', back: '#2a4a9e', back2: '#3a80c8', back3: '#3456c2', glyphF: '#ffffff' },
    violet: { ring: ['#e3efff', '#f5f9ff', '#cfeaff', '#9fd8ff', '#7fb4ff', '#8fb3f7', '#b0ccff', '#d6e8ff', '#e3efff'], track: '#f2f6ff',
             front: '#4f7dff', front2: '#6cc6ff', back: '#2a4a9e', back2: '#3a80c8', back3: '#3456c2', glyphF: '#ffffff' },
    // 경고 = 아티팩트 최신 「경고」 유리 배지 색(더 진한 주황 → 분홍 링, 진한 주황 앞면)
    alert: { ring: ['#ffc978', '#ff9f6b', '#ff7a78', '#ff8fc2', '#ffb48f', '#ffc978'], track: '#ffe9dc',
             front: '#ff7a3d', front2: '#ffb547', back: '#b0563a', back2: '#c27a8a', back3: '#d07a4a', glyphF: '#ffffff' },
  };
  const SH = { R: 1, tube: 0.085, disc: 0.678, stroke: 0.074 };

  const iridShift = { value: 0 }, spinU = { value: 0 };
  function iridescent(opts, strength, fx = {}) {
    const { foil = 0, glow = 0, milk = 0, rest = 0.3, cap = 1 } = fx;
    const m = new THREE.MeshPhysicalMaterial(opts);
    m.onBeforeCompile = sh => {
      sh.uniforms.uShift = iridShift; sh.uniforms.uSpin = spinU;
      sh.fragmentShader = 'uniform float uShift;\nuniform float uSpin;\n' + sh.fragmentShader.replace('#include <output_fragment>',
        'float frz = min(pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.6), ' + cap.toFixed(2) + ');\n' +
        'vec3 irid = 0.5 + 0.5 * cos(6.2831 * (frz * 1.3 + uShift + vec3(0.0, 0.33, 0.67)));\n' +
        'outgoingLight += irid * frz * ' + strength.toFixed(2) + ';\n' +
        (milk ? 'outgoingLight = mix(outgoingLight, vec3(1.0), frz * ' + milk.toFixed(2) + ');\n' : '') +
        (glow ? '#ifdef USE_COLOR\noutgoingLight += vColor * ' + glow.toFixed(2) + ';\n#endif\n' : '') +
        (foil ? 'vec3 foil = 0.5 + 0.5 * cos(6.2831 * (dot(vViewPosition.xy, vec2(0.55, 0.35)) + uShift * 2.0 + vec3(0.0, 0.33, 0.67)));\n' +
                'float band = pow(0.5 + 0.5 * sin(dot(vViewPosition.xy, vec2(2.2, 1.4)) + uShift * 14.0), 4.0);\n' +
                'outgoingLight += foil * band * ' + foil.toFixed(2) + ' * (' + rest.toFixed(2) + ' + ' + (1 - rest).toFixed(2) + ' * uSpin);\n' : '') +
        '#include <output_fragment>');
    };
    m.customProgramCacheKey = () => ['irid', strength, foil, glow, milk, rest, cap].join('_');
    return m;
  }
  function makeMats(k) {
    return {
      ring: iridescent({ color: 0xffffff, vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.7 }, 0.45, { glow: 0.42, milk: 0.18, foil: 0.25, rest: 0.15 }),
      disc: iridescent({ color: 0xffffff, vertexColors: true, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.8 }, 0.9, { foil: 0.32, glow: 0.12, rest: 0.45, cap: 0.3 }),
      glyph: iridescent({ color: lin(k.glyphF), roughness: 0.3, clearcoat: 0.8, emissive: lin('#ffffff'), emissiveIntensity: 0.22 }, 0.15),
    };
  }
  function sweptCapsule(centers, radius, radial = 48, capSteps = 14) {
    const N = centers.length;
    const tang = centers.map((c, i) => centers[Math.min(i + 1, N - 1)].clone().sub(centers[Math.max(i - 1, 0)]).normalize());
    const rings = [], t0 = tang[0], tN = tang[N - 1];
    for (let k = capSteps; k >= 1; k--) { const f = k / capSteps * Math.PI / 2; rings.push({ c: centers[0].clone().addScaledVector(t0, -radius * Math.sin(f)), t: t0, r: radius * Math.cos(f), f, dir: t0.clone().negate() }); }
    centers.forEach((c, i) => rings.push({ c, t: tang[i], r: radius, f: 0, dir: tang[i] }));
    for (let k = 1; k <= capSteps; k++) { const f = k / capSteps * Math.PI / 2; rings.push({ c: centers[N - 1].clone().addScaledVector(tN, radius * Math.sin(f)), t: tN, r: radius * Math.cos(f), f, dir: tN }); }
    const M = radial + 1, pos = [], nor = [], idx = [];
    rings.forEach(g => {
      const nx = -g.t.y, ny = g.t.x, nl = Math.hypot(nx, ny) || 1, sf = Math.sin(g.f), cf = Math.cos(g.f);
      for (let i = 0; i <= radial; i++) {
        const p = i / radial * Math.PI * 2, cs = Math.cos(p), sn = Math.sin(p);
        const ox = nx / nl * cs, oy = ny / nl * cs, oz = sn;
        pos.push(g.c.x + ox * g.r, g.c.y + oy * g.r, g.c.z + oz * g.r);
        nor.push(g.dir.x * sf + ox * cf, g.dir.y * sf + oy * cf, g.dir.z * sf + oz * cf);
      }
    });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < radial; i++) {
      const a = j * M + i, b = (j + 1) * M + i, c = (j + 1) * M + i + 1, d = j * M + i + 1; idx.push(a, d, b, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    return geo;
  }
  function gradient(stops) {
    const cs = stops.map(lin);
    return (u, out) => { const x = Math.min(0.9999, Math.max(0, u)) * (cs.length - 1), i = Math.floor(x); out.copy(cs[i]).lerp(cs[i + 1], x - i); };
  }
  function ringGeometry(pal) {
    const g = new THREE.TorusGeometry(SH.R, SH.tube, 56, 240), color = gradient(pal.ring);
    const uv = g.attributes.uv, cols = [], tmp = new THREE.Color();
    for (let i = 0; i < uv.count; i++) { color(uv.getX(i), tmp); cols.push(tmp.r, tmp.g, tmp.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    return g;
  }
  function discGeometry(pal) {
    const r = SH.disc;
    const prof = [[0, .085], [.3, .083], [.55, .076], [.75, .064], [.88, .05], [.95, .036], [.985, .02], [1, 0], [.985, -.02], [.95, -.036], [.88, -.05], [.75, -.064], [.55, -.076], [.3, -.083], [0, -.085]];
    const g = new THREE.LatheGeometry(prof.slice().reverse().map(([x, y]) => new THREE.Vector2(x * r, y * r)), 140);
    g.rotateX(Math.PI / 2);
    const fc = lin(pal.front), fc2 = lin(pal.front2), bc = lin(pal.back), bc2 = lin(pal.back2), bc3 = lin(pal.back3);
    const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const p = g.attributes.position, cols = [], tmp = new THREE.Color(), f = new THREE.Color(), b = new THREE.Color(), zMax = 0.085 * r;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / zMax;
      f.copy(fc).lerp(fc2, sm(0.05, 0.8, x * 0.7 + y * 0.7) * 0.55);
      b.copy(bc).lerp(bc2, sm(-0.1, 0.9, x) * 0.6).lerp(bc3, sm(0.1, 0.9, -x * 0.6 - y * 0.8) * 0.55);
      tmp.copy(b).lerp(f, sm(-0.35, 0.35, z)); cols.push(tmp.r, tmp.g, tmp.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    return { geo: g, faceZ: 0.083 * r };
  }
  function glyphGeometries(kind) {
    const r = SH.disc, v = (x, y) => new THREE.Vector3(x * r, y * r, 0), w = SH.stroke * r / 0.66;
    if (kind === 'alert') {
      // 막대를 위로 올리고 짧게: 점과 확실히 떨어지게(아티팩트 최신 값)
      const bar = []; for (let i = 0; i <= 10; i++) bar.push(v(0, 0.36 - i / 10 * 0.34));
      const dot = new THREE.SphereGeometry(w * 1.12, 40, 28); dot.translate(0, -0.31 * r, 0);
      return [sweptCapsule(bar, w), dot];
    }
    const A = v(-0.34, -0.02), B = v(-0.07, -0.25), C = v(0.41, 0.21);
    const f = 0.05 * r, u1 = B.clone().sub(A).normalize(), u2 = C.clone().sub(B).normalize();
    const P1 = B.clone().addScaledVector(u1, -f), P2 = B.clone().addScaledVector(u2, f), pts = [];
    for (let i = 0; i <= 10; i++) pts.push(A.clone().lerp(P1, i / 10));
    for (let i = 1; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3().addScaledVector(P1, (1 - t) * (1 - t)).addScaledVector(B, 2 * t * (1 - t)).addScaledVector(P2, t * t)); }
    for (let i = 1; i <= 16; i++) pts.push(P2.clone().lerp(C, i / 16));
    return [sweptCapsule(pts, w)];
  }

  const root = new THREE.Group(); scene.add(root);
  const ring = new THREE.Group(); root.add(ring);
  const coin = new THREE.Group(); root.add(coin);
  const ringAxis = new THREE.Vector3(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), 0).normalize();
  let mats = null, builtKind = null;
  function clear(g) { while (g.children.length) { const o = g.children.pop(); if (o.geometry) o.geometry.dispose(); } }
  function build(kind) {
    if (builtKind === kind) return;
    builtKind = kind;
    const pal = KINDS[kind] || KINDS.check;
    clear(ring); clear(coin);
    if (mats) Object.values(mats).forEach(m => m.dispose());
    mats = makeMats(pal);
    ring.add(new THREE.Mesh(ringGeometry(pal), mats.ring));
    const disc = discGeometry(pal);
    coin.add(new THREE.Mesh(disc.geo, mats.disc));
    glyphGeometries(kind).forEach(g => {
      const fm = new THREE.Mesh(g, mats.glyph); fm.scale.z = 0.62; fm.position.z = disc.faceZ; coin.add(fm);
      const bm = new THREE.Mesh(g.clone(), mats.glyph); bm.scale.z = 0.62; bm.rotation.y = Math.PI; bm.position.z = -disc.faceZ; coin.add(bm);
    });
  }

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const X = t => ((ax * t + bx) * t + cx) * t, Y = t => ((ay * t + by) * t + cy) * t, dX = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => { if (x <= 0) return 0; if (x >= 1) return 1; let t = x;
      for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break; t -= e / d; }
      return Y(Math.min(1, Math.max(0, t))); };
  }
  const coinEase = bezier(.65, 0, .35, 1), ringEase = bezier(.55, 0, .3, 1), enterEase = bezier(.2, .9, .3, 1);
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const cycle = () => Math.max(P.flip + P.hold, P.lead + P.flip + P.trail + 60);

  let host = null, clock = 0, flipStart = 0, flipIndex = 0, entering = 1, loop = true;
  const drag = { active: false, x: 0, offset: 0, release: null };
  canvas.addEventListener('pointerdown', e => { drag.active = true; drag.x = e.clientX; drag.release = null; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (drag.active) { drag.offset += (e.clientX - drag.x) * 0.012; drag.x = e.clientX; } });
  const endDrag = () => { if (!drag.active) return; drag.active = false; drag.release = { from: drag.offset, t: 0 }; };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

  function resize() {
    if (!host) return;
    const w = host.clientWidth || 156, h = host.clientHeight || w;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(document.documentElement);

  // 심볼 칸에 붙인다. data-loop="once" 이면 한 번 뒤집고 정면에서 멈춘다(완료 화면용).
  api.mount = el => {
    if (!el) return;
    build(el.dataset.kind || 'check');
    host = el; el.appendChild(canvas); el.classList.add('live');
    loop = el.dataset.loop !== 'once';
    clock = 0; entering = reduced ? 1 : 0; flipIndex = -1; flipStart = reduced ? -1e9 : 0;
    drag.offset = 0; drag.release = null;
    resize();
  };
  api.ready = true;

  const qTilt = new THREE.Quaternion(), xAxis = new THREE.Vector3(1, 0, 0);
  let last = performance.now(), prevCoin = 0, bobClock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(50, now - last)); last = now;
    if (!host || !host.isConnected || host.offsetParent === null) return;
    if (!drag.active) clock += dt;
    bobClock += reduced ? 0 : dt;
    entering = Math.min(1, entering + dt / 650);
    if (!reduced && clock - flipStart >= cycle() && (loop || flipIndex < 0)) { flipStart += cycle(); flipIndex += 1; }
    const t = clock - flipStart;
    const pc = coinEase(clamp01((t - P.lead) / P.flip));
    const pr = ringEase(clamp01(t / (P.lead + P.flip + P.trail)));
    if (drag.release) {
      drag.release.t += dt / 450;
      drag.offset = drag.release.from * (1 - enterEase(Math.min(1, drag.release.t)));
      if (drag.release.t >= 1) { drag.release = null; drag.offset = 0; }
    }
    const coinAngle = (flipIndex + pc) * Math.PI + drag.offset;
    const ringAngle = (flipIndex + pr) * Math.PI + drag.offset * 0.85;
    coin.rotation.y = coinAngle;
    qTilt.setFromAxisAngle(xAxis, Math.sin(Math.PI * pr) * P.pitch * (pr > 0 && pr < 1 ? 1 : 0));
    ring.quaternion.setFromAxisAngle(ringAxis, ringAngle).premultiply(qTilt);
    const s = reduced ? 1 : 0.72 + 0.28 * enterEase(entering);
    root.scale.setScalar(s);
    canvas.style.opacity = String(reduced ? 1 : Math.min(1, entering * 2.2));
    const speed = Math.abs(coinAngle - prevCoin) / Math.max(1, dt) * 1000; prevCoin = coinAngle;
    spinU.value += (Math.min(1, speed / 6) - spinU.value) * Math.min(1, dt / 100);
    iridShift.value = coinAngle * 0.07 + bobClock / 1000 * 0.025;
    root.position.y = Math.sin(bobClock / 1000 * 1.7) * P.bob;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
})();
