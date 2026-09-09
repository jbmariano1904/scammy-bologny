import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";

type Ember = { x: number; y: number; r: number; s: number; o: number; ph: number };

function useEmbers(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 1;
    let height = 1;
    let embers: Ember[] = [];

    function size() {
      const rect = canvas!.getBoundingClientRect();
      width = canvas!.width = Math.max(1, rect.width);
      height = canvas!.height = Math.max(1, rect.height);
      embers = Array.from({ length: Math.min(130, Math.round(width / 14)) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.8 + 0.4,
        s: Math.random() * 0.32 + 0.07,
        o: Math.random() * 0.6 + 0.25,
        ph: Math.random() * 6.28,
      }));
    }
    size();
    const resizeObserver = new ResizeObserver(size);
    resizeObserver.observe(canvas);

    let t = 0;
    let rafId = 0;
    function frame() {
      rafId = requestAnimationFrame(frame);
      t += 0.016;
      ctx!.clearRect(0, 0, width, height);
      for (const p of embers) {
        if (!reduced) {
          p.y -= p.s;
          if (p.y < -6) {
            p.y = height + 6;
            p.x = Math.random() * width;
          }
        }
        const tw = 0.6 + 0.4 * Math.sin(t * 1.3 + p.ph);
        const glow = ctx!.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 7);
        glow.addColorStop(0, `rgba(255,120,80,${p.o * tw})`);
        glow.addColorStop(1, "rgba(255,58,30,0)");
        ctx!.fillStyle = glow;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r * 7, 0, 6.283);
        ctx!.fill();
        ctx!.fillStyle = `rgba(255,230,220,${p.o * tw * 0.85})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r * 0.5, 0, 6.283);
        ctx!.fill();
      }
    }
    frame();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [canvasRef]);
}

export function VaultClosingBlock() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEmbers(canvasRef);

  return (
    <div className="relative z-[16] bg-[#040304] px-6 pb-[130px] md:px-10">
      <div className="scan-line relative mx-auto max-w-[1400px] overflow-hidden rounded-[10px] border border-white/[0.12] bg-gradient-to-b from-white/[0.035] via-[rgba(4,3,4,.6)] to-[#040304] px-6 py-20 text-center md:px-12 md:py-[120px]">
        <div
          className="grid-bg pointer-events-none absolute inset-0 opacity-30"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(oklch(0.15 0.1 25 / 0.35), transparent 70%)",
          }}
          aria-hidden="true"
        />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        <div
          className="pointer-events-none absolute left-1/2 top-[38%] h-[130%] w-[85%] -translate-x-1/2 -translate-y-1/2 blur-[30px]"
          style={{
            background: "radial-gradient(46% 42% at 50% 50%, rgba(255,70,40,.38), transparent 72%)",
            mixBlendMode: "screen",
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: "inset 0 0 140px 40px rgba(4,3,4,.85)" }}
          aria-hidden="true"
        />
        <span className="landing-vault-corner tl" />
        <span className="landing-vault-corner tr" />
        <span className="landing-vault-corner bl" />
        <span className="landing-vault-corner br" />

        <div className="relative z-[4]">
          <div className="mb-[22px] flex items-center justify-center gap-3">
            <i className="h-px w-[26px] bg-[#ff2d1a] shadow-[0_0_8px_rgba(255,45,26,.6)]" />
            <span className="font-landing-mono text-[9.5px] uppercase tracking-[0.4em] text-[#a49a9b]">
              Private viewing
            </span>
            <i className="h-px w-[26px] bg-[#ff2d1a] shadow-[0_0_8px_rgba(255,45,26,.6)]" />
          </div>

          <h3
            className="landing-neon-text font-landing-heading font-extrabold uppercase"
            style={{
              fontSize: "clamp(40px,6.4vw,104px)",
              lineHeight: 1,
              letterSpacing: "-.05em",
            }}
          >
            The Vault
          </h3>

          <p className="font-landing-body mx-auto mt-6 max-w-[50ch] text-[14.5px] leading-[1.85] text-[#c9c0c1]">
            The top pieces of the collection, presented one at a time. Some are for sale. Others
            never leave.
          </p>

          <Link
            to="/vault"
            className="font-landing-body mt-9 inline-flex items-center gap-2.5 rounded-full border border-white/[0.12] bg-[rgba(9,7,8,.9)] px-[34px] py-4 text-[12.5px] text-foreground no-underline backdrop-blur-md transition-all duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:-translate-y-0.5 hover:border-[rgba(255,45,26,.65)] hover:shadow-[0_0_34px_rgba(255,45,26,.32)]"
          >
            Open the vault <span className="text-neon">↗</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
