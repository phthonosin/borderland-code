/* Interactive Borderland Protocol Banner Stage with Animated 3D Suits.
   Uses the clean banner plate (/static/img/borderland-banner-clean.jpg) at exact
   2:3 proportion (540x810) — bottom text removed, flat painted suits cleanly
   cleared — and places four thick, beveled, cracked metallic 3D suits right in
   front of the portal with continuous 3D animation, hover spin/ignition, click
   360-spin impulses, vortex glow, cursor spotlight, click shockwaves & sparks. */

import * as THREE from "./vendor/three.module.min.js";

(function () {
  const canvas = document.getElementById("fx3d");
  const fallbackImg = document.querySelector(".fx-banner");
  if (!canvas) return;

  const BANNER_URL = canvas.dataset.banner || "/static/img/borderland-banner-clean.jpg";
  const BANNER_ASPECT = 540 / 810; // exact 2:3 proportion
  // Slight upward frame shift so the vortex + 4 3D suits sit centered vertically
  // now that the bottom "BORDERLAND PROTOCOL" text band is removed.
  const STAGE_Y_SHIFT = 0.08;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    return; // Static clean banner fallback remains visible.
  }

  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.innerWidth < 760;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
  camera.position.set(0, 0, 8.2);

  const stage = new THREE.Group();
  scene.add(stage);

  /* ---------- exact measured UV landmarks on the 2:3 banner ---------- */
  const VORTEX_UV = new THREE.Vector2(0.49, 0.668);

  /* ---------- soft additive flare sprite texture ---------- */
  function makeFlareTexture() {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.18, "rgba(255, 190, 165, 0.78)");
    g.addColorStop(0.42, "rgba(255, 58, 32, 0.34)");
    g.addColorStop(0.74, "rgba(180, 12, 12, 0.08)");
    g.addColorStop(1.0, "rgba(30, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }
  const flareTex = makeFlareTexture();

  /* ---------- shared uniforms ---------- */
  const timeU = { value: 0 };
  const uniforms = {
    uTex: { value: null },
    uTime: timeU,
    uReady: { value: 0 },
    uAspect: { value: BANNER_ASPECT },
    uVortex: { value: VORTEX_UV },
    uMouseUv: { value: new THREE.Vector2(0.5, 0.5) },
    uMouseActive: { value: 0 },
    uRippleOrigin: { value: new THREE.Vector2(0.5, 0.5) },
    uRippleTime: { value: -10 },
    uVortexHot: { value: 0 },
  };

  /* ---------- 1. Clean exact banner plane shader ---------- */
  const bannerMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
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
      uniform sampler2D uTex;
      uniform float uTime;
      uniform float uReady;
      uniform float uAspect;
      uniform vec2 uVortex;
      uniform vec2 uMouseUv;
      uniform float uMouseActive;
      uniform vec2 uRippleOrigin;
      uniform float uRippleTime;
      uniform float uVortexHot;

      float aspectDist(vec2 a, vec2 b) {
        vec2 d = a - b;
        d.x *= uAspect;
        return length(d);
      }

      void main() {
        if (uReady < 0.5) discard;
        vec2 uv = vUv;

        // Interactive click shockwave ripple
        float rt = uTime - uRippleTime;
        float rippleWave = 0.0;
        if (rt > 0.0 && rt < 2.2) {
          vec2 toC = uv - uRippleOrigin;
          vec2 toCa = vec2(toC.x * uAspect, toC.y);
          float dist = length(toCa);
          float radius = rt * 0.68;
          float env = exp(-pow((dist - radius) * 14.0, 2.0)) * (1.0 - rt / 2.2);
          rippleWave = env;
          vec2 dir = dist > 0.0005 ? toC / dist : vec2(0.0);
          uv -= dir * env * 0.011;
        }

        uv = clamp(uv, 0.001, 0.999);
        vec3 base = texture2D(uTex, uv).rgb;
        float lum = dot(base, vec3(0.299, 0.587, 0.114));
        float redEnergy = max(0.0, base.r - max(base.g, base.b) * 0.52);

        // Live vortex energy pulse & swirl right on the banner ring
        float vDist = aspectDist(vUv, uVortex);
        float vAng = atan(vUv.y - uVortex.y, (vUv.x - uVortex.x) * uAspect);
        float swirlMod = sin(vAng * 4.0 + vDist * 26.0 - uTime * 1.55) * 0.5 + 0.5;
        float rimBand = exp(-pow((vDist - 0.168) * 18.0, 2.0));
        float innerBand = smoothstep(0.04, 0.15, vDist) * (1.0 - smoothstep(0.12, 0.24, vDist));
        float vPulse = 0.5 + 0.5 * sin(uTime * 1.9);

        vec3 col = base;
        col += base * vec3(1.18, 0.48, 0.36) * rimBand * (0.14 + 0.15 * vPulse + 0.32 * uVortexHot);
        col += vec3(0.95, 0.14, 0.08) * redEnergy * innerBand * swirlMod * (0.3 + 0.42 * uVortexHot);

        // Subtle live laser shimmer
        float laserShimmer = pow(max(0.0, sin((vUv.x + vUv.y) * 9.0 - uTime * 1.35) * 0.5 + 0.5), 5.0);
        col += vec3(1.0, 0.34, 0.2) * redEnergy * laserShimmer * 0.16;

        // Cursor spotlight ignites existing lasers/cracks
        float mDist = aspectDist(vUv, uMouseUv);
        float spot = exp(-mDist * mDist * 22.0) * uMouseActive;
        col += (vec3(1.0, 0.42, 0.26) * redEnergy * 0.68 + vec3(1.0, 0.85, 0.78) * lum * 0.16) * spot;

        // Click shockwave ring glow
        col += vec3(1.0, 0.32, 0.16) * rippleWave * (0.48 + redEnergy * 0.9 + lum * 0.32);

        // Seamless pure-black feather at extreme border (and cleanly fades bottom band)
        float fx = smoothstep(0.0, 0.045, vUv.x) * (1.0 - smoothstep(0.955, 1.0, vUv.x));
        float fy = smoothstep(0.19, 0.27, vUv.y) * (1.0 - smoothstep(0.975, 1.0, vUv.y));
        gl_FragColor = vec4(col, fx * fy);
      }
    `,
  });

  const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bannerMat);
  bannerMesh.renderOrder = 1;
  stage.add(bannerMesh);

  /* ---------- 2. Full-viewport subtle crimson aura behind banner ---------- */
  const auraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeU,
      uVortexHot: uniforms.uVortexHot,
      uMouse: { value: new THREE.Vector2(0, 0) },
      uMouseActive: uniforms.uMouseActive,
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
      uniform float uVortexHot;
      uniform vec2 uMouse;
      uniform float uMouseActive;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        p.x *= 1.55;
        float r = length(p - vec2(0.0, 0.22));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.4);
        float glow = exp(-r * r * 1.85) * 0.24 * pulse * (1.0 + uVortexHot * 0.35);
        float m = exp(-dot(p - uMouse * vec2(1.55, 1.0), p - uMouse * vec2(1.55, 1.0)) * 3.8) * 0.12 * uMouseActive;
        vec3 col = vec3(0.95, 0.08, 0.06) * (glow + m);
        gl_FragColor = vec4(col, clamp(glow + m, 0.0, 0.6));
      }
    `,
  });
  const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), auraMat);
  auraMesh.position.set(0, 0, -1.6);
  auraMesh.renderOrder = 0;
  stage.add(auraMesh);

  /* ---------- 3. Four Animated Extruded 3D Cracked Metallic Suits ---------- */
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
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 20,
    steps: 1,
  };
  function makeGeoms(shapes) {
    return shapes.map((sh) => {
      const g = new THREE.ExtrudeGeometry(sh, extrudeOpts);
      g.translate(0, 0, -0.21);
      g.computeVertexNormals();
      return g;
    });
  }

  function makeSuitMaterial(palette, seed) {
    return new THREE.ShaderMaterial({
      transparent: false,
      depthWrite: true,
      depthTest: true,
      uniforms: {
        uTime: timeU,
        uHover: { value: 0 },
        uFlash: { value: 0 },
        uSeed: { value: seed },
        uDark: { value: new THREE.Color(...palette.dark) },
        uMid: { value: new THREE.Color(...palette.mid) },
        uRim: { value: new THREE.Color(...palette.rim) },
        uChrome: { value: new THREE.Color(...palette.chrome) },
        uTint: { value: new THREE.Color(...palette.tint) },
      },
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
        uniform float uFlash;
        uniform float uSeed;
        uniform vec3 uDark;
        uniform vec3 uMid;
        uniform vec3 uRim;
        uniform vec3 uChrome;
        uniform vec3 uTint;

        vec2 hash2(vec2 p) {
          return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
        }

        // Voronoi edge distance for molten metallic fracture cracks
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
          float fres = pow(1.0 - ndv, 2.2);

          // Brushed gunmetal / forged crimson metal finish
          float brush = sin(vP.x * 52.0 + vP.y * 14.0) * 0.04;
          float band = smoothstep(0.36, 0.94, sin(vP.y * 5.0 + N.x * 3.0 + 0.6) * 0.5 + 0.5 + brush);
          float sweep = smoothstep(0.45, 1.0, sin(vP.x * 2.8 + vP.y * 2.4 + N.y * 1.6) * 0.5 + 0.5);
          vec3 col = mix(uDark, uMid, 0.30 + 0.52 * band + 0.22 * sweep);

          // Bevel edge metallic silver/chrome highlight
          float sideMask = 1.0 - abs(N.z);
          col += uChrome * pow(sideMask, 2.5) * 0.22;

          // Molten glowing fracture cracks across front/back faces & edges
          float crackDist = voronoiCrack(vP.xy * 2.4 + vec2(uSeed, -uSeed * 0.65));
          float pulse = 0.72 + 0.28 * sin(uTime * 2.1 + uSeed * 3.7 + vP.y * 2.8);
          float crackLine = 1.0 - smoothstep(0.008, 0.056, crackDist);
          float crackGlow = (1.0 - smoothstep(0.015, 0.16, crackDist)) * 0.38;
          float energy = pulse * (1.0 + uHover * 1.1 + uFlash * 1.8);

          // Glowing crimson rim light matching the banner portal
          col += uRim * (0.08 + 1.55 * fres);
          col += vec3(1.0, 0.12, 0.06) * crackGlow * energy;
          col += mix(vec3(1.0, 0.28, 0.12), vec3(1.0, 0.94, 0.88), crackLine * 0.7) * crackLine * 1.45 * energy;

          // Crisp key-light specular + moving chrome gleam
          vec3 L = normalize(V + vec3(0.42, 0.62, 0.64));
          float spec = pow(max(dot(N, L), 0.0), 40.0);
          col += uChrome * spec * (0.78 + 0.35 * band);

          // Secondary vortex backlight bouncing off opposite rim
          vec3 L2 = normalize(vec3(-vP.x * 1.2, 0.55 - vP.y, 0.35));
          col += vec3(1.0, 0.18, 0.08) * pow(max(dot(N, L2), 0.0), 2.8) * 0.38;

          float gleam = smoothstep(0.76, 0.99, sin(vP.y * 3.0 - vP.x * 1.8 + uTime * 0.45 + uSeed) * 0.5 + 0.5);
          col += uChrome * gleam * 0.24;

          // Hover + click flash ignition
          col += uTint * (uHover * 0.42 + uFlash * 0.75) * (0.5 + 1.2 * fres);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  const RED_PALETTE = {
    dark: [0.11, 0.008, 0.01],
    mid: [0.68, 0.036, 0.026],
    rim: [1.0, 0.24, 0.12],
    chrome: [1.0, 0.88, 0.8],
    tint: [1.0, 0.16, 0.14],
  };
  const BLACK_PALETTE = {
    dark: [0.022, 0.025, 0.032],
    mid: [0.16, 0.175, 0.21],
    rim: [1.0, 0.2, 0.1],
    chrome: [0.94, 0.96, 1.0],
    tint: [1.0, 0.28, 0.14],
  };

  // Exact poster stations in banner UV space (v=0 bottom, v=1 top)
  const SUIT_DEFS = [
    { key: "spade", uv: [0.215, 0.595], sizeMul: 0.305, z: 0.55, yaw: 0.28, pitch: 0.12, roll: -0.44, spinDir: 1, seed: 1.4, palette: BLACK_PALETTE, shapes: buildSpadeShapes() },
    { key: "heart", uv: [0.790, 0.610], sizeMul: 0.295, z: 0.58, yaw: -0.26, pitch: 0.10, roll: 0.22, spinDir: -1, seed: 4.8, palette: RED_PALETTE, shapes: buildHeartShapes() },
    { key: "diamond", uv: [0.320, 0.395], sizeMul: 0.285, z: 0.62, yaw: 0.24, pitch: -0.10, roll: -0.32, spinDir: -1, seed: 8.1, palette: RED_PALETTE, shapes: buildDiamondShapes() },
    { key: "club", uv: [0.705, 0.385], sizeMul: 0.315, z: 0.60, yaw: -0.24, pitch: -0.08, roll: 0.34, spinDir: 1, seed: 11.7, palette: BLACK_PALETTE, shapes: buildClubShapes() },
  ];

  const suitsGroup = new THREE.Group();
  stage.add(suitsGroup);

  const suits = SUIT_DEFS.map((def, idx) => {
    const root = new THREE.Group();
    const spin = new THREE.Group();
    root.add(spin);
    const mat = makeSuitMaterial(def.palette, def.seed);
    const meshes = makeGeoms(def.shapes).map((g) => {
      const m = new THREE.Mesh(g, mat);
      m.userData.suitIndex = idx;
      m.renderOrder = 3;
      spin.add(m);
      return m;
    });

    // Warm crimson halo sitting right behind each 3D suit
    const glowMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: new THREE.Color(...def.palette.tint),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 0, -0.45);
    glow.scale.setScalar(3.4);
    glow.renderOrder = 2;
    root.add(glow);

    suitsGroup.add(root);
    return {
      ...def,
      idx,
      root,
      spin,
      mat,
      meshes,
      glow,
      glowMat,
      hover: 0,
      target: 0,
      spinAngle: 0,
      spinVel: 0,
      flash: 0,
    };
  });

  /* ---------- 4. Interactive 3D Orbiting Embers & Sparks ---------- */
  const COUNT = isMobile ? 420 : 950;
  const pPos = new Float32Array(COUNT * 3);
  const pAngle = new Float32Array(COUNT);
  const pRad = new Float32Array(COUNT);
  const pSeed = new Float32Array(COUNT);
  const pSize = new Float32Array(COUNT);
  const pHeat = new Float32Array(COUNT);
  const pLayer = new Float32Array(COUNT);

  let sVal = 20261228;
  const rnd = () => {
    sVal = (sVal * 1664525 + 1013904223) >>> 0;
    return sVal / 4294967296;
  };
  for (let i = 0; i < COUNT; i++) {
    pAngle[i] = rnd() * Math.PI * 2;
    pRad[i] = rnd();
    pSeed[i] = rnd();
    pSize[i] = 0.8 + Math.pow(rnd(), 2.3) * 2.5;
    pHeat[i] = rnd();
    pLayer[i] = i < COUNT * 0.58 ? 0 : 1;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("aAngle", new THREE.BufferAttribute(pAngle, 1));
  pGeo.setAttribute("aRad", new THREE.BufferAttribute(pRad, 1));
  pGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeed, 1));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute("aHeat", new THREE.BufferAttribute(pHeat, 1));
  pGeo.setAttribute("aLayer", new THREE.BufferAttribute(pLayer, 1));

  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeU,
      uDpr: { value: renderer.getPixelRatio() },
      uVortexWorld: { value: new THREE.Vector2(0, 0.8) },
      uMouseWorld: { value: new THREE.Vector2(0, 0) },
      uMouseActive: uniforms.uMouseActive,
      uVortexHot: uniforms.uVortexHot,
      uSpanX: { value: 6.0 },
      uSpanY: { value: 3.4 },
    },
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aRad;
      attribute float aSeed;
      attribute float aSize;
      attribute float aHeat;
      attribute float aLayer;
      uniform float uTime;
      uniform float uDpr;
      uniform vec2 uVortexWorld;
      uniform vec2 uMouseWorld;
      uniform float uMouseActive;
      uniform float uVortexHot;
      uniform float uSpanX;
      uniform float uSpanY;
      varying float vHeat;
      varying float vFade;

      void main() {
        vec3 pos;
        if (aLayer < 0.5) {
          float speed = (0.09 + 0.16 * (1.0 - aRad)) * (1.0 + uVortexHot * 1.1);
          float ang = aAngle + uTime * speed * (aSeed > 0.15 ? 1.0 : -0.7);
          float rad = mix(0.62, 2.55, aRad) + sin(uTime * 0.7 + aSeed * 19.0) * 0.08;
          pos = vec3(
            uVortexWorld.x + cos(ang) * rad,
            uVortexWorld.y + sin(ang) * rad,
            0.25 + aSeed * 0.95
          );
        } else {
          float x = (fract(aSeed * 7.31 + uTime * 0.008 * (aRad - 0.5)) * 2.0 - 1.0) * uSpanX;
          float y = (fract(aAngle * 0.15915 + uTime * (0.015 + 0.025 * aRad)) * 2.0 - 1.0) * uSpanY;
          pos = vec3(x, y, -0.2 + aSeed * 1.4);
        }

        if (uMouseActive > 0.01) {
          vec2 toP = pos.xy - uMouseWorld;
          float d = length(toP);
          float force = exp(-d * d * 1.4) * uMouseActive * 0.48;
          vec2 swirl = vec2(-toP.y, toP.x);
          pos.xy += (toP * 0.65 + swirl * 0.55) * force;
        }

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.45 + 0.55 * sin(uTime * (1.4 + aSeed * 1.6) + aSeed * 43.0);
        gl_PointSize = aSize * (26.0 / max(-mv.z, 0.8)) * uDpr;
        vHeat = aHeat;
        vFade = (aLayer < 0.5 ? 0.62 : 0.42) * tw;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vHeat;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = pow(1.0 - smoothstep(0.03, 0.5, d), 1.85);
        vec3 red = vec3(1.0, 0.12, 0.06);
        vec3 hot = vec3(1.0, 0.86, 0.72);
        vec3 col = mix(red, hot, smoothstep(0.52, 0.96, vHeat) * 0.85);
        float alpha = a * vFade;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const sparks = new THREE.Points(pGeo, pMat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 4;
  stage.add(sparks);

  /* ---------- 5. Click Burst Sparks ---------- */
  const BCOUNT = 72;
  const bPos = new Float32Array(BCOUNT * 3);
  const bVel = new Float32Array(BCOUNT * 2);
  const bAge = new Float32Array(BCOUNT);
  for (let i = 0; i < BCOUNT; i++) bAge[i] = 99;
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  const bMat = new THREE.PointsMaterial({
    color: new THREE.Color(1.0, 0.48, 0.28),
    size: 0.11,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(bGeo, bMat);
  burstPoints.renderOrder = 5;
  stage.add(burstPoints);
  let burstCursor = 0;

  function spawnBurst(wx, wy, count = 22) {
    for (let i = 0; i < count; i++) {
      const idx = (burstCursor + i) % BCOUNT;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.0 + Math.random() * 3.0;
      bPos[idx * 3] = wx;
      bPos[idx * 3 + 1] = wy;
      bPos[idx * 3 + 2] = 0.85;
      bVel[idx * 2] = Math.cos(a) * sp;
      bVel[idx * 2 + 1] = Math.sin(a) * sp;
      bAge[idx] = 0;
    }
    burstCursor = (burstCursor + count) % BCOUNT;
  }

  /* ---------- 6. Sizing: exact 2:3 banner proportion ---------- */
  let halfW = 5;
  let halfH = 3;
  let bannerW = 3;
  let bannerH = 4.5;
  let bannerOffsetY = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    pMat.uniforms.uDpr.value = renderer.getPixelRatio();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;

    // Fit banner at exact 2:3 proportion — scaled slightly up (1.10x) on wide screens
    // to compensate nicely for the removed bottom text band while keeping exact ratio!
    const availH = halfH * 2;
    const availW = halfW * 2;
    if (availW / availH > BANNER_ASPECT) {
      bannerH = availH * 1.14;
      bannerW = bannerH * BANNER_ASPECT;
    } else {
      bannerW = availW * 1.02;
      bannerH = bannerW / BANNER_ASPECT;
    }

    bannerOffsetY = -bannerH * STAGE_Y_SHIFT;
    bannerMesh.scale.set(bannerW, bannerH, 1);
    bannerMesh.position.set(0, bannerOffsetY, 0);

    // Map each 3D suit directly onto its exact banner coordinate
    for (const s of suits) {
      const wx = (s.uv[0] - 0.5) * bannerW;
      const wy = (s.uv[1] - 0.5) * bannerH + bannerOffsetY;
      s.baseX = wx;
      s.baseY = wy;
      s.baseScale = (bannerW * s.sizeMul) / 2.22;
    }

    pMat.uniforms.uVortexWorld.value.set(
      (VORTEX_UV.x - 0.5) * bannerW,
      (VORTEX_UV.y - 0.5) * bannerH + bannerOffsetY
    );
    pMat.uniforms.uSpanX.value = halfW * 1.12;
    pMat.uniforms.uSpanY.value = halfH * 1.12;
    auraMesh.scale.set(Math.max(1, (halfW * 2.2) / 24), Math.max(1, (halfH * 2.2) / 14), 1);
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- 7. Load clean banner plate texture ---------- */
  const loader = new THREE.TextureLoader();
  loader.load(BANNER_URL, (tex) => {
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    uniforms.uTex.value = tex;
    uniforms.uReady.value = 1;
    if (fallbackImg) fallbackImg.style.opacity = "0";
  });

  /* ---------- 8. Pointer + Raycast Hover / Click on 3D Suits ---------- */
  const pointer = new THREE.Vector2(0, 0);
  const smoothPtr = new THREE.Vector2(0, 0);
  const mouseUvTarget = new THREE.Vector2(0.5, 0.5);
  let pointerActive = false;
  let mouseActiveSmooth = 0;
  let vortexHot = 0;

  const raycaster = new THREE.Raycaster();
  const candidates = [];
  for (const s of suits) for (const m of s.meshes) candidates.push(m);

  window.addEventListener(
    "pointermove",
    (ev) => {
      pointer.x = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointer.y = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      pointerActive = true;
      const wx = pointer.x * halfW;
      const wy = pointer.y * halfH;
      mouseUvTarget.set(wx / bannerW + 0.5, (wy - bannerOffsetY) / bannerH + 0.5);
    },
    { passive: true }
  );
  window.addEventListener("pointerleave", () => {
    pointerActive = false;
  });
  window.addEventListener("blur", () => {
    pointerActive = false;
  });

  window.addEventListener(
    "pointerdown",
    (ev) => {
      if (reduceMotion) return;
      const nx = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      const wx = nx * halfW;
      const wy = ny * halfH;

      // Shockwave ripple behind pointer
      uniforms.uRippleOrigin.value.set(wx / bannerW + 0.5, (wy - bannerOffsetY) / bannerH + 0.5);
      uniforms.uRippleTime.value = timeU.value;
      spawnBurst(wx, wy, 22);

      // If clicking on one of the 3D suits, trigger a punchy 360° spin impulse + crack flash!
      stage.updateMatrixWorld(true);
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = raycaster.intersectObjects(candidates, false);
      if (hits.length) {
        const idx = hits[0].object.userData.suitIndex;
        const s = suits[idx];
        if (s) {
          s.spinVel = (s.spinDir || 1) * 9.5;
          s.flash = 1.0;
          spawnBurst(s.baseX, s.baseY, 32);
        }
      }
    },
    { passive: true }
  );

  /* ---------- 9. Animation loop ---------- */
  let rafId = 0;
  let running = true;
  let lastT = performance.now();
  const startT = lastT;

  function update(now) {
    const t = (now - startT) / 1000;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    timeU.value = t;

    const tx = pointerActive ? pointer.x : 0;
    const ty = pointerActive ? pointer.y : 0;
    smoothPtr.x += (tx - smoothPtr.x) * 0.06;
    smoothPtr.y += (ty - smoothPtr.y) * 0.06;
    mouseActiveSmooth += ((pointerActive ? 1 : 0) - mouseActiveSmooth) * 0.08;
    uniforms.uMouseActive.value = mouseActiveSmooth;
    uniforms.uMouseUv.value.lerp(mouseUvTarget, 0.14);

    if (!reduceMotion) {
      stage.rotation.y = smoothPtr.x * 0.07;
      stage.rotation.x = -smoothPtr.y * 0.05;
      stage.position.x = smoothPtr.x * -0.12;
      stage.position.y = smoothPtr.y * -0.08;
    }

    auraMat.uniforms.uMouse.value.copy(smoothPtr);
    pMat.uniforms.uMouseWorld.value.set(smoothPtr.x * halfW, smoothPtr.y * halfH);

    // Vortex hover boost
    const uvm = uniforms.uMouseUv.value;
    const vd = Math.hypot((uvm.x - VORTEX_UV.x) * BANNER_ASPECT, uvm.y - VORTEX_UV.y);
    const vTarget = pointerActive && vd < 0.2 ? 1.0 - (vd / 0.2) * 0.35 : 0;
    vortexHot += (vTarget - vortexHot) * 0.1;
    uniforms.uVortexHot.value = vortexHot;

    // Raycast hover over the 4 animated 3D suits
    for (const s of suits) s.target = 0;
    if (pointerActive) {
      stage.updateMatrixWorld(true);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(candidates, false);
      if (hits.length) {
        const idx = hits[0].object.userData.suitIndex;
        if (suits[idx]) suits[idx].target = 1;
      }
    }

    // Animate all 4 cracked metallic 3D suits continuously
    for (const s of suits) {
      s.hover += (s.target - s.hover) * 0.12;
      s.flash *= Math.pow(0.06, dt);
      if (s.flash < 0.005) s.flash = 0;

      // Smooth continuous ambient 3D rotation + hover speed-up + click spin impulse
      s.spinAngle += s.spinVel * dt;
      s.spinVel *= Math.pow(0.14, dt);
      if (!reduceMotion) {
        s.spinAngle += s.spinDir * dt * (0.42 + s.hover * 1.15);
      }

      const bobY = reduceMotion ? 0 : Math.sin(t * 1.15 + s.idx * 1.6) * 0.09;
      const swayX = reduceMotion ? 0 : Math.cos(t * 0.72 + s.idx * 1.3) * 0.05;
      const zLift = s.z + s.hover * 0.32 + s.flash * 0.2 + (reduceMotion ? 0 : Math.sin(t * 0.9 + s.idx) * 0.06);

      s.root.position.set(s.baseX + swayX, s.baseY + bobY, zLift);
      const scalePop = 1.0 + s.hover * 0.14 + s.flash * 0.12;
      s.root.scale.setScalar(s.baseScale * scalePop);

      // Gentle 3D tilt & full rhythmic rotation around Y so bevels & cracks gleam in 3D
      s.spin.rotation.y = s.yaw + s.spinAngle + smoothPtr.x * 0.18;
      s.spin.rotation.x = s.pitch + (reduceMotion ? 0 : Math.sin(t * 0.85 + s.idx * 1.9) * 0.18) - smoothPtr.y * 0.14;
      s.spin.rotation.z = s.roll + (reduceMotion ? 0 : Math.sin(t * 0.65 + s.idx * 1.1) * 0.08);

      s.mat.uniforms.uHover.value = s.hover;
      s.mat.uniforms.uFlash.value = s.flash;
      s.glowMat.opacity = (0.28 + s.hover * 0.45 + s.flash * 0.55) * (0.86 + 0.14 * Math.sin(t * 2.5 + s.idx));
      s.glow.scale.setScalar(3.3 + s.hover * 1.1 + s.flash * 1.3);
    }

    // Update click burst sparks
    let dirty = false;
    for (let i = 0; i < BCOUNT; i++) {
      if (bAge[i] < 1.2) {
        bAge[i] += dt;
        bPos[i * 3] += bVel[i * 2] * dt;
        bPos[i * 3 + 1] += bVel[i * 2 + 1] * dt;
        bVel[i * 2] *= 0.94;
        bVel[i * 2 + 1] *= 0.94;
        dirty = true;
      } else if (bPos[i * 3 + 2] > -50) {
        bPos[i * 3 + 2] = -100;
        dirty = true;
      }
    }
    if (dirty) bGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!running) return;
    rafId = window.requestAnimationFrame(loop);
    update(now);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
      window.cancelAnimationFrame(rafId);
    } else if (!reduceMotion) {
      running = true;
      lastT = performance.now();
      rafId = window.requestAnimationFrame(loop);
    }
  });

  if (reduceMotion) {
    update(performance.now());
  } else {
    rafId = window.requestAnimationFrame(loop);
  }
})();
