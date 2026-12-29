/* Unified 3D Arena Background Entry Point.
   Loads the 30-degree horizontally tilted crimson vortex portal scene with
   concentric HUD rings, diagonal laser beams, and cracked metallic suits
   across every page of the platform. Pure Three.js + raw shaders. */
import * as THREE from "./vendor/three.module.min.js";
import { initPortalScene } from "./fx3d_dashboard.js";

(function () {
  const canvas = document.getElementById("fx3d");
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    return; // No WebGL: CSS 30-degree tilted portal fallback remains visible.
  }

  initPortalScene(THREE, renderer, canvas);
})();
