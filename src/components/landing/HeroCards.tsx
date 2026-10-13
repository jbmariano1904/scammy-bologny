import { useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { resolveImage, type Card, squish } from "@/lib/cards";

function useDampedPointer() {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { damping: 26, stiffness: 90, mass: 0.6 });
  const sy = useSpring(my, { damping: 26, stiffness: 90, mass: 0.6 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    function onMove(e: PointerEvent) {
      mx.set((e.clientX / window.innerWidth - 0.5) * 2);
      my.set((e.clientY / window.innerHeight - 0.5) * 2);
    }
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx, my]);

  return { sx, sy };
}

function ParallaxCard({
  card,
  sx,
  sy,
  range,
  invert,
  className,
  imgClassName,
  rimEnd,
}: {
  card: Card;
  sx: MotionValue<number>;
  sy: MotionValue<number>;
  range: number;
  invert: boolean;
  className: string;
  imgClassName?: string;
  rimEnd?: boolean;
}) {
  const x = useTransform(sx, [-1, 1], invert ? [range, -range] : [-range, range]);
  const y = useTransform(
    sy,
    [-1, 1],
    invert ? [range * 0.6, -range * 0.6] : [-range * 0.6, range * 0.6],
  );

  return (
    <motion.div style={{ x, y }} className={className}>
      <div
        className={`landing-rim scan-line surface-card relative overflow-hidden rounded-xl ${
          rimEnd ? "landing-rim-end" : ""
        }`}
      >
        <img
          src={resolveImage(card.image_url)}
          alt={squish(card.title)}
          width={480}
          height={640}
          className={`aspect-[3/4] w-full object-cover ${imgClassName ?? ""}`}
        />
      </div>
    </motion.div>
  );
}

export function HeroCards({ cards }: { cards: Card[] }) {
  const { sx, sy } = useDampedPointer();
  const [front, left, right] = cards;
  if (!front) return null;

  return (
    <div className="relative mx-auto flex h-full w-full max-w-md items-center justify-center">
      {left && (
        <ParallaxCard
          card={left}
          sx={sx}
          sy={sy}
          range={20}
          invert
          className="absolute left-0 top-1/2 z-0 w-[38%] -translate-x-2 -translate-y-1/2 -rotate-6"
          imgClassName="blur-[3px]"
        />
      )}
      {right && (
        <ParallaxCard
          card={right}
          sx={sx}
          sy={sy}
          range={20}
          invert
          rimEnd
          className="absolute right-0 top-1/2 z-0 w-[38%] translate-x-2 -translate-y-1/2 rotate-6"
          imgClassName="blur-[3px]"
        />
      )}
      <ParallaxCard
        card={front}
        sx={sx}
        sy={sy}
        range={8}
        invert={false}
        className="relative z-10 w-[62%]"
      />
    </div>
  );
}
