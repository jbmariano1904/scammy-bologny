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

export function VaultBackdrop({ playerName }: { playerName: string | null }) {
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
      el.style.transform = `translate(calc(-50% + ${nx * 14}px), calc(-50% + ${ny * 10}px))`;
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
          background:
            "radial-gradient(ellipse 70% 45% at 50% -10%, oklch(0.55 0.18 45 / 0.22), transparent 60%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 120%, oklch(0.25 0.15 25 / 0.35), transparent 65%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(180deg, oklch(0.16 0.09 20), oklch(0.05 0.01 20) 70%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ opacity: 0.4 }} />
      <img
        ref={eagleRef}
        src="/brand/benfica.png"
        alt=""
        className="absolute left-1/2 top-1/2"
        style={{
          width: "min(50vh, 62vw)",
          opacity: 0.12,
          filter: "drop-shadow(0 0 60px oklch(0.55 0.2 35 / 0.4))",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <span
          className="display-font whitespace-nowrap font-black uppercase text-white/[.085] transition-opacity duration-700"
          style={{ fontSize: "min(26vw, 460px)", letterSpacing: "-0.02em" }}
        >
          {playerName ?? ""}
        </span>
      </div>
      <div
        className="absolute inset-0"
        style={{ boxShadow: "inset 0 0 220px 70px oklch(0.03 0.01 20 / 0.85)" }}
      />
      <div
        className="absolute inset-0"
        style={{ opacity: 0.045, backgroundImage: GRAIN_BACKGROUND, backgroundSize: "180px 180px" }}
      />
    </div>
  );
}
