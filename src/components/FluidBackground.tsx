import { useEffect, useRef } from "react";

/**
 * Single WebGL instance for the whole app, mounted once at the root (see __root.tsx) — never
 * inside PageShell, which remounts on every route change and would tear down/rebuild the
 * WebGL context on each navigation.
 *
 * The WebGL part (and three.js with it) is a separate chunk, loaded once the browser is idle
 * after the first render; until then the `fluid-bg-fallback` gradient shows on its own.
 */
export function FluidBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const load = () =>
      import("./fluidScene").then(({ mountFluid }) => {
        if (!cancelled) cleanup = mountFluid(container);
      });
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(load, { timeout: 2000 })
      : window.setTimeout(load, 200);

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cleanup?.();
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
