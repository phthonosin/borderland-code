/* Unified Borderland Protocol 3D Arena Background.
   Directly inspired by the crimson portal visual:
   - Void obsidian space with a blazing domain-warped crimson vortex core
   - Concentric HUD target rings, tick marks, dual mini sub-reticles & circuit traces
   - Piercing diagonal crimson laser beams with white-hot cores & bloom flares
   - Four thick extruded beveled metallic suits (black chrome spade + club,
     crimson chrome heart + diamond) veined with glowing molten fracture cracks
   - Tumbling dark metallic debris shards & drifting crimson embers
   - Entire portal assembly tilted 30 degrees horizontally (rotateX = -30deg)
   Adapts framing & visual intensity cleanly per page via body[data-page]. */

export function initPortalScene(THREE, renderer, canvas) {
  const page = document.body.dataset.page || "login";
  const isLogin = page === "login" || page === "admin_login";
  const isDashboard = page === "dashboard";
  const isScoreboard = page === "scoreboard";
  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.innerWidth < 760;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9.6);

  const world = new THREE.Group();
  scene.add(world);

  // Horizontal 30-degree tilt requested by user.
  // Negative X rotation pitches the top of the portal into depth and the bottom forward.
  const BASE_TILT_X = THREE.MathUtils.degToRad(-30);

  const portalGroup = new THREE.Group();
  portalGroup.rotation.x = BASE_TILT_X;
  world.add(portalGroup);

  const suitsLayer = new THREE.Group();
  world.add(suitsLayer);

  const timeU = { value: 0 };
  const intensityU = { value: isLogin ? 1.0 : isDashboard ? 0.8 : isScoreboard ? 0.85 : 0.72 };

  /* ---------- deterministic PRNG ---------- */
  let rndState = 20261228;
  const rnd = () => {
    rndState = (rndState * 1664525 + 1013904223) >>> 0;
    return rndState / 4294967296;
  };

  /* ---------- soft radial flare texture ---------- */
  function makeRadialTexture(innerHex = "rgba(255,255,255,1)", midHex = "rgba(255,80,45,0.34)") {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, innerHex);
    g.addColorStop(0.16, "rgba(255, 224, 210, 0.86)");
    g.addColorStop(0.38, midHex);
    g.addColorStop(0.7, "rgba(200, 14, 14, 0.08)");
    g.addColorStop(1.0, "rgba(40, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const radialTex = makeRadialTexture();

  /* ---------- 1. Blazing Crimson Swirl Vortex Shader ---------- */
  const vortexMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeU,
      uIntensity: intensityU,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.06 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);

        // Domain-warped vortex swirl spiraling into dark void core
        float twist = 5.4 / (r + 0.24) - uTime * 0.42;
        vec2 sp = vec2(cos(ang + twist * 0.36), sin(ang + twist * 0.36)) * (r * 3.8);
        float n1 = fbm(sp + vec2(uTime * 0.08, -uTime * 0.06));
        float n2 = fbm(sp * 1.9 - vec2(n1 * 1.6, uTime * 0.14));
        float swirl = smoothstep(0.2, 0.92, n1 * 0.55 + n2 * 0.62);

        // Void black hole center that stays dark and menacing
        float voidMask = smoothstep(0.11, 0.44, r);
        float plasmaBand = smoothstep(0.68, 0.34, r) * voidMask;
        float tendrils = swirl * plasmaBand;

        // Sharp incandescent plasma rim ring (around r = 0.52)
        float rimDist = abs(r - 0.52 + (n1 - 0.5) * 0.03);
        float rimCore = exp(-rimDist * rimDist * 1150.0);
        float rimHot = exp(-rimDist * rimDist * 180.0);
        float rimHalo = exp(-rimDist * rimDist * 26.0);

        // Secondary outer echo ring
        float rim2 = exp(-pow((r - 0.64) * 34.0, 2.0)) * (0.45 + 0.55 * n2);

        // Radial fiery energy burst streaks radiating outward from rim
        float rayNoise = fbm(vec2(ang * 9.0, r * 2.2 - uTime * 0.2));
        float rays = pow(max(0.0, sin(ang * 16.0 + n1 * 1.8 - uTime * 0.15) * 0.5 + 0.5), 10.0);
        rays += pow(max(0.0, cos(ang * 7.0 - uTime * 0.09) * 0.5 + 0.5), 16.0) * 0.85;
        rays *= smoothstep(1.0, 0.48, r) * smoothstep(0.32, 0.54, r) * (0.55 + 0.7 * rayNoise);

        // Dramatic downward/diagonal flare streaks like the poster
        float streakAng1 = abs(sin(ang + 1.15));
        float streakAng2 = abs(sin(ang + 1.98));
        float streakAng3 = abs(sin(ang - 0.55));
        float flares =
          (exp(-streakAng1 * 32.0) + exp(-streakAng2 * 28.0) + exp(-streakAng3 * 36.0) * 0.7) *
          smoothstep(0.38, 0.56, r) * smoothstep(1.0, 0.52, r);

        vec3 blood = vec3(0.45, 0.015, 0.02);
        vec3 crimson = vec3(0.95, 0.07, 0.045);
        vec3 ember = vec3(1.0, 0.34, 0.14);
        vec3 whiteHot = vec3(1.0, 0.88, 0.82);

        vec3 col = blood * plasmaBand * 0.75;
        col += crimson * tendrils * 1.45;
        col += ember * pow(tendrils, 2.2) * 1.25;
        col += crimson * rimHalo * 0.72;
        col += ember * rimHot * 0.95;
        col += whiteHot * rimCore * 1.35;
        col += crimson * rim2 * 0.5;
        col += mix(crimson, ember, 0.45) * rays * 0.6;
        col += mix(crimson, whiteHot, 0.32) * flares * 0.55;

        // Soft outer radial atmospheric glow
        float outerGlow = exp(-r * r * 3.8) * 0.22 * voidMask;
        col += crimson * outerGlow;

        float edgeFade = smoothstep(1.0, 0.84, r);
        float alpha = (tendrils * 0.9 + rimHalo * 0.65 + rimHot * 0.9 + rimCore + rim2 * 0.45 + rays * 0.42 + flares * 0.45 + outerGlow) * edgeFade;
        alpha = clamp(alpha * uIntensity, 0.0, 1.0);

        gl_FragColor = vec4(col * uIntensity, alpha);
      }
    `,
  });

  const vortex = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 7.8), vortexMat);
  vortex.position.set(0, 0, -0.35);
  portalGroup.add(vortex);

  /* ---------- 2. Dark Void Core Occluder so behind-stars don't leak ---------- */
  const coreMaskMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: timeU },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        float r = length(vUv * 2.0 - 1.0);
        float a = smoothstep(0.68, 0.14, r);
        gl_FragColor = vec4(0.015, 0.002, 0.003, a * 0.92);
      }
    `,
  });
  const coreMask = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), coreMaskMat);
  coreMask.position.set(0, 0, -0.4);
  portalGroup.add(coreMask);

  /* ---------- 3. Concentric Cyber HUD Reticles, Ticks & Circuit Traces ---------- */
  const hudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeU,
      uIntensity: intensityU,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      float ring(float r, float rad, float w) {
        return smoothstep(w, 0.0, abs(r - rad));
      }

      float arcSeg(float ang, float speed, float freq, float duty) {
        float s = sin(ang * freq + uTime * speed) * 0.5 + 0.5;
        return smoothstep(duty, duty + 0.04, s);
      }

      float ticks(float r, float rad, float len, float count, float speed) {
        float ang = atan(vUv.y - 0.5, vUv.x - 0.5) + uTime * speed;
        float t = abs(sin(ang * count * 0.5));
        float line = smoothstep(0.955, 0.992, t);
        float band = smoothstep(len, len * 0.72, abs(r - rad));
        return line * band;
      }

      float miniReticle(vec2 p, vec2 center, float scale, float speed) {
        vec2 q = (p - center) / scale;
        float r = length(q);
        if (r > 1.2) return 0.0;
        float a = atan(q.y, q.x);
        float d = 0.0;
        d += ring(r, 0.96, 0.024) * 0.65;
        d += ring(r, 0.78, 0.022) * arcSeg(a, speed, 3.0, 0.45) * 0.85;
        d += ring(r, 0.56, 0.018) * arcSeg(a, -speed * 1.4, 4.0, 0.5) * 0.75;
        d += ring(r, 0.34, 0.018) * 0.55;
        float crossH = smoothstep(0.018, 0.0, abs(q.y)) * smoothstep(0.95, 0.35, abs(q.x)) * step(0.18, abs(q.x));
        float crossV = smoothstep(0.018, 0.0, abs(q.x)) * smoothstep(0.95, 0.35, abs(q.y)) * step(0.18, abs(q.y));
        float tk = smoothstep(0.94, 0.99, abs(sin((a + uTime * speed * 0.6) * 16.0))) * smoothstep(0.08, 0.02, abs(r - 0.86));
        return d + (crossH + crossV) * 0.38 + tk * 0.6;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);

        float hud = 0.0;

        // Primary precision target rings around the vortex
        hud += ring(r, 0.425, 0.0045) * 0.85;
        hud += ring(r, 0.455, 0.0028) * arcSeg(a, 0.14, 5.0, 0.35) * 0.9;
        hud += ring(r, 0.505, 0.003) * 0.55;
        hud += ring(r, 0.555, 0.0045) * arcSeg(a, -0.1, 3.0, 0.42) * 0.95;
        hud += ring(r, 0.61, 0.0022) * 0.5;
        hud += ring(r, 0.665, 0.0036) * arcSeg(a, 0.08, 6.0, 0.48) * 0.78;
        hud += ring(r, 0.73, 0.0022) * arcSeg(a, -0.05, 2.0, 0.58) * 0.48;
        hud += ring(r, 0.84, 0.0018) * 0.28;

        // Fine compass ticks
        hud += ticks(r, 0.48, 0.022, 64.0, 0.04) * 0.62;
        hud += ticks(r, 0.585, 0.016, 96.0, -0.03) * 0.42;
        hud += ticks(r, 0.695, 0.026, 48.0, 0.02) * 0.48;

        // Cardinal crosshair hairlines outside the void
        float ax = smoothstep(0.003, 0.0, abs(p.y)) * step(0.41, abs(p.x)) * smoothstep(0.95, 0.48, abs(p.x));
        float ay = smoothstep(0.003, 0.0, abs(p.x)) * step(0.41, abs(p.y)) * smoothstep(0.95, 0.48, abs(p.y));
        hud += (ax + ay) * 0.42;

        // Dual diagonal mini sub-reticles (signature poster detail)
        hud += miniReticle(p, vec2(-0.46, 0.36), 0.17, 0.22) * 0.62;
        hud += miniReticle(p, vec2(0.46, 0.36), 0.17, -0.19) * 0.62;
        hud += miniReticle(p, vec2(-0.56, -0.28), 0.11, -0.28) * 0.36;
        hud += miniReticle(p, vec2(0.56, -0.28), 0.11, 0.25) * 0.36;

        // Radial circuit trace lines fanning out into space
        vec2 ap = abs(p);
        float diagLine = smoothstep(0.0035, 0.0, abs(ap.x - ap.y * 1.12)) * step(0.38, r) * smoothstep(0.98, 0.56, r);
        float traceA = smoothstep(0.018, 0.0, abs(abs(fract(ap.x * 11.0 + ap.y * 5.0) - 0.5) - 0.46));
        float traceMask = smoothstep(0.48, 0.64, r) * smoothstep(0.96, 0.72, r) * smoothstep(0.28, 0.68, abs(p.x));
        hud += diagLine * 0.48 + traceA * traceMask * 0.16;

        // Glowing outer perspective grid segments (very subtle tactical floor feel)
        float gX = smoothstep(0.96, 0.995, abs(sin(p.x * 26.0)));
        float gY = smoothstep(0.96, 0.995, abs(sin(p.y * 26.0)));
        float gMask = smoothstep(0.52, 0.78, r) * smoothstep(1.0, 0.84, r);
        hud += max(gX, gY) * gMask * 0.12;

        vec3 col = mix(vec3(0.95, 0.1, 0.07), vec3(1.0, 0.58, 0.42), clamp(hud * 0.65, 0.0, 1.0));
        float alpha = clamp(hud * 0.58 * uIntensity, 0.0, 0.95);
        alpha *= smoothstep(1.0, 0.86, r);

        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * (0.95 * uIntensity), alpha);
      }
    `,
  });

  const hudPlane = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), hudMat);
  hudPlane.position.set(0, 0, -0.2);
  portalGroup.add(hudPlane);

  /* ---------- 4. Physical 3D Glowing Torus Portal Rings ---------- */
  const ringMatA = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.0, 0.42, 0.24),
    transparent: true,
    opacity: 0.62 * intensityU.value,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.022, 10, 128), ringMatA);
  ringA.position.set(0, 0, -0.14);
  portalGroup.add(ringA);

  const ringMatB = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.0, 0.14, 0.08),
    transparent: true,
    opacity: 0.34 * intensityU.value,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.012, 8, 128), ringMatB);
  ringB.position.set(0, 0, -0.26);
  portalGroup.add(ringB);

  const ringMatC = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.0, 0.22, 0.12),
    transparent: true,
    opacity: 0.22 * intensityU.value,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.008, 6, 128), ringMatC);
  ringC.position.set(0, 0, -0.38);
  portalGroup.add(ringC);

  /* ---------- 5. Piercing Diagonal Crimson Laser Beams ---------- */
  function makeLaserMat(widthScale = 1.0, opacityScale = 1.0) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: timeU,
        uIntensity: intensityU,
        uOpacity: { value: opacityScale },
        uWidth: { value: widthScale },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIntensity;
        uniform float uOpacity;
        uniform float uWidth;
        void main() {
          float y = abs(vUv.y - 0.5) * 2.0 / uWidth;
          float core = exp(-y * y * 68.0);
          float inner = exp(-y * y * 14.0);
          float bloom = exp(-y * y * 3.2);
          float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float shimmer = 0.88 + 0.12 * sin(vUv.x * 18.0 - uTime * 3.2);
          vec3 col = vec3(1.0, 0.08, 0.05) * bloom * 0.72;
          col += vec3(1.0, 0.28, 0.14) * inner * 0.85;
          col += vec3(1.0, 0.94, 0.9) * core * 1.45;
          float a = (core + inner * 0.7 + bloom * 0.35) * endFade * shimmer * uOpacity * uIntensity;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col * uIntensity, a);
        }
      `,
    });
  }

  const laserGroup = new THREE.Group();
  world.add(laserGroup);

  const LASER_SPECS = [
    // Bold signature diagonal crossing beams (like the poster X)
    { len: 22, h: 0.42, x: 0, y: 0.05, z: -0.3, rotZ: THREE.MathUtils.degToRad(34), w: 1.0, op: 0.92 },
    { len: 22, h: 0.42, x: 0, y: 0.05, z: -0.3, rotZ: THREE.MathUtils.degToRad(-32), w: 1.0, op: 0.88 },
    // Piercing upper-left to bottom-right steep ray
    { len: 20, h: 0.34, x: -0.5, y: 0.4, z: -0.22, rotZ: THREE.MathUtils.degToRad(-56), w: 0.85, op: 0.78 },
    // Piercing upper-right to bottom-left steep ray
    { len: 20, h: 0.34, x: 0.5, y: 0.4, z: -0.22, rotZ: THREE.MathUtils.degToRad(58), w: 0.85, op: 0.74 },
    // Fine horizontal 30-deg aligned razor streak
    { len: 24, h: 0.24, x: 0, y: -0.22, z: -0.18, rotZ: THREE.MathUtils.degToRad(-30), w: 0.7, op: 0.58 },
    // Secondary hot lower rays fanning from portal rim
    { len: 14, h: 0.22, x: -1.1, y: -0.6, z: -0.25, rotZ: THREE.MathUtils.degToRad(24), w: 0.65, op: 0.48 },
    { len: 14, h: 0.22, x: 1.1, y: -0.6, z: -0.25, rotZ: THREE.MathUtils.degToRad(-22), w: 0.65, op: 0.46 },
  ];

  const lasers = LASER_SPECS.map((spec, idx) => {
    const mat = makeLaserMat(spec.w, spec.op);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.len, spec.h), mat);
    mesh.position.set(spec.x, spec.y, spec.z);
    mesh.rotation.z = spec.rotZ;
    mesh.renderOrder = 3;
    laserGroup.add(mesh);
    return { mesh, mat, baseOp: spec.op, phase: idx * 1.4 };
  });

  // White-hot flare nodes kissing the portal rim
  const flareNodes = [
    { x: -1.45, y: 1.05, z: -0.1, s: 1.8 },
    { x: 1.52, y: 0.96, z: -0.1, s: 1.6 },
    { x: 0.0, y: -0.95, z: -0.05, s: 2.0 },
  ].map((n, i) => {
    const mat = new THREE.SpriteMaterial({
      map: radialTex,
      color: new THREE.Color(1.0, 0.45, 0.28),
      transparent: true,
      opacity: 0.55 * intensityU.value,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(n.x, n.y, n.z);
    sp.scale.setScalar(n.s);
    sp.renderOrder = 4;
    portalGroup.add(sp);
    return { sp, mat, baseS: n.s, phase: i * 2.1 };
  });

  /* ---------- 6. Extruded Cracked Metallic 3D Suit Emblems ---------- */
  const S = 8.0;
  const P = (x, y) => [(x - 12) / S, -(y - 12) / S];
  function addBez(shape, pts) {
    const c1 = P(pts[0], pts[1]);
    const c2 = P(pts[2], pts[3]);
    const e = P(pts[4], pts[5]);
    shape.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
  }
  function moveToSvg(shape, x, y) {
    const p = P(x, y);
    shape.moveTo(p[0], p[1]);
  }
  function lineToSvg(shape, x, y) {
    const p = P(x, y);
    shape.lineTo(p[0], p[1]);
  }

  function buildSpadeShapes() {
    const body = new THREE.Shape();
    moveToSvg(body, 12, 2.1);
    addBez(body, [9.8, 5.9, 3.3, 9.7, 3.3, 14.2]);
    addBez(body, [3.3, 17.1, 5.4, 19.2, 8.1, 19.2]);
    addBez(body, [9.6, 19.2, 10.9, 18.6, 12, 17.4]);
    addBez(body, [13.1, 18.6, 14.4, 19.2, 15.9, 19.2]);
    addBez(body, [18.6, 19.2, 20.7, 17.1, 20.7, 14.2]);
    addBez(body, [20.7, 9.7, 14.2, 5.9, 12, 2.1]);

    const stem = new THREE.Shape();
    moveToSvg(stem, 12, 15.6);
    addBez(stem, [11.4, 18.1, 10, 20.2, 7.3, 21.8]);
    lineToSvg(stem, 16.7, 21.8);
    addBez(stem, [14.0, 20.2, 12.6, 18.1, 12, 15.6]);
    return [body, stem];
  }
  function buildHeartShapes() {
    const s = new THREE.Shape();
    moveToSvg(s, 12, 21.1);
    addBez(s, [10.7, 20, 2.4, 14.4, 2.4, 8.3]);
    addBez(s, [2.4, 5.2, 4.7, 2.9, 7.6, 2.9]);
    addBez(s, [9.5, 2.9, 11.1, 3.8, 12, 5.4]);
    addBez(s, [12.9, 3.8, 14.5, 2.9, 16.4, 2.9]);
    addBez(s, [19.3, 2.9, 21.6, 5.2, 21.6, 8.3]);
    addBez(s, [21.6, 14.4, 13.3, 20, 12, 21.1]);
    return [s];
  }
  function buildDiamondShapes() {
    const s = new THREE.Shape();
    moveToSvg(s, 12, 1.7);
    lineToSvg(s, 20.4, 12);
    lineToSvg(s, 12, 22.3);
    lineToSvg(s, 3.6, 12);
    s.closePath();
    return [s];
  }
  function circleShape(cx, cy, r) {
    const s = new THREE.Shape();
    s.absellipse((cx - 12) / S, -(cy - 12) / S, r / S, r / S, 0, Math.PI * 2, false, 0);
    return s;
  }
  function buildClubShapes() {
    const top = circleShape(12, 7.1, 4.3);
    const left = circleShape(6.2, 13.7, 4.05);
    const right = circleShape(17.8, 13.7, 4.05);
    const stem = new THREE.Shape();
    moveToSvg(stem, 12, 12.8);
    addBez(stem, [11.4, 16.7, 9.4, 19.7, 6, 21.6]);
    lineToSvg(stem, 18, 21.6);
    addBez(stem, [14.6, 19.7, 12.6, 16.7, 12, 12.8]);
    return [top, left, right, stem];
  }

  const extrudeOpts = {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 16,
    steps: 1,
  };
  function makeGeoms(shapes) {
    return shapes.map((sh) => {
      const g = new THREE.ExtrudeGeometry(sh, extrudeOpts);
      g.translate(0, 0, -0.22);
      g.computeVertexNormals();
      return g;
    });
  }

  // Metallic bevel + glowing magma fracture cracks shader
  function makeSuitMaterial(palette, crackSeed) {
    const uniforms = {
      uTime: timeU,
      uHover: { value: 0 },
      uSeed: { value: crackSeed },
      uTint: { value: new THREE.Color(palette.tint[0], palette.tint[1], palette.tint[2]) },
      uDark: { value: new THREE.Color(palette.dark[0], palette.dark[1], palette.dark[2]) },
      uMid: { value: new THREE.Color(palette.mid[0], palette.mid[1], palette.mid[2]) },
      uRim: { value: new THREE.Color(palette.rim[0], palette.rim[1], palette.rim[2]) },
      uChrome: { value: new THREE.Color(palette.chrome[0], palette.chrome[1], palette.chrome[2]) },
    };
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        varying vec3 vP;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          vP = position;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vN;
        varying vec3 vV;
        varying vec3 vP;
        uniform float uTime;
        uniform float uHover;
        uniform float uSeed;
        uniform vec3 uTint;
        uniform vec3 uDark;
        uniform vec3 uMid;
        uniform vec3 uRim;
        uniform vec3 uChrome;

        vec2 hash2(vec2 p) {
          return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
        }

        // Voronoi edge distance for realistic molten metallic fracture cracks
        float voronoiCrack(vec2 x) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          vec2 mg, mr;
          float md = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = hash2(n + g);
              vec2 r = g + o - f;
              float d = dot(r, r);
              if (d < md) { md = d; mr = r; mg = g; }
            }
          }
          md = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = mg + vec2(float(i), float(j));
              vec2 o = hash2(n + g);
              vec2 r = g + o - f;
              if (dot(mr - r, mr - r) > 0.00001) {
                md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
              }
            }
          }
          return md;
        }

        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(vV);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fres = pow(1.0 - ndv, 2.25);

          // Brushed gunmetal / anodized crimson texture
          float brush = sin(vP.x * 46.0 + vP.y * 12.0) * 0.035;
          float band = smoothstep(0.38, 0.96, sin(vP.y * 5.2 + N.x * 3.2 + 0.6) * 0.5 + 0.5 + brush);
          float sweep = smoothstep(0.5, 1.0, sin(vP.x * 2.8 + vP.y * 2.2 + N.y * 1.8) * 0.5 + 0.5);

          vec3 col = mix(uDark, uMid, 0.28 + 0.54 * band + 0.18 * sweep);

          // Glowing fracture cracks across the metal face
          float crackDist = voronoiCrack(vP.xy * 2.35 + vec2(uSeed, -uSeed * 0.7));
          float pulse = 0.72 + 0.28 * sin(uTime * 1.8 + uSeed * 4.0 + vP.y * 2.5);
          float crackLine = smoothstep(0.052, 0.008, crackDist);
          float crackGlow = smoothstep(0.16, 0.015, crackDist) * 0.35;
          float crackBoost = pulse * (1.0 + uHover * 1.15);

          // Intense crimson beveled rim lighting
          col += uRim * (0.05 + 1.65 * fres);
          col += uMid * fres * 0.3;

          // Molten crack emission
          col += vec3(1.0, 0.14, 0.08) * crackGlow * crackBoost;
          col += mix(vec3(1.0, 0.28, 0.12), vec3(1.0, 0.92, 0.85), crackLine * 0.65) * crackLine * 1.35 * crackBoost;

          // Crisp key-light specular + chrome gleam
          vec3 L = normalize(V + vec3(0.42, 0.65, 0.62));
          float spec = pow(max(dot(N, L), 0.0), 42.0);
          col += uChrome * spec * (0.72 + 0.35 * band);

          // Opposite red bounce rim light from the vortex behind the suit
          vec3 L2 = normalize(vec3(-vP.x, -vP.y, -0.35));
          float rimBounce = pow(max(dot(N, L2), 0.0), 3.0);
          col += vec3(1.0, 0.18, 0.08) * rimBounce * 0.35;

          float gleam = smoothstep(0.8, 0.99, sin(vP.y * 3.1 - vP.x * 1.8 + uTime * 0.22 + uSeed) * 0.5 + 0.5);
          col += uChrome * gleam * 0.2;

          // Hover ignition
          col += uTint * uHover * (0.55 + 1.45 * fres);
          col += uChrome * uHover * fres * 0.18;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  const RED_PALETTE = {
    dark: [0.09, 0.006, 0.008],
    mid: [0.62, 0.032, 0.024],
    rim: [1.0, 0.22, 0.1],
    chrome: [1.0, 0.86, 0.78],
    tint: [1.0, 0.14, 0.12],
  };
  const BLACK_PALETTE = {
    dark: [0.015, 0.017, 0.022],
    mid: [0.13, 0.14, 0.17],
    rim: [1.0, 0.18, 0.09],
    chrome: [0.92, 0.95, 1.0],
    tint: [1.0, 0.24, 0.12],
  };

  // Poster layout: Black Spade top-left, Red Heart top-right,
  // Red Diamond bottom-left, Black Club bottom-right.
  const SUIT_DEFS = [
    { key: "spade", palette: BLACK_PALETTE, yaw: -0.26, roll: -0.18, pitch: 0.1, seed: 1.3, shapes: buildSpadeShapes() },
    { key: "heart", palette: RED_PALETTE, yaw: 0.24, roll: 0.15, pitch: 0.08, seed: 4.7, shapes: buildHeartShapes() },
    { key: "diamond", palette: RED_PALETTE, yaw: 0.28, roll: -0.2, pitch: -0.12, seed: 7.9, shapes: buildDiamondShapes() },
    { key: "club", palette: BLACK_PALETTE, yaw: -0.24, roll: 0.16, pitch: -0.1, seed: 11.2, shapes: buildClubShapes() },
  ];

  const suits = SUIT_DEFS.map((def, idx) => {
    const root = new THREE.Group();
    const spin = new THREE.Group();
    root.add(spin);
    const mat = makeSuitMaterial(def.palette, def.seed);
    const meshes = makeGeoms(def.shapes).map((g) => {
      const mesh = new THREE.Mesh(g, mat);
      mesh.userData.suitIndex = idx;
      spin.add(mesh);
      return mesh;
    });
    const glowMat = new THREE.SpriteMaterial({
      map: radialTex,
      color: new THREE.Color(def.palette.tint[0], def.palette.tint[1], def.palette.tint[2]),
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 0, -0.35);
    glow.renderOrder = 6;
    spin.add(glow);
    suitsLayer.add(root);
    return { ...def, idx, root, spin, mat, meshes, glow, glowMat, hover: 0, target: 0 };
  });

  /* ---------- 7. Shattered Floating Metallic Debris Shards ---------- */
  const SHARD_COUNT = isMobile ? 16 : 32;
  const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
  const shardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.28, 0.04, 0.04),
    wireframe: false,
    transparent: true,
    opacity: 0.78,
  });
  const shardEdgeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.0, 0.25, 0.14),
    wireframe: true,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const shards = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(shardGeo, shardMat);
    const edge = new THREE.Mesh(shardGeo, shardEdgeMat);
    edge.scale.setScalar(1.04);
    g.add(core);
    g.add(edge);
    const ang = rnd() * Math.PI * 2;
    const rad = 1.6 + rnd() * 3.1;
    const sx = 0.4 + rnd() * 1.4;
    const sy = 0.35 + rnd() * 1.1;
    const sz = 0.3 + rnd() * 0.7;
    g.scale.set(sx, sy, sz);
    portalGroup.add(g);
    shards.push({
      g,
      ang,
      rad,
      z: (rnd() - 0.35) * 1.6,
      speed: (rnd() * 0.08 + 0.03) * (rnd() > 0.5 ? 1 : -1),
      spinX: (rnd() - 0.5) * 0.9,
      spinY: (rnd() - 0.5) * 1.1,
      seed: rnd() * 20,
    });
  }

  /* ---------- 8. Orbiting Crimson/Ember Sparks ---------- */
  const PCOUNT = isMobile ? 600 : 1250;
  const pAngle = new Float32Array(PCOUNT);
  const pRad = new Float32Array(PCOUNT);
  const pSeed = new Float32Array(PCOUNT);
  const pSize = new Float32Array(PCOUNT);
  const pHeat = new Float32Array(PCOUNT);
  for (let i = 0; i < PCOUNT; i++) {
    pAngle[i] = rnd() * Math.PI * 2;
    pRad[i] = rnd();
    pSeed[i] = rnd();
    pSize[i] = 0.75 + Math.pow(rnd(), 2.3) * 2.2;
    pHeat[i] = rnd();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PCOUNT * 3), 3));
  pGeo.setAttribute("aAngle", new THREE.BufferAttribute(pAngle, 1));
  pGeo.setAttribute("aRad", new THREE.BufferAttribute(pRad, 1));
  pGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeed, 1));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute("aHeat", new THREE.BufferAttribute(pHeat, 1));

  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeU,
      uDpr: { value: renderer.getPixelRatio() },
      uIntensity: intensityU,
    },
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aRad;
      attribute float aSeed;
      attribute float aSize;
      attribute float aHeat;
      uniform float uTime;
      uniform float uDpr;
      varying float vHeat;
      varying float vFade;
      void main() {
        float ang = aAngle + uTime * (0.045 + 0.085 * (1.0 - aRad)) * (aSeed > 0.2 ? 1.0 : -0.6);
        float rad = mix(1.45, 5.2, aRad) + sin(uTime * 0.4 + aSeed * 19.0) * 0.1;
        float z = (aSeed - 0.5) * 1.45 + sin(ang * 2.0 + uTime * 0.3) * 0.2;
        vec3 pos = vec3(cos(ang) * rad, sin(ang) * rad, z);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.5 + 0.5 * sin(uTime * 1.5 + aSeed * 41.0);
        gl_PointSize = aSize * (25.0 / max(-mv.z, 0.8)) * uDpr;
        vHeat = aHeat;
        vFade = 0.28 + 0.48 * tw;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vHeat;
      varying float vFade;
      uniform float uIntensity;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = pow(smoothstep(0.5, 0.04, d), 1.8);
        vec3 red = vec3(1.0, 0.08, 0.04);
        vec3 hot = vec3(1.0, 0.84, 0.68);
        vec3 col = mix(red, hot, smoothstep(0.55, 0.96, vHeat) * 0.82);
        float alpha = a * vFade * 0.52 * uIntensity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const embers = new THREE.Points(pGeo, pMat);
  embers.frustumCulled = false;
  portalGroup.add(embers);

  /* ---------- 9. Responsive Framing per Page ---------- */
  const layout = { leftX: -3.4, rightX: 3.4, topY: 1.45, botY: -1.4, scale: 0.5, show: true };

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    pMat.uniforms.uDpr.value = renderer.getPixelRatio();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const halfW = halfH * camera.aspect;
    const s = Math.max(0.72, Math.min(1.22, Math.min(halfW / 5.4, halfH / 3.0)));
    world.scale.setScalar(s);

    // Position the tilted portal slightly higher on login for dramatic poster framing
    if (isLogin) {
      portalGroup.position.set(0, 0.16, -0.4);
      portalGroup.scale.setScalar(1.06);
      layout.show = w >= 640;
      const spreadX = Math.min(halfW / s * 0.72, 4.15);
      const spreadY = Math.min(halfH / s * 0.56, 1.85);
      layout.leftX = -spreadX;
      layout.rightX = spreadX;
      layout.topY = spreadY + 0.1;
      layout.botY = -spreadY + 0.08;
      layout.scale = Math.max(0.38, Math.min(0.62, Math.min(halfW / s / 7.2, 0.62)));
    } else if (isDashboard || isScoreboard) {
      portalGroup.position.set(0, 0.05, -0.65);
      portalGroup.scale.setScalar(1.1);
      const pad = Math.min(28, Math.max(16, w * 0.024));
      const wrapW = Math.min(w, 1220);
      const contentLeft = Math.max(0, (w - wrapW) / 2) + pad;
      const pxPerUnit = (w / 2 / halfW) * s;
      const SUIT_W = 2.65;
      layout.show = w >= 1220 && contentLeft > 42;
      let suitScale = 0.44;
      if (layout.show) {
        const maxFit = (contentLeft + 18) / (SUIT_W * pxPerUnit);
        suitScale = Math.min(0.48, Math.max(0.24, maxFit));
      }
      layout.scale = suitScale;
      const sx = Math.max(66, contentLeft * 0.52);
      const topPx = Math.max(150, h * 0.27);
      const botPx = Math.min(h - 90, h * 0.72);
      const toWorldX = (px) => ((px / w) * 2 - 1) * (halfW / s);
      const toWorldY = (px) => (1 - (px / h) * 2) * (halfH / s);
      layout.leftX = toWorldX(sx);
      layout.rightX = toWorldX(w - sx);
      layout.topY = toWorldY(topPx);
      layout.botY = toWorldY(botPx);
    } else {
      portalGroup.position.set(0, 0.1, -0.7);
      portalGroup.scale.setScalar(1.02);
      layout.show = w >= 1180;
      const spreadX = Math.min(halfW / s * 0.78, 4.4);
      const spreadY = Math.min(halfH / s * 0.55, 1.8);
      layout.leftX = -spreadX;
      layout.rightX = spreadX;
      layout.topY = spreadY;
      layout.botY = -spreadY;
      layout.scale = 0.44;
    }
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- 10. Smooth Pointer Parallax + Suit Raycast Hover ---------- */
  const pointer = new THREE.Vector2(0, 0);
  const smoothPtr = new THREE.Vector2(0, 0);
  let pointerActive = false;

  window.addEventListener(
    "pointermove",
    (ev) => {
      pointer.x = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointer.y = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      pointerActive = true;
    },
    { passive: true }
  );
  window.addEventListener("pointerleave", () => {
    pointerActive = false;
  });
  window.addEventListener("blur", () => {
    pointerActive = false;
  });

  const raycaster = new THREE.Raycaster();
  const candidates = [];
  for (const s of suits) for (const m of s.meshes) candidates.push(m);

  function updateHoverTargets() {
    for (const s of suits) s.target = 0;
    if (!pointerActive || !layout.show) return;
    world.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(candidates, false);
    if (hits.length) {
      const idx = hits[0].object.userData.suitIndex;
      if (suits[idx]) suits[idx].target = 1;
    }
  }

  /* ---------- 11. Animation Loop ---------- */
  function update(time) {
    timeU.value = time;

    // Gentle pointer parallax around the exact -30 deg horizontal base tilt
    const tx = pointerActive ? pointer.x : 0;
    const ty = pointerActive ? pointer.y : 0;
    smoothPtr.x += (tx - smoothPtr.x) * 0.045;
    smoothPtr.y += (ty - smoothPtr.y) * 0.045;

    portalGroup.rotation.x = BASE_TILT_X + smoothPtr.y * 0.065;
    portalGroup.rotation.y = smoothPtr.x * 0.085;
    portalGroup.rotation.z = Math.sin(time * 0.14) * 0.02;

    // Subtle slow scroll depth shift
    const sy = Math.min(window.scrollY || 0, 1400);
    world.position.y = sy * 0.00025;

    // Rotate swirling vortex & HUD layers independently
    vortex.rotation.z = time * 0.05;
    hudPlane.rotation.z = -time * 0.025;

    // Pulse rings
    ringA.scale.setScalar(1 + 0.015 * Math.sin(time * 1.1));
    ringB.scale.setScalar(1 + 0.022 * Math.sin(time * 0.75 + 1.0));
    ringC.scale.setScalar(1 + 0.028 * Math.sin(time * 0.55 + 2.0));
    ringA.rotation.z = time * 0.06;
    ringB.rotation.z = -time * 0.04;
    ringMatA.opacity = (0.56 + 0.12 * Math.sin(time * 1.2)) * intensityU.value;
    ringMatB.opacity = (0.28 + 0.08 * Math.sin(time * 0.8 + 1.1)) * intensityU.value;

    // Laser breathing & slight sweep
    laserGroup.rotation.y = smoothPtr.x * 0.05;
    laserGroup.rotation.x = smoothPtr.y * 0.03;
    for (const l of lasers) {
      l.mat.uniforms.uOpacity.value = l.baseOp * (0.86 + 0.14 * Math.sin(time * 1.6 + l.phase));
    }
    for (const f of flareNodes) {
      f.sp.scale.setScalar(f.baseS * (0.9 + 0.14 * Math.sin(time * 2.1 + f.phase)));
      f.mat.opacity = (0.45 + 0.16 * Math.sin(time * 2.4 + f.phase)) * intensityU.value;
    }

    // Tumbling debris shards orbiting the tilted plane
    for (const sh of shards) {
      const a = sh.ang + time * sh.speed;
      sh.g.position.set(Math.cos(a) * sh.rad, Math.sin(a) * sh.rad, sh.z + Math.sin(time * 0.5 + sh.seed) * 0.22);
      sh.g.rotation.x = time * sh.spinX + sh.seed;
      sh.g.rotation.y = time * sh.spinY + sh.seed;
    }

    // Four cracked floating metallic suits
    for (const s of suits) {
      s.root.visible = layout.show;
      const left = s.idx === 0 || s.idx === 2;
      const top = s.idx === 0 || s.idx === 1;
      const pxShift = smoothPtr.x * (0.14 + s.idx * 0.025);
      const pyShift = smoothPtr.y * (0.1 + s.idx * 0.02);
      const x = (left ? layout.leftX : layout.rightX) + Math.sin(time * 0.4 + s.idx * 1.5) * 0.06 + pxShift;
      const y = (top ? layout.topY : layout.botY) + Math.cos(time * 0.48 + s.idx * 1.7) * 0.08 + pyShift;
      const z = 0.65 + (s.idx % 2) * 0.14 + Math.sin(time * 0.36 + s.idx * 1.1) * 0.08;

      s.hover += (s.target - s.hover) * 0.14;
      if (Math.abs(s.target - s.hover) < 0.002) s.hover = s.target;

      s.root.position.set(x, y, z);
      s.root.scale.setScalar(layout.scale * (1 + 0.08 * s.hover));

      s.spin.rotation.y = s.yaw + Math.sin(time * 0.32 + s.idx * 1.2) * 0.14 + smoothPtr.x * 0.12;
      s.spin.rotation.x = s.pitch + Math.sin(time * 0.28 + s.idx * 1.6) * 0.06 - smoothPtr.y * 0.08;
      s.spin.rotation.z = s.roll + Math.sin(time * 0.35 + s.idx * 0.9) * 0.04;

      s.mat.uniforms.uHover.value = s.hover;
      s.glowMat.opacity = (0.12 + s.hover * 0.65) * (0.85 + 0.15 * Math.sin(time * 2.8 + s.idx));
      s.glow.scale.setScalar(3.3 + s.hover * 1.25);
    }

    updateHoverTargets();
  }

  function render(time) {
    update(time);
    renderer.clear();
    renderer.render(scene, camera);
  }

  let rafId = 0;
  let running = true;
  const start = performance.now();

  function loop() {
    if (!running) return;
    rafId = window.requestAnimationFrame(loop);
    render((performance.now() - start) / 1000);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
      window.cancelAnimationFrame(rafId);
    } else if (!reduceMotion) {
      running = true;
      loop();
    }
  });

  if (reduceMotion) {
    render(0);
    window.addEventListener("pointermove", () => render(0), { passive: true });
  } else {
    loop();
  }
}
