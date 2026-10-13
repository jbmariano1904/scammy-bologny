import { useEffect } from "react";
import Lenis from "lenis";
import { frame, cancelFrame } from "motion/react";

export function useLenisScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Touch screens scroll natively anyway (syncTouch is off), and Lenis would still add
    // non-passive touchstart/touchmove listeners to window, making every touch scroll wait for
    // the main thread — busy drawing the hero scene.
    if (window.matchMedia("(pointer: coarse)").matches) return;

    // 0.12: follows the wheel closely without losing the smoothing (0.08 lagged noticeably).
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
