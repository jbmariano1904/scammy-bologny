import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, BlendFunction } from "postprocessing";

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
  uniform vec2 uMouse;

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
    vec2 uv = vUv;
    uv.x *= uResolution.x / uResolution.y;

    vec2 p = uv * 2.4 + uMouse * 0.2;
    float slowTime = uTime * 0.045;

    /* domain warping: three fbm passes, each distorting the coordinates of the next */
    vec2 q = vec2(
      fbm(p + vec2(0.0, 0.0) + slowTime),
      fbm(p + vec2(5.2, 1.3) - slowTime * 0.8)
    );
    vec2 r = vec2(
      fbm(p + 4.0 * q + vec2(1.7, 9.2) + slowTime * 0.6),
      fbm(p + 4.0 * q + vec2(8.3, 2.8) - slowTime * 0.4)
    );
    float f = fbm(p + 4.0 * r);

    /* finer veins layer on top */
    float veins = fbm(p * 5.0 + r * 2.5 - slowTime * 1.4);
    veins = smoothstep(0.58, 0.78, veins);

    float t = clamp(f, 0.0, 1.0);

    vec3 c0 = vec3(0.015, 0.008, 0.012);
    vec3 c1 = vec3(0.30, 0.035, 0.05);
    vec3 c2 = vec3(0.78, 0.09, 0.05);
    vec3 c3 = vec3(0.96, 0.38, 0.06);
    vec3 c4 = vec3(1.0, 0.92, 0.78);

    vec3 color;
    if (t < 0.25) color = mix(c0, c1, t / 0.25);
    else if (t < 0.52) color = mix(c1, c2, (t - 0.25) / 0.27);
    else if (t < 0.78) color = mix(c2, c3, (t - 0.52) / 0.26);
    else color = mix(c3, c4, (t - 0.78) / 0.22);

    color += veins * vec3(1.0, 0.5, 0.22) * 0.3;

    /* left side stays contained so hero copy keeps contrast; brightness blooms toward the right */
    float leftContain = smoothstep(0.0, 1.05, vUv.x);
    color *= mix(0.55, 1.0, leftContain);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function HeroShader({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    container.appendChild(renderer.domElement);
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };

    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(
      new EffectPass(
        camera,
        new BloomEffect({
          blendFunction: BlendFunction.ADD,
          intensity: 1.4,
          luminanceThreshold: 0.55,
          luminanceSmoothing: 0.3,
          mipmapBlur: true,
        }),
      ),
    );

    function resize() {
      if (!container) return;
      const { width, height } = container.getBoundingClientRect();
      renderer.setSize(width, height);
      composer.setSize(width, height);
      uniforms.uResolution.value.set(width, height);
    }
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const mouseTarget = new THREE.Vector2(0, 0);
    const mouseSmoothed = new THREE.Vector2(0, 0);
    function onPointerMove(e: PointerEvent) {
      const rect = container!.getBoundingClientRect();
      mouseTarget.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseTarget.y = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (!reducedMotion) window.addEventListener("pointermove", onPointerMove);

    let rafId = 0;
    let start = performance.now();

    function frame(now: number) {
      uniforms.uTime.value = (now - start) / 1000;
      mouseSmoothed.x += (mouseTarget.x - mouseSmoothed.x) * 0.04;
      mouseSmoothed.y += (mouseTarget.y - mouseSmoothed.y) * 0.04;
      uniforms.uMouse.value.copy(mouseSmoothed);
      composer.render();
      rafId = requestAnimationFrame(frame);
    }

    if (reducedMotion) {
      composer.render();
    } else {
      rafId = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      composer.dispose();
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      container?.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
}
