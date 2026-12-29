/* Borderland Protocol — Interactive Blender 3D Scene (.glb) in Three.js.
   Loads /static/models/borderland_scene.glb (built in Blender 5.2.3 LTS with
   multi-tiered beveled recessed suits, packed PBR brushed-metal + crack maps,
   swirling vortex disc, concentric HUD rings/ticks, dual sub-reticles, razor
   diagonal lasers, and floating debris shards — zero bottom text).

   Framed at a subtle 15° horizontal tilt (rotateX = -15°) with live cursor
   3D parallax, independent 3D animation per element, raycast hover spin +
   emissive crack ignition, click 360° spin impulse, and ambient embers. */

import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";

(function () {
  const canvas = document.getElementById("fx3d");
  if (!canvas) return;

  const GLB_URL = canvas.dataset.glb || "/static/models/borderland_scene.glb";
  // Face straight at the screen (no upward tilt)
  const BASE_TILT_X = 0;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    return;
  }

  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.innerWidth < 760;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0.15, 10.6);

  /* ---------- Procedural studio environment map for crisp chrome reflections ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x080203);
  const panelGeo = new THREE.PlaneGeometry(8, 8);
  const addEnvPanel = (pos, color, lookAt = [0, 0, 0], scale = [1, 1, 1]) => {
    const m = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.scale.set(...scale);
    m.lookAt(...lookAt);
    envScene.add(m);
  };
  // Bright overhead silver key + crimson portal bounce + cool side fill
  addEnvPanel([4, 7, 6], 0xfff0e6, [0, 0, 0], [1.4, 0.8, 1]);
  addEnvPanel([0, 0.5, -5], 0xff2a18, [0, 0, 0], [1.8, 1.8, 1]);
  addEnvPanel([-6, -1, 5], 0x8ea0cc, [0, 0, 0], [1.2, 1.0, 1]);
  addEnvPanel([0, -7, 4], 0xaa1a14, [0, 0, 0], [1.6, 0.6, 1]);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  /* ---------- Lighting rig matching Blender scene ---------- */
  const ambient = new THREE.AmbientLight(0x3a1012, 1.1);
  scene.add(ambient);
  const keyLight = new THREE.DirectionalLight(0xfff0e8, 2.4);
  keyLight.position.set(4, 6, 7);
  scene.add(keyLight);
  const rimRed = new THREE.PointLight(0xff2414, 9, 22, 1.6);
  rimRed.position.set(0, 0.3, 1.4);
  scene.add(rimRed);
  const coolFill = new THREE.DirectionalLight(0x9fb4df, 1.1);
  coolFill.position.set(-5, -2, 5);
  scene.add(coolFill);

  const stage = new THREE.Group();
  stage.rotation.x = BASE_TILT_X;
  scene.add(stage);

  /* ---------- Full-screen crimson beam glow spanning edge-to-edge ---------- */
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

        // Wide radiant portal glow filling full widescreen monitor (dimmed for clean UI contrast)
        float r = length(p - vec2(0.0, 0.05));
        float wideAura = exp(-r * r * 0.55) * 0.12 * pulse;

        // Soft full-screen diagonal crimson laser glow halos matching Blender beams
        float b1 = beamLine(p - vec2(0.0, 0.06), -0.52, 24.0) * 0.10;
        float b2 = beamLine(p - vec2(0.0, 0.06),  0.52, 24.0) * 0.10;
        float b3 = beamLine(p - vec2(0.0, 0.06), -0.82, 32.0) * 0.075;
        float b4 = beamLine(p - vec2(0.0, 0.06),  0.82, 32.0) * 0.075;
        float b5 = beamLine(p - vec2(0.0, 0.0),  -0.06, 40.0) * 0.06;
        // Thin subtle hot cores reaching full viewport corners
        float c1 = beamLine(p - vec2(0.0, 0.06), -0.52, 1100.0) * 0.14;
        float c2 = beamLine(p - vec2(0.0, 0.06),  0.52, 1100.0) * 0.14;
        float c3 = beamLine(p - vec2(0.0, 0.06), -0.82, 1200.0) * 0.10;
        float c4 = beamLine(p - vec2(0.0, 0.06),  0.82, 1200.0) * 0.10;

        float halo = wideAura + (b1 + b2 + b3 + b4 + b5) * pulse;
        float core = (c1 + c2 + c3 + c4) * pulse;
        vec3 col = vec3(0.82, 0.06, 0.04) * halo + vec3(0.95, 0.42, 0.28) * core;
        gl_FragColor = vec4(col * uIntro, clamp((halo + core) * uIntro, 0.0, 0.65));
      }
    `,
  });
  const beamGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beamGlowMat);
  beamGlowMesh.frustumCulled = false;
  beamGlowMesh.renderOrder = -10;
  scene.add(beamGlowMesh);

  /* ---------- Ambient swirling embers across viewport ---------- */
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
      uDpr: { value: renderer.getPixelRatio() },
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
        vFade = (0.35 + 0.45 * sin(uTime * 1.5 + aSeed * 41.0)) * 0.68;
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

  /* ---------- Load Blender GLB ---------- */
  const suitObjects = [];
  const rayTargets = [];
  let vortexMesh = null;
  let techA = null;
  let techB = null;
  let reticleL = null;
  let reticleR = null;
  let shardsGrp = null;
  let lasersGrp = null;
  let glbRoot = null;
  let portalMain = null;
  const SUIT_NAMES = ["Suit_Spade", "Suit_Heart", "Suit_Diamond", "Suit_Club"];
  const SUIT_SPIN_DIR = { Suit_Spade: 1, Suit_Heart: -1, Suit_Diamond: -1, Suit_Club: 1 };

  /* ---------- 3D Portal-Opening Intro State (runs on every /dashboard visit) ---------- */
  const isDashIntro = document.body.dataset.page === "dashboard" && !reduceMotion;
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
    camera.position.z = 10.6;
  }

  if (isDashIntro) {
    beamGlowMat.uniforms.uIntro.value = 0;
    document.body.classList.add("intro-playing");
    skipHintEl = document.createElement("div");
    skipHintEl.className = "intro-skip-hint";
    skipHintEl.textContent = "CLICK OR PRESS ENTER TO SKIP";
    document.body.appendChild(skipHintEl);
    // Safety fallback in case GLB loads slowly
    setTimeout(() => { if (!introStarted) finishIntro(); }, 3500);
  }

  const loader = new GLTFLoader();
  loader.load(
    GLB_URL,
    (gltf) => {
      glbRoot = gltf.scene;
      // Blender exports Z-up -> Y-up by rotating -90° around X, which leaves the
      // front XY scene lying flat facing straight UP (+Y). Rotating +90° around X
      // restores exact (right=X, up=Y, toward-camera=Z) facing straight at the screen!
      glbRoot.rotation.x = Math.PI / 2;
      stage.add(glbRoot);

      // Polish materials for real-time WebGL look (additive vortex/lasers, crisp metallic suits)
      glbRoot.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.name && m.name.includes("Vortex")) {
              m.transparent = true;
              m.opacity = 0.72;
              m.depthWrite = false;
              m.blending = THREE.AdditiveBlending;
              m.emissiveIntensity = 0.72;
            } else if (m.name && m.name.includes("Laser_Glow")) {
              m.transparent = true;
              m.opacity = 0.18;
              m.depthWrite = false;
              m.blending = THREE.AdditiveBlending;
              m.emissiveIntensity = 0.68;
            } else if (m.name && m.name.includes("Laser_Core")) {
              m.transparent = true;
              m.opacity = 0.62;
              m.emissiveIntensity = 0.95;
            } else if (m.name && m.name.includes("Portal_")) {
              m.emissiveIntensity = m.name.includes("Core") ? 0.95 : 0.68;
            } else if (m.name && m.name.includes("Mat_Suit_")) {
              m.envMapIntensity = 1.65;
              m.emissiveIntensity = 1.1;
            } else if (m.name && m.name.includes("Mat_Rim_")) {
              m.envMapIntensity = 1.75;
            } else if (m.name && m.name.includes("Seam")) {
              m.emissiveIntensity = 1.25;
            }
          });
        }
      });

      // Grab named animation pivots exported by Blender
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
        // Start closed inside dark void for crisp frame-1 reveal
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
        // vortexMesh is at glb (0, -0.55, -0.20) -> stage (0, +0.20, -0.55)
        core.position.set(vortexMesh.position.x, -vortexMesh.position.z, vortexMesh.position.y + 0.05);
        core.renderOrder = 2;
        stage.add(core);
      }

      SUIT_NAMES.forEach((name, idx) => {
        const node = glbRoot.getObjectByName(name);
        if (!node) return;
        const baseMats = [];
        node.traverse((child) => {
          if (child.isMesh) {
            child.userData.suitIdx = idx;
            rayTargets.push(child);
            const ms = Array.isArray(child.material) ? child.material : [child.material];
            ms.forEach((m) => {
              if (m.name && m.name.includes("Mat_Suit_")) {
                // Clone per suit so hover/flash glow stays strictly on that suit
                const cloned = m.clone();
                child.material = cloned;
                baseMats.push({ mat: cloned, baseEm: cloned.emissiveIntensity || 1.8 });
              }
            });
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
          spinAngle: 0,
          spinVel: 0,
          hover: 0,
          target: 0,
          flash: 0,
          mats: baseMats,
        });
      });

      /* GLB loaded cleanly */
    },
    undefined,
    (err) => {
      console.error("Failed to load borderland_scene.glb:", err);
    }
  );

  /* ---------- Responsive viewport fit ---------- */
  let halfW = 5;
  let halfH = 3;
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    pMat.uniforms.uDpr.value = renderer.getPixelRatio();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    beamGlowMat.uniforms.uAspect.value = camera.aspect;
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
    const fit = Math.max(0.68, Math.min(1.18, Math.min(halfW / 4.2, halfH / 2.75)));
    stage.scale.setScalar(fit);
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- Pointer + click raycasting ---------- */
  const pointer = new THREE.Vector2(0, 0);
  const smoothPtr = new THREE.Vector2(0, 0);
  let pointerActive = false;
  let mouseActiveSmooth = 0;
  const raycaster = new THREE.Raycaster();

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

  window.addEventListener(
    "pointerdown",
    (ev) => {
      if (introActive) {
        finishIntro();
        return;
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

  /* ---------- Animation loop ---------- */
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

    // Face straight at screen with only a very subtle cursor parallax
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

      // Full-screen beams ignite outward quickly
      const pBeam = easeOutCubic(seg(introElapsed, 0.05, 0.85));
      beamGlowMat.uniforms.uIntro.value = pBeam;

      // Vortex blooms open from pinpoint void with rapid spin-down
      const pVort = easeOutBack(seg(introElapsed, 0.08, 0.82));
      if (vortexMesh) {
        vortexMesh.scale.setScalar(Math.max(0.001, pVort));
        vortexMesh.rotation.y = t * 0.14 + (1 - easeOutQuint(seg(introElapsed, 0.08, 1.1))) * 3.8;
      }

      // Concentric HUD rings & dual sub-reticles snap open sequentially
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

      // Intense opening rim flare tapering gently into calm resting glow
      const flare = 1.0 - easeOutCubic(seg(introElapsed, 0.1, 1.4));
      rimRed.intensity = 8.5 + flare * 20.0 + 1.5 * Math.sin(t * 1.8);

      if (introElapsed >= INTRO_DURATION) {
        finishIntro();
      }
    } else if (!reduceMotion) {
      // Calm ambient motion on portal layers (inside glbRoot, camera-facing spin axis is Y)
      if (vortexMesh) vortexMesh.rotation.y = t * 0.14;
      if (techA) techA.rotation.y = -t * 0.05;
      if (techB) techB.rotation.y = t * 0.035;
      if (reticleL) reticleL.rotation.y = t * 0.14;
      if (reticleR) reticleR.rotation.y = -t * 0.12;
      if (shardsGrp) {
        shardsGrp.position.z = -Math.sin(t * 0.45) * 0.05;
      }
      rimRed.intensity = 8.5 + 1.5 * Math.sin(t * 1.8);
    }

    // Raycast hover over the 4 sculpted suits (active after intro completes)
    for (const s of suitObjects) s.target = 0;
    if (!portalBurstActive && pointerActive && rayTargets.length) {
      stage.updateMatrixWorld(true);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rayTargets, false);
      if (hits.length) {
        const idx = hits[0].object.userData.suitIdx;
        const hit = suitObjects.find((x) => x.idx === idx);
        if (hit) hit.target = 1;
      }
    }

    // Suits emerge dramatically out of the portal during intro, then sit poised facing screen
    for (const s of suitObjects) {
      s.hover += (s.target - s.hover) * 0.12;
      s.flash *= Math.pow(0.06, dt);
      if (s.flash < 0.005) s.flash = 0;

      if (portalBurstActive) {
        const t0 = 0.62 + s.idx * 0.16;
        const t1 = t0 + 0.85;
        const raw = seg(introElapsed, t0, t1);
        const ePos = easeOutQuint(raw);
        const ePop = easeOutBack(raw);

        // Fire spark burst as each 3D suit clears the portal rim
        if (raw > 0.22 && !suitBursted[s.idx]) {
          suitBursted[s.idx] = true;
          spawnBurst(s.basePos.x * 0.35, -s.basePos.z * 0.35 + 0.1, 0.2, 18);
        }

        // Start deep inside portal hole glb(0, -1.9, -0.20) -> fly out to exact station
        const sx = 0 + (s.basePos.x - 0) * ePos;
        const sy = -1.9 + (s.basePos.y - (-1.9)) * ePos;
        const sz = -0.2 + (s.basePos.z - (-0.2)) * ePos;
        s.node.position.set(sx, sy, sz);

        // Sleek one-shot hero spin settling straight facing the camera
        const spin = (1 - easeOutQuint(raw)) * Math.PI * (s.idx % 2 === 0 ? 1 : -1);
        s.node.rotation.set(s.baseRot.x, s.baseRot.y, s.baseRot.z + spin);

        const sc = Math.max(0.001, ePop);
        s.node.scale.set(s.baseScale.x * sc, s.baseScale.y * sc, s.baseScale.z * sc);

        for (const m of s.mats) {
          m.mat.emissiveIntensity = m.baseEm + (1 - raw) * 2.2;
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
          m.mat.emissiveIntensity = m.baseEm + s.hover * 0.9 + s.flash * 1.6;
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
