import * as THREE from "three";
import type { WarpBackground } from "./types";

const FIELD_DEPTH = 280;
const FIELD_NEAR = 1.5;

const vertexShader = `
  attribute float aDepth;
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uDepth;
  uniform float uNear;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying vec2 vDirection;
  varying float vFade;

  void main() {
    float travel = mod(aDepth - uTime * uSpeed, uDepth);
    vec3 starPosition = position;
    starPosition.z = -(uNear + travel);

    vec4 viewPosition = modelViewMatrix * vec4(starPosition, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(
      aSize * (50.0 / max(-viewPosition.z, 1.0)) * 9.0 * uPixelRatio,
      1.2,
      8.0 * uPixelRatio
    );

    vColor = aColor;
    vDirection = normalize(starPosition.xy + vec2(0.0001));
    vFade = smoothstep(0.0, 8.0, travel);
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying vec2 vDirection;
  varying float vFade;

  void main() {
    vec2 point = gl_PointCoord - 0.5;
    vec2 perpendicular = vec2(-vDirection.y, vDirection.x);
    float along = dot(point, vDirection);
    float across = dot(point, perpendicular);
    float streak = exp(-across * across * 280.0)
      * (1.0 - smoothstep(-0.45, 0.5, along));
    float core = exp(-dot(point, point) * 55.0);
    float alpha = max(streak * 0.78, core * 0.62) * vFade;

    if (alpha < 0.015) {
      discard;
    }

    gl_FragColor = vec4(vColor, alpha);
  }
`;

function getStarCount(): number {
  const narrowScreen = window.matchMedia("(max-width: 600px)").matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (narrowScreen || (memory !== undefined && memory <= 4)) {
    return 420;
  }
  return 1100;
}

function fillStarPositions(
  positions: Float32Array,
  depths: Float32Array,
  count: number,
  aspect: number,
): void {
  const halfHeight = Math.tan(THREE.MathUtils.degToRad(70 / 2)) * FIELD_DEPTH;
  const halfWidth = halfHeight * aspect;

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    positions[offset] = (Math.random() * 2 - 1) * halfWidth;
    positions[offset + 1] = (Math.random() * 2 - 1) * halfHeight;
    positions[offset + 2] = 0;
    depths[index] = Math.random() * FIELD_DEPTH;
  }
}

export function createWarpBackground(
  canvas: HTMLCanvasElement,
  onContextLost: () => void,
): WarpBackground {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, FIELD_DEPTH + 8);
  const count = getStarCount();
  const positions = new Float32Array(count * 3);
  const depths = new Float32Array(count);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    const redStar = Math.random() < 0.1;
    const brightness = 0.48 + Math.random() * 0.52;
    colors[offset] = brightness;
    colors[offset + 1] = brightness * (redStar ? 0.35 : 0.9);
    colors[offset + 2] = brightness * (redStar ? 0.32 : 0.82);
    sizes[index] = 0.7 + Math.random() * 1.6;
  }

  fillStarPositions(positions, depths, count, window.innerWidth / window.innerHeight);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aDepth", new THREE.BufferAttribute(depths, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const uniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 18 },
    uDepth: { value: FIELD_DEPTH },
    uNear: { value: FIELD_NEAR },
    uPixelRatio: { value: pixelRatio },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  scene.add(new THREE.Points(geometry, material));

  const resize = (): void => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    fillStarPositions(positions, depths, count, camera.aspect);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aDepth.needsUpdate = true;
    renderer.setSize(width, height, false);
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  const renderFrame = (): void => {
    uniforms.uTime.value += Math.min(clock.getDelta(), 0.05);
    renderer.render(scene, camera);
  };
  const setAnimationState = (): void => {
    if (document.hidden || reducedMotion) {
      renderer.setAnimationLoop(null);
      if (reducedMotion && !document.hidden) {
        renderer.render(scene, camera);
      }
      return;
    }

    clock.start();
    renderer.setAnimationLoop(renderFrame);
  };
  const handleContextLost = (event: Event): void => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    onContextLost();
  };

  resize();
  canvas.addEventListener("webglcontextlost", handleContextLost);
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", setAnimationState);
  setAnimationState();

  return {
    setProgress(progress: number): void {
      uniforms.uSpeed.value = 18 + THREE.MathUtils.clamp(progress, 0, 1) * 14;
    },
    dispose(): void {
      renderer.setAnimationLoop(null);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", setAnimationState);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
