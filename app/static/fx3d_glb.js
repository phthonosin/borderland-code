/* Borderland Protocol — Hard-Surface 3D Scene (.glb) with Clearcoat,
   Realistic Studio Lighting, and Real-Time Planar Floor Reflection
   (Pure Three.js r169, zero extra deps). */

import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

(function () {
  const canvas = document.getElementById("fx3d");
  if (!canvas) return;

  const GLB_URL = canvas.dataset.glb || "/static/models/borderland_scene.glb";
  const BASE_TILT_X = 0; // Face straight at the screen
  const FLOOR_Y = -2.35; // Reflective obsidian arena floor plane

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    return;
  }

  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.innerWidth < 760;

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010001);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0.15, 10.6);

  /* ---------- 1. Realistic Studio Strip-Softbox Environment (PMREM) ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050203);
  const stripGeo = new THREE.PlaneGeometry(1, 1);
  const addSoftbox = (pos, color, intensity, sx, sy, lookAt = [0, 0, 0]) => {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const m = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.scale.set(sx, sy, 1);
    m.lookAt(...lookAt);
    envScene.add(m);
  };
  // Overhead wide linear silver strip light (sculpts glossy clearcoat bevel highlights)
  addSoftbox([0, 9.5, 4.5], 0xffffff, 3.8, 19, 2.6);
  // Crisp horizontal horizon reflection bar (sweeps across curved chrome faces)
  addSoftbox([0, 1.4, 9.5], 0xffeef0, 2.4, 16, 1.2);
  // Warm tungsten key softbox (upper-right)
  addSoftbox([7.5, 5.2, 6.2], 0xfff0df, 3.1, 6.0, 7.5);
  // Cool steel-blue rim kicker (upper-left for mirror warm/cool contrast)
  addSoftbox([-8.2, 4.0, 5.5], 0xa6c8ff, 2.8, 4.8, 8.5);
  // Crimson portal backlight bounce
  addSoftbox([0, 0.4, -7.0], 0xff2818, 2.2, 10.5, 7.5);
  // Crisp vertical side fill strips so bevels gleam at every angle
  addSoftbox([-9.5, -1.5, 2.0], 0x98b4e4, 1.8, 3.2, 6.5);
  addSoftbox([9.5, -1.0, 2.5], 0xe25642, 1.5, 3.8, 6.0);
  // Subtle dark floor card
  addSoftbox([0, -8.0, 2.0], 0x260808, 0.7, 20, 14);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();

  /* ---------- 2. Realistic Multi-Point Lighting Rig (dimmed portal, bright chrome speculars) ---------- */
  const hemiLight = new THREE.HemisphereLight(0xdce6ff, 0x260506, 0.62);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xfff4ea, 2.75);
  keyLight.position.set(5.5, 7.0, 7.5);
  scene.add(keyLight);
  const coolRim = new THREE.DirectionalLight(0x9dc2ff, 1.65);
  coolRim.position.set(-6.5, 3.2, 5.0);
  scene.add(coolRim);
  const rimRed = new THREE.PointLight(0xff2414, 8.5, 22, 1.6);
  rimRed.position.set(0, 0.3, 1.4);
  scene.add(rimRed);
  const floorBounce = new THREE.PointLight(0xc01a10, 4.5, 14, 1.8);
  floorBounce.position.set(0, -1.9, 1.2);
  scene.add(floorBounce);

  /* ---------- Local Soft Hover Reflection Sheen (no hard circular sprite!) ---------- */
  const hoverLight = new THREE.PointLight(0xfff0ea, 0, 6.5, 1.35);
  scene.add(hoverLight);
  const hoverLightTargetPos = new THREE.Vector3();
  const hoverColorTarget = new THREE.Color(0xfff0ea);
  let hoverGlowLevel = 0;
  let hoverGlowTarget = 0;

  const stage = new THREE.Group();
  stage.rotation.x = BASE_TILT_X;
  scene.add(stage);

  /* ---------- 3. Full-Screen Dimmed Crimson Beam Glow Layer ---------- */
  const beamGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uIntro: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy * 2.0, 0.999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uAspect;
      uniform float uIntro;
      float beamLine(vec2 p, float angleRad, float soft) {
        vec2 n = vec2(-sin(angleRad), cos(angleRad));
        float d = abs(dot(p, n));
        return exp(-d * d * soft);
      }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        p.x *= uAspect;
        float pulse = 0.9 + 0.1 * sin(uTime * 1.4);
        float r = length(p - vec2(0.0, 0.05));
        float wideAura = exp(-r * r * 0.55) * 0.11 * pulse;
        float b1 = beamLine(p - vec2(0.0, 0.06), -0.52, 26.0) * 0.095;
        float b2 = beamLine(p - vec2(0.0, 0.06),  0.52, 26.0) * 0.095;
        float b3 = beamLine(p - vec2(0.0, 0.06), -0.82, 34.0) * 0.07;
        float b4 = beamLine(p - vec2(0.0, 0.06),  0.82, 34.0) * 0.07;
        float b5 = beamLine(p - vec2(0.0, 0.0),  -0.06, 44.0) * 0.055;
        float c1 = beamLine(p - vec2(0.0, 0.06), -0.52, 1150.0) * 0.13;
        float c2 = beamLine(p - vec2(0.0, 0.06),  0.52, 1150.0) * 0.13;
        float c3 = beamLine(p - vec2(0.0, 0.06), -0.82, 1250.0) * 0.09;
        float c4 = beamLine(p - vec2(0.0, 0.06),  0.82, 1250.0) * 0.09;
        float halo = wideAura + (b1 + b2 + b3 + b4 + b5) * pulse;
        float core = (c1 + c2 + c3 + c4) * pulse;
        vec3 col = vec3(0.82, 0.06, 0.04) * halo + vec3(0.95, 0.42, 0.28) * core;
        gl_FragColor = vec4(col * uIntro, clamp((halo + core) * uIntro, 0.0, 0.62));
      }
    `,
  });
  const beamGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beamGlowMat);
  beamGlowMesh.frustumCulled = false;
  beamGlowMesh.renderOrder = -10;
  scene.add(beamGlowMesh);

  /* ---------- 4. Real-Time Planar Reflection Obsidian Floor ---------- */
  const reflScale = isMobile ? 0.4 : 0.55;
  const reflRT = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(window.innerWidth * reflScale)),
    Math.max(1, Math.floor(window.innerHeight * reflScale)),
    { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
  );
  const reflCam = new THREE.PerspectiveCamera();
  const texMatrix = new THREE.Matrix4();
  const biasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0
  );

  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      tRefl: { value: reflRT.texture },
      uTexMatrix: { value: texMatrix },
      uTime: { value: 0 },
      uIntro: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uTexMatrix;
      varying vec4 vReflUv;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vReflUv = uTexMatrix * worldPos;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tRefl;
      uniform float uTime;
      uniform float uIntro;
      varying vec4 vReflUv;
      varying vec3 vWorldPos;
      void main() {
        vec2 uv = vReflUv.xy / max(vReflUv.w, 0.0001);
        // Subtle glossy volcanic-glass micro-ripple & 5-tap blur for realistic wet reflection
        float rip = sin(vWorldPos.x * 3.8 + uTime * 0.7) * cos(vWorldPos.z * 3.2 - uTime * 0.5) * 0.0018;
        uv += vec2(rip, rip * 0.7);
        vec2 off = vec2(0.0022, 0.0032);
        vec3 refl = texture2D(tRefl, uv).rgb * 0.36;
        refl += texture2D(tRefl, uv + vec2( off.x, 0.0)).rgb * 0.16;
        refl += texture2D(tRefl, uv + vec2(-off.x, 0.0)).rgb * 0.16;
        refl += texture2D(tRefl, uv + vec2(0.0,  off.y)).rgb * 0.16;
        refl += texture2D(tRefl, uv + vec2(0.0, -off.y)).rgb * 0.16;

        // Grazing Fresnel + smooth elliptical distance falloff into pure obsidian void
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fres = pow(clamp(1.0 - max(viewDir.y, 0.0), 0.0, 1.0), 2.2);
        float dist = length(vWorldPos.xz * vec2(0.145, 0.19));
        float mask = (1.0 - smoothstep(0.32, 1.15, dist));
        float alpha = clamp((0.18 + 0.52 * fres) * mask * uIntro, 0.0, 0.72);

        // Subtle dark obsidian sheen + richer reflected suit/portal glow
        vec3 base = vec3(0.014, 0.004, 0.005) + refl * (0.72 + 0.38 * fres);
        gl_FragColor = vec4(base, alpha);
      }
    `,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, FLOOR_Y, 0);
  floorMesh.renderOrder = -2;
  scene.add(floorMesh);

  /* ---------- 5. Ambient Swirling Embers + Click Burst Sparks ---------- */
  const COUNT = isMobile ? 420 : 900;
  const pPos = new Float32Array(COUNT * 3);
  const pAngle = new Float32Array(COUNT);
  const pRad = new Float32Array(COUNT);
  const pSeed = new Float32Array(COUNT);
  const pSize = new Float32Array(COUNT);
  const pHeat = new Float32Array(COUNT);
  let rndS = 20261228;
  const rnd = () => {
    rndS = (rndS * 1664525 + 1013904223) >>> 0;
    return rndS / 4294967296;
  };
  for (let i = 0; i < COUNT; i++) {
    pAngle[i] = rnd() * Math.PI * 2;
    pRad[i] = rnd();
    pSeed[i] = rnd();
    pSize[i] = 0.8 + Math.pow(rnd(), 2.2) * 2.4;
    pHeat[i] = rnd();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("aAngle", new THREE.BufferAttribute(pAngle, 1));
  pGeo.setAttribute("aRad", new THREE.BufferAttribute(pRad, 1));
  pGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeed, 1));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute("aHeat", new THREE.BufferAttribute(pHeat, 1));

  const timeU = { value: 0 };
  const mouseWorldU = { value: new THREE.Vector2(0, 0) };
  const mouseActiveU = { value: 0 };

  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeU,
      uDpr: { value: dpr },
      uMouse: mouseWorldU,
      uMouseActive: mouseActiveU,
    },
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aRad;
      attribute float aSeed;
      attribute float aSize;
      attribute float aHeat;
      uniform float uTime;
      uniform float uDpr;
      uniform vec2 uMouse;
      uniform float uMouseActive;
      varying float vHeat;
      varying float vFade;
      void main() {
        float ang = aAngle + uTime * (0.06 + 0.1 * (1.0 - aRad)) * (aSeed > 0.2 ? 1.0 : -0.6);
        float rad = mix(1.3, 5.8, aRad) + sin(uTime * 0.6 + aSeed * 19.0) * 0.12;
        vec3 pos = vec3(cos(ang) * rad, sin(ang) * rad * 0.85 + 0.2, (aSeed - 0.35) * 3.0);
        if (uMouseActive > 0.01) {
          vec2 d = pos.xy - uMouse;
          float force = exp(-dot(d, d) * 0.6) * uMouseActive * 0.55;
          pos.xy += (d * 0.6 + vec2(-d.y, d.x) * 0.5) * force;
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * (28.0 / max(-mv.z, 0.9)) * uDpr;
        vHeat = aHeat;
        vFade = (0.35 + 0.45 * sin(uTime * 1.5 + aSeed * 41.0)) * 0.64;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vHeat;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = pow(1.0 - smoothstep(0.03, 0.5, d), 1.85);
        vec3 col = mix(vec3(1.0, 0.12, 0.06), vec3(1.0, 0.86, 0.72), smoothstep(0.5, 0.96, vHeat) * 0.85);
        if (a * vFade < 0.005) discard;
        gl_FragColor = vec4(col, a * vFade);
      }
    `,
  });
  const embers = new THREE.Points(pGeo, pMat);
  embers.frustumCulled = false;
  stage.add(embers);

  /* ---------- Click burst sparks ---------- */
  const BCOUNT = 72;
  const bPos = new Float32Array(BCOUNT * 3);
  const bVel = new Float32Array(BCOUNT * 2);
  const bAge = new Float32Array(BCOUNT);
  for (let i = 0; i < BCOUNT; i++) bAge[i] = 99;
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  const bMat = new THREE.PointsMaterial({
    color: 0xff7848,
    size: 0.13,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(bGeo, bMat);
  stage.add(burstPoints);
  let burstCursor = 0;
  function spawnBurst(wx, wy, wz = 1.1, count = 24) {
    for (let i = 0; i < count; i++) {
      const idx = (burstCursor + i) % BCOUNT;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.1 + Math.random() * 3.4;
      bPos[idx * 3] = wx;
      bPos[idx * 3 + 1] = wy;
      bPos[idx * 3 + 2] = wz;
      bVel[idx * 2] = Math.cos(a) * sp;
      bVel[idx * 2 + 1] = Math.sin(a) * sp;
      bAge[idx] = 0;
    }
    burstCursor = (burstCursor + count) % BCOUNT;
  }

  /* ---------- 7. Load Hard-Surface Clearcoated Blender GLB ---------- */
  const suitObjects = [];
  const rayTargets = [];
  let vortexMesh = null;
  let portalMain = null;
  let techA = null;
  let techB = null;
  let reticleL = null;
  let reticleR = null;
  let shardsGrp = null;
  let lasersGrp = null;
  let glbRoot = null;
  const SUIT_NAMES = ["Suit_Spade", "Suit_Heart", "Suit_Diamond", "Suit_Club"];
  const SUIT_SPIN_DIR = { Suit_Spade: 1, Suit_Heart: -1, Suit_Diamond: -1, Suit_Club: 1 };

  /* ---------- Solo 3D Challenge Suit Mode (/card/* & challenge apps) ---------- */
  const pageType = document.body.dataset.page || "";
  const activeSuitKey = (document.body.dataset.suit || "").toLowerCase();
  const SUIT_MAP = {
    spades: "Suit_Spade",
    hearts: "Suit_Heart",
    diamonds: "Suit_Diamond",
    clubs: "Suit_Club",
  };
  const soloSuitName =
    (pageType === "card" || pageType === "challenge") && SUIT_MAP[activeSuitKey]
      ? SUIT_MAP[activeSuitKey]
      : null;
  const isSoloMode = Boolean(soloSuitName);
  let soloNode = null;
  let grabPivot = null;
  let isGrabbing = false;
  let lastGrabX = 0;
  let lastGrabY = 0;
  let grabRotX = 0;
  let grabRotY = 0;
  let grabVelX = 0;
  let grabVelY = 0;
  let dragHintEl = null;

  if (isSoloMode) {
    document.body.classList.add("is-suit-solo");
    dragHintEl = document.createElement("div");
    dragHintEl.className = "suit-drag-hint";
    dragHintEl.innerHTML = '<span class="dot"></span><span>Drag to rotate ' + activeSuitKey.slice(0, -1).toUpperCase() + ' 3D model</span>';
    document.body.appendChild(dragHintEl);
  }

  /* ---------- 3D Portal-Opening Intro State (/dashboard only) ---------- */
  const isDashIntro = pageType === "dashboard" && !reduceMotion;
  const INTRO_DURATION = 2.15;
  let introActive = isDashIntro;
  let introElapsed = 0;
  let introStarted = false;
  let suitBursted = [false, false, false, false];
  let skipHintEl = null;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
  const easeOutBack = (t) => {
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const seg = (t, t0, t1) => clamp01((t - t0) / Math.max(0.001, t1 - t0));

  function finishIntro() {
    if (!introActive) return;
    introActive = false;
    introElapsed = INTRO_DURATION;
    document.body.classList.remove("intro-playing");
    document.body.classList.add("intro-done");
    if (skipHintEl) {
      skipHintEl.classList.add("is-hidden");
      setTimeout(() => { if (skipHintEl && skipHintEl.parentNode) skipHintEl.remove(); }, 400);
    }
    if (vortexMesh) vortexMesh.scale.setScalar(1);
    if (portalMain) portalMain.scale.setScalar(1);
    if (techA) techA.scale.setScalar(1);
    if (techB) techB.scale.setScalar(1);
    if (reticleL) reticleL.scale.set(0.72, 0.72, 0.72);
    if (reticleR) reticleR.scale.set(0.72, 0.72, 0.72);
    if (lasersGrp) lasersGrp.scale.setScalar(1);
    if (shardsGrp) shardsGrp.scale.setScalar(1);
    beamGlowMat.uniforms.uIntro.value = 1.0;
    floorMat.uniforms.uIntro.value = 1.0;
    camera.position.z = 10.6;
  }

  if (isDashIntro) {
    beamGlowMat.uniforms.uIntro.value = 0;
    floorMat.uniforms.uIntro.value = 0;
    document.body.classList.add("intro-playing");
    skipHintEl = document.createElement("div");
    skipHintEl.className = "intro-skip-hint";
    skipHintEl.textContent = "CLICK OR PRESS ENTER TO SKIP";
    document.body.appendChild(skipHintEl);
    setTimeout(() => { if (!introStarted) finishIntro(); }, 3500);
  }

  function upgradeToClearcoat(orig, opts) {
    const pm = new THREE.MeshPhysicalMaterial({
      name: orig.name,
      color: orig.color ? orig.color.clone() : new THREE.Color(0xffffff),
      map: orig.map || null,
      emissiveMap: orig.emissiveMap || null,
      normalMap: orig.normalMap || null,
      normalScale: orig.normalScale ? orig.normalScale.clone() : new THREE.Vector2(1, 1),
      metalness: opts.metalness != null ? opts.metalness : (orig.metalness != null ? orig.metalness : 0.92),
      roughness: opts.roughness != null ? opts.roughness : (orig.roughness != null ? orig.roughness : 0.18),
      emissive: orig.emissive ? orig.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: opts.emissiveIntensity != null ? opts.emissiveIntensity : (orig.emissiveIntensity || 0),
      clearcoat: opts.clearcoat != null ? opts.clearcoat : 1.0,
      clearcoatRoughness: opts.clearcoatRoughness != null ? opts.clearcoatRoughness : 0.038,
      ior: 1.56,
      reflectivity: 1.0,
      envMapIntensity: opts.envMapIntensity != null ? opts.envMapIntensity : 2.1,
    });
    return pm;
  }

  const loader = new GLTFLoader();
  loader.load(
    GLB_URL,
    (gltf) => {
      glbRoot = gltf.scene;
      // Convert Blender Z-up export (+Y facing) back to screen-facing (+Z)
      glbRoot.rotation.x = Math.PI / 2;
      stage.add(glbRoot);

      // Upgrade hard-surface suit, bezel, rim & rivet materials to glossy clearcoat PBR
      glbRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const m = obj.material;
        const name = m.name || "";
        if (name.includes("Vortex")) {
          m.transparent = true;
          m.opacity = 0.72;
          m.depthWrite = false;
          m.blending = THREE.AdditiveBlending;
          m.emissiveIntensity = 0.72;
        } else if (name.includes("Laser_Glow")) {
          m.transparent = true;
          m.opacity = 0.16;
          m.depthWrite = false;
          m.blending = THREE.AdditiveBlending;
          m.emissiveIntensity = 0.62;
        } else if (name.includes("Laser_Core")) {
          m.transparent = true;
          m.opacity = 0.58;
          m.emissiveIntensity = 0.88;
        } else if (name.includes("Portal_")) {
          m.emissiveIntensity = name.includes("Core") ? 0.92 : 0.64;
        } else if (name.includes("Mat_Suit_Spade") || name.includes("Mat_Suit_Club") || name.includes("Mat_Suit_Black")) {
          obj.material = upgradeToClearcoat(m, { metalness: 0.96, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.052, emissiveIntensity: 1.35, envMapIntensity: 3.1 });
        } else if (name.includes("Mat_Suit_Heart") || name.includes("Mat_Suit_Diamond") || name.includes("Mat_Suit_Red")) {
          obj.material = upgradeToClearcoat(m, { metalness: 0.92, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.052, emissiveIntensity: 1.25, envMapIntensity: 3.0 });
        } else if (name.includes("Mat_Rim_")) {
          obj.material = upgradeToClearcoat(m, { metalness: 1.0, roughness: 0.11, clearcoat: 1.0, clearcoatRoughness: 0.042, envMapIntensity: 3.2 });
        } else if (name.includes("Mat_Bolt_")) {
          obj.material = upgradeToClearcoat(m, { metalness: 0.99, roughness: 0.09, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.5 });
        } else if (name.includes("Mat_Groove_")) {
          obj.material = upgradeToClearcoat(m, { metalness: 0.88, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.12, envMapIntensity: 1.2 });
        } else if (name.includes("Mat_Shard_")) {
          obj.material = upgradeToClearcoat(m, { metalness: 0.88, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
        } else if (name.includes("Seam")) {
          m.emissiveIntensity = 1.15;
        }
      });

      // Named pivots exported by Blender
      vortexMesh = glbRoot.getObjectByName("Vortex_Swirl");
      portalMain = glbRoot.getObjectByName("Portal_Ring_Main");
      techA = glbRoot.getObjectByName("Portal_Ring_TechA");
      techB = glbRoot.getObjectByName("Portal_Ring_TechB");
      reticleL = glbRoot.getObjectByName("Reticle_Left");
      reticleR = glbRoot.getObjectByName("Reticle_Right");
      shardsGrp = glbRoot.getObjectByName("Shards_Group");
      lasersGrp = glbRoot.getObjectByName("Lasers_Group");

      if (isDashIntro) {
        introStarted = true;
        introElapsed = 0;
        if (vortexMesh) vortexMesh.scale.setScalar(0.001);
        if (portalMain) portalMain.scale.setScalar(0.001);
        if (techA) techA.scale.setScalar(0.001);
        if (techB) techB.scale.setScalar(0.001);
        if (reticleL) reticleL.scale.setScalar(0.001);
        if (reticleR) reticleR.scale.setScalar(0.001);
        if (lasersGrp) lasersGrp.scale.setScalar(0.001);
        if (shardsGrp) shardsGrp.scale.setScalar(0.001);
      }

      // Soft void-black core occluder mounted on `stage` (+Z faces camera)
      if (vortexMesh) {
        const coreMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `precision highp float; varying vec2 vUv; void main(){ float r = length(vUv * 2.0 - 1.0); float a = 1.0 - smoothstep(0.18, 0.72, r); gl_FragColor = vec4(0.01, 0.001, 0.002, a); }`,
        });
        const core = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), coreMat);
        core.position.set(vortexMesh.position.x, -vortexMesh.position.z, vortexMesh.position.y + 0.05);
        core.renderOrder = 2;
        stage.add(core);
      }

      if (isSoloMode) {
        // Keep the full background portal exactly the same; center ONLY this challenge's 3D suit slightly smaller
        grabPivot = new THREE.Group();
        grabPivot.position.set(0, 0.2, 0.65);
        stage.add(grabPivot);

        SUIT_NAMES.forEach((name, idx) => {
          const node = glbRoot.getObjectByName(name);
          if (!node) return;
          if (name !== soloSuitName) {
            node.visible = false;
            return;
          }
          // Reparent directly under grabPivot, restoring upright orientation facing +Z
          node.parent.remove(node);
          node.position.set(0, 0, 0);
          node.rotation.set(Math.PI / 2, 0, 0);
          const sScale = 1.48;
          node.scale.set(sScale, sScale, sScale);
          grabPivot.add(node);
          soloNode = node;

          const baseMats = [];
          node.traverse((child) => {
            if (child.isMesh) {
              child.userData.suitIdx = idx;
              rayTargets.push(child);
              if (child.material && child.material.name && child.material.name.includes("Mat_Suit_")) {
                const cloned = child.material.clone();
                child.material = cloned;
                baseMats.push({ mat: cloned, baseEm: cloned.emissiveIntensity || 0.4 });
              }
            }
          });
          suitObjects.push({
            name,
            idx,
            node,
            basePos: node.position.clone(),
            baseRot: node.rotation.clone(),
            baseScale: node.scale.clone(),
            spinDir: 1,
            hover: 0,
            target: 0,
            flash: 0,
            mats: baseMats,
          });
        });
      } else {
        SUIT_NAMES.forEach((name, idx) => {
          const node = glbRoot.getObjectByName(name);
          if (!node) return;
          const baseMats = [];
          node.traverse((child) => {
            if (child.isMesh) {
              child.userData.suitIdx = idx;
              rayTargets.push(child);
              if (child.material && child.material.name && child.material.name.includes("Mat_Suit_")) {
                const cloned = child.material.clone();
                child.material = cloned;
                baseMats.push({ mat: cloned, baseEm: cloned.emissiveIntensity || 0.5 });
              }
            }
          });
          suitObjects.push({
            name,
            idx,
            node,
            basePos: node.position.clone(),
            baseRot: node.rotation.clone(),
            baseScale: node.scale.clone(),
            spinDir: SUIT_SPIN_DIR[name] || 1,
            hover: 0,
            target: 0,
            flash: 0,
            mats: baseMats,
          });
        });
      }
    },
    undefined,
    (err) => {
      console.error("Failed to load borderland_scene.glb:", err);
    }
  );

  /* ---------- 8. Responsive Sizing for Scene + Render Targets ---------- */
  let halfW = 5;
  let halfH = 3;
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    pMat.uniforms.uDpr.value = dpr;
    renderer.setSize(w, h, false);
    reflRT.setSize(Math.max(1, Math.floor(w * reflScale)), Math.max(1, Math.floor(h * reflScale)));

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    beamGlowMat.uniforms.uAspect.value = camera.aspect;
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
    const fit = Math.max(0.68, Math.min(1.18, Math.min(halfW / 4.2, halfH / 2.75)));
    stage.scale.setScalar(fit);
    floorMesh.position.y = FLOOR_Y * fit;
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- 9. Pointer, Click & Keyboard Interactivity ---------- */
  const pointer = new THREE.Vector2(0, 0);
  const smoothPtr = new THREE.Vector2(0, 0);
  let pointerActive = false;
  let mouseActiveSmooth = 0;
  const raycaster = new THREE.Raycaster();

  function canGrabAtTarget(target) {
    if (!target || target.nodeType !== 1) return true;
    // Never hijack clicks/drags on interactive UI, forms, or readable text
    return !target.closest("a, button, input, textarea, select, label, form, .topbar, pre, code, p, h1, h2, h3, li, .chip, .description");
  }

  function isPointerOverSuit(nx, ny) {
    if (!rayTargets.length) return false;
    stage.updateMatrixWorld(true);
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    return raycaster.intersectObjects(rayTargets, false).length > 0;
  }

  window.addEventListener(
    "pointermove",
    (ev) => {
      pointer.x = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointer.y = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      pointerActive = true;
      if (isSoloMode && isGrabbing) {
        const dx = ev.clientX - lastGrabX;
        const dy = ev.clientY - lastGrabY;
        lastGrabX = ev.clientX;
        lastGrabY = ev.clientY;
        grabVelY = dx * 0.0085;
        grabVelX = dy * 0.0085;
        grabRotY += grabVelY;
        grabRotX += grabVelX;
      }
    },
    { passive: true }
  );
  const stopGrab = () => {
    if (isGrabbing) {
      isGrabbing = false;
      document.body.classList.remove("is-suit-grabbing");
    }
  };
  window.addEventListener("pointerup", stopGrab, { passive: true });
  window.addEventListener("pointercancel", stopGrab, { passive: true });
  window.addEventListener("pointerleave", () => { pointerActive = false; stopGrab(); });
  window.addEventListener("blur", () => { pointerActive = false; stopGrab(); });

  window.addEventListener(
    "pointerdown",
    (ev) => {
      if (introActive) {
        finishIntro();
        return;
      }
      if (isSoloMode && canGrabAtTarget(ev.target)) {
        const nx = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
        const ny = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
        if (isPointerOverSuit(nx, ny)) {
          isGrabbing = true;
          lastGrabX = ev.clientX;
          lastGrabY = ev.clientY;
          grabVelX = 0;
          grabVelY = 0;
          document.body.classList.add("is-suit-grabbing");
          if (dragHintEl) dragHintEl.classList.add("is-used");
          return;
        }
      }
      if (reduceMotion) return;
      const nx = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      spawnBurst(nx * (halfW / stage.scale.x), ny * (halfH / stage.scale.y), 1.0, 20);

      if (rayTargets.length) {
        stage.updateMatrixWorld(true);
        raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
        const hits = raycaster.intersectObjects(rayTargets, false);
        if (hits.length) {
          const idx = hits[0].object.userData.suitIdx;
          const s = suitObjects.find((x) => x.idx === idx);
          if (s) {
            s.flash = 0.85;
            const localPt = stage.worldToLocal(hits[0].point.clone());
            spawnBurst(localPt.x, localPt.y, localPt.z + 0.2, 22);
          }
        }
      }
    },
    { passive: true }
  );

  document.addEventListener("keydown", (ev) => {
    if (introActive && (ev.key === "Enter" || ev.key === " " || ev.key === "Escape")) {
      ev.preventDefault();
      finishIntro();
    }
  });

  /* ---------- 10. Real-Time Planar Reflection Pass ---------- */
  const reflTargetVec = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  function renderPlanarReflection() {
    const fy = floorMesh.position.y;
    camera.getWorldDirection(camDir);
    reflTargetVec.copy(camera.position).add(camDir);

    // Mirror camera position & look target across horizontal plane y = fy
    reflCam.copy(camera);
    reflCam.position.y = 2 * fy - camera.position.y;
    reflTargetVec.y = 2 * fy - reflTargetVec.y;
    reflCam.up.set(0, 1, 0);
    reflCam.lookAt(reflTargetVec);
    reflCam.updateMatrixWorld(true);
    reflCam.updateProjectionMatrix();

    texMatrix.copy(biasMatrix);
    texMatrix.multiply(reflCam.projectionMatrix);
    texMatrix.multiply(reflCam.matrixWorldInverse);

    floorMesh.visible = false;
    beamGlowMesh.visible = false;
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, reflCam);
    floorMesh.visible = true;
    beamGlowMesh.visible = true;
  }

  /* ---------- 11. Animation & Render Loop ---------- */
  let rafId = 0;
  let running = true;
  let lastT = performance.now();
  const startT = lastT;

  function update(now) {
    const t = (now - startT) / 1000;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    timeU.value = t;
    beamGlowMat.uniforms.uTime.value = t;
    floorMat.uniforms.uTime.value = t;

    const tx = pointerActive ? pointer.x : 0;
    const ty = pointerActive ? pointer.y : 0;
    smoothPtr.x += (tx - smoothPtr.x) * 0.055;
    smoothPtr.y += (ty - smoothPtr.y) * 0.055;
    mouseActiveSmooth += ((pointerActive ? 1 : 0) - mouseActiveSmooth) * 0.08;
    mouseActiveU.value = mouseActiveSmooth;
    mouseWorldU.value.set(
      (smoothPtr.x * halfW) / stage.scale.x,
      (smoothPtr.y * halfH) / stage.scale.y
    );

    if (!reduceMotion) {
      stage.rotation.x = BASE_TILT_X - smoothPtr.y * 0.025;
      stage.rotation.y = smoothPtr.x * 0.035;
    }

    // 3D Portal-Opening & Emerging-Suits Intro Choreography
    let portalBurstActive = false;
    if (introActive && introStarted) {
      introElapsed += dt;
      portalBurstActive = true;
      const pCam = easeOutCubic(seg(introElapsed, 0.0, 1.35));
      camera.position.z = 13.8 + (10.6 - 13.8) * pCam;

      const pBeam = easeOutCubic(seg(introElapsed, 0.05, 0.85));
      beamGlowMat.uniforms.uIntro.value = pBeam;
      floorMat.uniforms.uIntro.value = pBeam;

      const pVort = easeOutBack(seg(introElapsed, 0.08, 0.82));
      if (vortexMesh) {
        vortexMesh.scale.setScalar(Math.max(0.001, pVort));
        vortexMesh.rotation.y = t * 0.14 + (1 - easeOutQuint(seg(introElapsed, 0.08, 1.1))) * 3.8;
      }

      const pMain = easeOutBack(seg(introElapsed, 0.18, 0.88));
      const pTechA = easeOutBack(seg(introElapsed, 0.28, 0.98));
      const pTechB = easeOutBack(seg(introElapsed, 0.36, 1.08));
      const pRet = easeOutBack(seg(introElapsed, 0.44, 1.15));
      const pLas = easeOutQuint(seg(introElapsed, 0.22, 0.95));
      const pShards = easeOutCubic(seg(introElapsed, 0.45, 1.35));
      if (portalMain) portalMain.scale.setScalar(Math.max(0.001, pMain));
      if (techA) {
        techA.scale.setScalar(Math.max(0.001, pTechA));
        techA.rotation.y = -t * 0.05 - (1 - easeOutQuint(seg(introElapsed, 0.28, 1.25))) * 1.9;
      }
      if (techB) {
        techB.scale.setScalar(Math.max(0.001, pTechB));
        techB.rotation.y = t * 0.035 + (1 - easeOutQuint(seg(introElapsed, 0.36, 1.3))) * 1.5;
      }
      if (reticleL) reticleL.scale.setScalar(Math.max(0.001, 0.72 * pRet));
      if (reticleR) reticleR.scale.setScalar(Math.max(0.001, 0.72 * pRet));
      if (lasersGrp) lasersGrp.scale.setScalar(Math.max(0.001, pLas));
      if (shardsGrp) shardsGrp.scale.setScalar(Math.max(0.001, pShards));

      const flare = 1.0 - easeOutCubic(seg(introElapsed, 0.1, 1.4));
      rimRed.intensity = 8.5 + flare * 18.0 + 1.5 * Math.sin(t * 1.8);

      if (introElapsed >= INTRO_DURATION) {
        finishIntro();
      }
    } else if (!reduceMotion) {
      if (vortexMesh) vortexMesh.rotation.y = t * 0.14;
      if (techA) techA.rotation.y = -t * 0.05;
      if (techB) techB.rotation.y = t * 0.035;
      if (reticleL) reticleL.rotation.y = t * 0.14;
      if (reticleR) reticleR.rotation.y = -t * 0.12;
      if (shardsGrp) shardsGrp.position.z = -Math.sin(t * 0.45) * 0.05;
      rimRed.intensity = 8.5 + 1.5 * Math.sin(t * 1.8);
    }

    // Raycast hover over the 4 sculpted suits + track exact reflection glow spot
    for (const s of suitObjects) s.target = 0;
    hoverGlowTarget = 0;
    if (!portalBurstActive && !isGrabbing && pointerActive && rayTargets.length) {
      stage.updateMatrixWorld(true);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rayTargets, false);
      if (hits.length) {
        const idx = hits[0].object.userData.suitIdx;
        const hit = suitObjects.find((x) => x.idx === idx);
        if (hit) {
          hit.target = 1;
          hoverGlowTarget = 1;
          hoverLightTargetPos.copy(hits[0].point);
          hoverLightTargetPos.z += 1.65;
          // Cool white-silver sheen for Spade/Club, warm ruby-peach for Heart/Diamond
          const isRed = hit.name === "Suit_Heart" || hit.name === "Suit_Diamond";
          hoverColorTarget.setHex(isRed ? 0xffcfc2 : 0xeef4ff);
        }
      }
    }

    // Smoothly glide & fade the hella-soft diffused reflection sheen across the hovered symbol
    hoverGlowLevel += (hoverGlowTarget - hoverGlowLevel) * 0.1;
    if (hoverGlowTarget > 0.5) {
      hoverLight.position.lerp(hoverLightTargetPos, 0.2);
      hoverLight.color.lerp(hoverColorTarget, 0.18);
    }
    hoverLight.intensity = hoverGlowLevel * 2.2;
    if (isSoloMode) {
      document.body.classList.toggle("is-suit-over", hoverGlowTarget > 0.5 && !isGrabbing);
    }

    if (isSoloMode) {
      // Keep full portal animating behind the centered grabbable challenge suit
      if (!isGrabbing) {
        grabRotY += grabVelY;
        grabRotX += grabVelX;
        grabVelY *= 0.93;
        grabVelX *= 0.93;
        if (!reduceMotion && Math.abs(grabVelY) < 0.0005 && Math.abs(grabVelX) < 0.0005) {
          grabRotY += dt * 0.14;
        }
      }
      if (grabPivot) {
        const bob = reduceMotion ? 0 : Math.sin(t * 0.9) * 0.04;
        grabPivot.position.y = 0.2 + bob;
        grabPivot.rotation.set(grabRotX, grabRotY, 0);
      }
      for (const s of suitObjects) {
        s.hover += (s.target - s.hover) * 0.12;
        const sc = 1 + s.hover * 0.06;
        s.node.scale.set(s.baseScale.x * sc, s.baseScale.y * sc, s.baseScale.z * sc);
      }
    } else for (const s of suitObjects) {
      s.hover += (s.target - s.hover) * 0.12;
      s.flash *= Math.pow(0.06, dt);
      if (s.flash < 0.005) s.flash = 0;

      if (portalBurstActive) {
        const t0 = 0.62 + s.idx * 0.16;
        const t1 = t0 + 0.85;
        const raw = seg(introElapsed, t0, t1);
        const ePos = easeOutQuint(raw);
        const ePop = easeOutBack(raw);

        if (raw > 0.22 && !suitBursted[s.idx]) {
          suitBursted[s.idx] = true;
          spawnBurst(s.basePos.x * 0.35, -s.basePos.z * 0.35 + 0.1, 0.2, 18);
        }

        s.node.position.set(
          s.basePos.x * ePos,
          -1.9 + (s.basePos.y + 1.9) * ePos,
          -0.2 + (s.basePos.z + 0.2) * ePos
        );
        const spin = (1 - easeOutQuint(raw)) * Math.PI * (s.idx % 2 === 0 ? 1 : -1);
        s.node.rotation.set(s.baseRot.x, s.baseRot.y, s.baseRot.z + spin);
        const sc = Math.max(0.001, ePop);
        s.node.scale.set(s.baseScale.x * sc, s.baseScale.y * sc, s.baseScale.z * sc);

        for (const m of s.mats) {
          m.mat.emissiveIntensity = m.baseEm + (1 - raw) * 2.0;
        }
      } else {
        const bob = reduceMotion ? 0 : Math.sin(t * 0.9 + s.idx * 1.5) * 0.035;
        s.node.position.set(
          s.basePos.x,
          s.basePos.y + s.hover * 0.26 + s.flash * 0.14,
          s.basePos.z - bob
        );
        s.node.rotation.set(
          s.baseRot.x - smoothPtr.y * 0.04,
          s.baseRot.y,
          s.baseRot.z - smoothPtr.x * 0.06
        );
        const sc = 1 + s.hover * 0.12 + s.flash * 0.06;
        s.node.scale.set(s.baseScale.x * sc, s.baseScale.y * sc, s.baseScale.z * sc);

        for (const m of s.mats) {
          m.mat.emissiveIntensity = m.baseEm + s.hover * 0.85 + s.flash * 1.5;
        }
      }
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

    // 1. Render real-time planar floor reflection pass
    renderPlanarReflection();

    // 2. Render crisp main scene directly to screen (native MSAA antialiasing)
    renderer.setRenderTarget(null);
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
