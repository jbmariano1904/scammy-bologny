import { useEffect, useRef } from "react";
import * as THREE from "three";

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.02;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    uv.x *= uResolution.x / uResolution.y;

    vec2 p = uv * 0.85;
    float slowTime = uTime * 0.008;
    p += vec2(slowTime, slowTime * 0.6);

    /* domain warping in three passes, each distorting the coordinates fed to the next */
    vec2 q = vec2(fbm(p), fbm(p + vec2(3.1, 2.4)));
    vec2 r = vec2(fbm(p + 3.6 * q), fbm(p + 3.6 * q + vec2(2.1, 5.3)));
    float f = fbm(p + 3.8 * r);

    float v = pow(clamp(f * 1.28, 0.0, 1.0), 2.8);
    float mask = smoothstep(1.55, 0.02, length(uv * vec2(0.8, 1.1)));

    vec3 color = vec3(0.30, 0.045, 0.035) * v + vec3(1.0, 0.30, 0.16) * pow(v, 3.2) * 0.55;
    float alpha = min(0.92, v * 1.5) * mask;

    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * Single WebGL instance for the whole app, mounted once at the root (see __root.tsx) — never
 * inside PageShell, which remounts on every route change and would tear down/rebuild the
 * WebGL context on each navigation.
 */
export function FluidBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.4));
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      transparent: true,
    });
    const geometry = new THREE.PlaneGeometry(2, 2);
    scene.add(new THREE.Mesh(geometry, material));

    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
    }
    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    let running = false;
    const start = performance.now();

    function frame(now: number) {
      uniforms.uTime.value = now - start;
      renderer.render(scene, camera);
      if (running) rafId = requestAnimationFrame(frame);
    }

    function play() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(frame);
    }
    function pause() {
      running = false;
      cancelAnimationFrame(rafId);
    }
    function onVisibility() {
      if (document.hidden) pause();
      else play();
    }
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) play();

    return () => {
      pause();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-background fluid-bg-fallback"
    />
  );
}
