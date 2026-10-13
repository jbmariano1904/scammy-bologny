import { useEffect } from "react";
import Lenis from "lenis";
import { frame, cancelFrame } from "motion/react";

export function useLenisScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // 0.12: follows the wheel closely without losing the smoothing (0.08 lagged noticeably).
    // Touch stays native: syncTouch is off by default, so phones scroll on their own.
    const lenis = new Lenis({ lerp: 0.12 });

    const update = ({ timestamp }: { timestamp: number }) => {
      lenis.raf(timestamp);
    };
    frame.update(update, true);

    return () => {
      cancelFrame(update);
      lenis.destroy();
    };
  }, []);
}
