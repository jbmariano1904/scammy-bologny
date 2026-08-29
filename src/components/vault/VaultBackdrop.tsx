import { useEffect, useRef } from "react";

const GRAIN_BACKGROUND =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

type Blob = {
  baseX: number;
  baseY: number;
  radius: number;
  color: string;
  speed: number;
  phase: number;
};

const BLOBS: Blob[] = [
  { baseX: 0.22, baseY: 0.3, radius: 0.28, color: "25 0.16 0.5", speed: 0.00011, phase: 0 },
  { baseX: 0.75, baseY: 0.22, radius: 0.24, color: "45 0.16 0.55", speed: 0.00014, phase: 2.1 },
  { baseX: 0.3, baseY: 0.78, radius: 0.3, color: "15 0.18 0.42", speed: 0.00009, phase: 4.2 },
  { baseX: 0.72, baseY: 0.8, radius: 0.26, color: "35 0.15 0.5", speed: 0.00013, phase: 6.1 },
];

export function VaultBackdrop({
  playerName,
  category,
}: {
  playerName: string | null;
  category: string | null;
}) {
  const isBenfica = category === "benfica";
  const eagleRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = eagleRef.current;
    if (!el) return;
    el.style.transform = "translate(-50%, -50%)";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const onMove = (event: MouseEvent) => {
      const nx = (event.clientX / window.innerWidth - 0.5) * 2;
      const ny = (event.clientY / window.innerHeight - 0.5) * 2;
      el.style.transform = `translate(calc(-50% + ${nx * 10}px), calc(-50% + ${ny * 10}px))`;
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = canvas.width = bounds.width;
      height = canvas.height = bounds.height;
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      for (const blob of BLOBS) {
        const x = (blob.baseX + Math.sin(t * blob.speed + blob.phase) * 0.05) * width;
        const y = (blob.baseY + Math.cos(t * blob.speed * 0.8 + blob.phase) * 0.05) * height;
        const radius = blob.radius * Math.max(width, height);
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `oklch(${blob.color} / 0.55)`);
        gradient.addColorStop(1, `oklch(${blob.color} / 0)`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    let frame = 0;
    if (reducedMotion) {
      draw(0);
    } else {
      const loop = (t: number) => {
        draw(t);
        frame = window.requestAnimationFrame(loop);
      };
      frame = window.requestAnimationFrame(loop);
    }

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(56% 40% at 50% 4%, rgba(255,120,74,.30), transparent 68%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(70% 52% at 50% 106%, rgba(150,16,20,.55), transparent 72%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(180deg, #4d0f12 0%, #2a080b 48%, #150406 100%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ opacity: 0.4 }} />
      {/* brilho ambiente: fica sempre, independente da categoria — a crista é que é condicional */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          width: "min(46vh, 56vw)",
          height: "min(46vh, 56vw)",
          background: "radial-gradient(closest-side, rgba(255,90,50,.16), transparent 72%)",
        }}
      />
      <img
        ref={eagleRef}
        src="/brand/benfica.png"
        alt=""
        className="absolute left-1/2 top-1/2 transition-opacity duration-700"
        style={{
          width: "min(50vh, 62vw)",
          opacity: isBenfica ? 0.12 : 0,
          filter: "drop-shadow(0 0 60px rgba(255,90,50,.45))",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <span
          className="display-font whitespace-nowrap font-black uppercase text-white/[.085] transition-opacity duration-700"
          style={{ fontSize: "min(13vw, 150px)", lineHeight: 0.88 }}
        >
          {playerName ?? ""}
        </span>
      </div>
      <div
        className="absolute inset-0"
        style={{ boxShadow: "inset 0 0 190px 58px rgba(15,3,5,.72)" }}
      />
      <div
        className="absolute inset-0"
        style={{ opacity: 0.045, backgroundImage: GRAIN_BACKGROUND, backgroundSize: "180px 180px" }}
      />
    </div>
  );
}
