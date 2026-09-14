import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./Reveal";

type Ember = {
  x: number;
  y: number;
  vy: number;
  radius: number;
  baseOpacity: number;
  flickerPhase: number;
  flickerSpeed: number;
};

function EmberParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    const embers: Ember[] = [];
    const count = 46;

    function spawn(fromBottom: boolean): Ember {
      return {
        x: Math.random() * width,
        y: fromBottom ? height + Math.random() * 40 : Math.random() * height,
        vy: 0.25 + Math.random() * 0.55,
        radius: 1.5 + Math.random() * 3,
        baseOpacity: 0.35 + Math.random() * 0.5,
        flickerPhase: Math.random() * Math.PI * 2,
        flickerSpeed: 0.0015 + Math.random() * 0.002,
      };
    }

    function resize() {
      const bounds = canvas!.getBoundingClientRect();
      width = canvas!.width = bounds.width;
      height = canvas!.height = bounds.height;
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    for (let i = 0; i < count; i++) embers.push(spawn(false));

    let rafId = 0;
    function draw(t: number) {
      ctx!.clearRect(0, 0, width, height);
      ctx!.globalCompositeOperation = "lighter";
      for (const ember of embers) {
        ember.y -= ember.vy;
        if (ember.y < -20) Object.assign(ember, spawn(true));

        const flicker = 0.5 + 0.5 * Math.sin(t * ember.flickerSpeed + ember.flickerPhase);
        const opacity = ember.baseOpacity * (0.4 + 0.6 * flicker);
        const gradient = ctx!.createRadialGradient(
          ember.x,
          ember.y,
          0,
          ember.x,
          ember.y,
          ember.radius * 6,
        );
        gradient.addColorStop(0, `rgba(255, 180, 120, ${opacity})`);
        gradient.addColorStop(0.4, `rgba(255, 70, 30, ${opacity * 0.6})`);
        gradient.addColorStop(1, "rgba(255, 45, 26, 0)");
        ctx!.fillStyle = gradient;
        ctx!.beginPath();
        ctx!.arc(ember.x, ember.y, ember.radius * 6, 0, Math.PI * 2);
        ctx!.fill();
      }
      rafId = requestAnimationFrame(draw);
    }
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />;
}

export function FinalCta() {
  return (
    <section className="relative py-28 px-4 md:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="surface-glass relative overflow-hidden rounded-3xl border border-[oklch(0.58_0.24_25/0.3)] p-10 text-center md:p-16">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[oklch(0.15_0.1_25/0.25)] to-transparent" />
          <EmberParticles />
          <Reveal className="relative">
            <h2 className="landing-neon-text font-landing-heading text-4xl font-black uppercase tracking-tight md:text-6xl">
              The Vault
            </h2>
            <p className="font-landing-body mt-4 text-muted-foreground max-w-xl mx-auto text-lg">
              Every card ours, verified by hand, shipped with care. No middlemen. No noise.
            </p>
            <div className="mt-8 flex justify-center">
              <Link
                to="/"
                hash="shop"
                className="font-landing-body inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold btn-neon"
              >
                Enter the Vault <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
