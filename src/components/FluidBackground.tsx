import { useEffect, useRef } from "react";
import * as THREE from "three";
import { BRAND_TINT, getFluidAccentTarget } from "@/lib/fluidAccent";

/*
 * This vertex + fragment shader pair is a literal, unedited port of the "Fluido lento" mode
 * (mode 10, M<1.5 branch) from entrega/prototipos/11-fundos-comparacao.html. Do not rewrite it
 * from the design spec's prose description — if the prototype ever changes, re-copy its GLSL
 * source verbatim rather than hand-adjusting values here.
 */
const VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec2 R;
  uniform float T;
  uniform vec3 uTint;

  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.05;a*=.5;}return v;}

  void main(){
   vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
   float v=0.0; vec3 tint=vec3(1.0,0.42,0.24);
   float mask=smoothstep(1.55,.02,length(uv*vec2(.8,1.1)));

   float t=T*.008; vec2 p=uv*0.85;
   vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(3.1,2.4-t)));
   vec2 r=vec2(fbm(p+3.6*q+vec2(2.1,5.3)+t*.2),fbm(p+3.6*q+vec2(7.4,1.6)-t*.16));
   v=pow(clamp(fbm(p+3.8*r)*1.28,0.,1.),2.8)*mask;
   tint=uTint;

   vec3 c=vec3(.30,.045,.035)*v + tint*pow(v,3.2)*.55;
   gl_FragColor=vec4(c, min(.92, v*1.5));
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

    // Half resolution, stretched to the full screen by CSS: the fluid is soft and shown at 30%
    // opacity, so the lost pixels don't show — and the shader runs on a quarter of them.
    renderer.setPixelRatio(0.5);
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uniforms = {
      T: { value: 0 },
      R: { value: new THREE.Vector2(1, 1) },
      uTint: { value: new THREE.Vector3(...BRAND_TINT) },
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
      renderer.setSize(window.innerWidth, window.innerHeight);
      // R must be the canvas's actual drawing-buffer size in device pixels (same as the
      // prototype's cv.width/cv.height), not the CSS size — gl_FragCoord is in that space.
      uniforms.R.value.set(renderer.domElement.width, renderer.domElement.height);
    }
    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    let running = false;
    const start = performance.now();

    // The motion is very slow (T * .008), so drawing every other frame (~30 fps) looks the same.
    let skip = false;

    function frame(now: number) {
      if (running) rafId = requestAnimationFrame(frame);

      // Phase 5: the ambient tint eases toward whatever a TCG card page requested — 3.5% of the
      // remaining distance per frame, never a hard cut. Defaults back to BRAND_TINT (the same
      // literal value the prototype hardcodes) the moment no page is setting a target.
      const [tr, tg, tb] = getFluidAccentTarget();
      const tint = uniforms.uTint.value;
      tint.x += (tr - tint.x) * 0.035;
      tint.y += (tg - tint.y) * 0.035;
      tint.z += (tb - tint.z) * 0.035;
      skip = !skip;
      if (skip) return;
      // T is in seconds, matching the prototype's (performance.now() - t0) / 1000.
      uniforms.T.value = (now - start) / 1000;
      renderer.render(scene, camera);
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
      geometry.dispose();
      material.dispose();
      // forceContextLoss before dispose: dispose alone frees Three's own objects but can leave
      // the GL context alive until GC. Browsers cap simultaneous contexts, and the homepage has
      // its own scene, so the context is handed back explicitly on every route change out.
      renderer.forceContextLoss();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-background fluid-bg-fallback opacity-[0.30]"
    />
  );
}
