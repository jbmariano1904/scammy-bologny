import { useEffect, useRef, useState } from "react";
import { useSiteSettings } from "@/lib/siteSettings";
import { ExternalLink } from "lucide-react";
import { displayTitle, cardLink, isBuyable, resolveImage, type Card, squish } from "@/lib/cards";
import { trackVintedClick } from "@/lib/tracking";
import { ThumbImg } from "@/components/ThumbImg";
import { ASPECT_MAX, ASPECT_MIN } from "@/lib/cardFormats";

type Stop = {
  key: string;
  title: string;
  text: string;
  x: number;
  y: number;
  z: number;
  isBuy?: boolean;
};

const DAMPING = 0.14;
const RETICLE_THRESHOLD = 1.4;

/**
 * Literal implementation of the "mergulho" (dive) described in
 * entrega/prototipos/05-ficha-carta.html and 06-editor-pontos-focais.html: a pinned stage whose
 * scroll runway steps through the overview, each stored focal point in order, then the buy stop.
 * The framing math is the one non-negotiable part — the marked point is the CENTER of the shot:
 *   transform-origin: 50% 50%;
 *   transform: scale(z) translate(calc(50% - x%), calc(50% - y%));
 * Never transform-origin on the point itself — that keeps the point pinned in place instead of
 * centering it, which is the bug this formula exists to avoid. The admin editor
 * (src/components/admin/FocalPointEditor.tsx) uses this exact same formula so what's previewed
 * there matches what ships here.
 */
export function CardDive({ card }: { card: Card }) {
  const backImage = card.extra_images?.[0];
  const [flipped, setFlipped] = useState(false);
  const stops: Stop[] = [
    {
      key: "overview",
      title: displayTitle(card.title),
      text: card.description,
      x: 50,
      y: 50,
      z: 1,
    },
    ...card.focal_points.map((p) => ({
      key: p.k,
      title: p.title,
      text: p.text,
      x: p.x,
      y: p.y,
      z: p.z,
    })),
    {
      key: "buy",
      title: card.status === "sold" ? "Sold" : "Ready to ship",
      text:
        card.status === "sold"
          ? "This one already found its collector."
          : "Verified by hand, photographed front and back, packed with care.",
      x: 50,
      y: 50,
      z: 1,
      isBuy: true,
    },
  ];

  const runwayRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // The frame takes the proportion of the photo on show — the front, or the back after "See the
  // back" (Pedido 28: a landscape back on a portrait front is shown whole and upright) — so
  // nothing is cropped; until the front loads, the usual card shape.
  const [ratio, setRatio] = useState(card.orientation === "landscape" ? 4 / 3 : 3 / 4.05);
  const measure = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) {
      setRatio(Math.min(ASPECT_MAX, Math.max(ASPECT_MIN, img.naturalWidth / img.naturalHeight)));
    }
  };
  useEffect(() => measure(imgRef.current), []); // eslint-disable-line react-hooks/exhaustive-deps
  const reticleRef = useRef<HTMLDivElement>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const currentRef = useRef({ x: 50, y: 50, z: 1 });
  const targetRef = useRef({ x: 50, y: 50, z: 1 });

  useEffect(() => {
    // The focal points are on the front: with the back on show, it stays centred.
    const s = flipped ? { x: 50, y: 50, z: 1 } : stops[stepIndex];
    targetRef.current = { x: s.x, y: s.y, z: s.z };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex, flipped]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      cur.x += (tgt.x - cur.x) * DAMPING;
      cur.y += (tgt.y - cur.y) * DAMPING;
      cur.z += (tgt.z - cur.z) * DAMPING;
      if (imgRef.current) {
        imgRef.current.style.transformOrigin = "50% 50%";
        imgRef.current.style.transform = `scale(${cur.z}) translate(calc(50% - ${cur.x}%), calc(50% - ${cur.y}%))`;
      }
      if (reticleRef.current) {
        reticleRef.current.style.opacity = cur.z > RETICLE_THRESHOLD ? "1" : "0";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const el = runwayRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const scrolled = Math.min(Math.max(-rect.top, 0), Math.max(total, 1));
      const fraction = total > 0 ? scrolled / total : 0;
      const idx = Math.min(stops.length - 1, Math.floor(fraction * stops.length));
      setStepIndex(idx);
      setShowBar(rect.top < -window.innerHeight * 0.6);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [stops.length]);

  const buyUrl = cardLink(card, useSiteSettings().vinted.url);
  const active = stops[stepIndex];

  return (
    <div ref={runwayRef} style={{ height: `${stops.length * 100}vh` }} className="relative">
      <div className="sticky top-0 grid h-screen grid-cols-1 items-center overflow-hidden lg:grid-cols-[1fr_minmax(290px,410px)]">
        <div
          className="relative flex h-screen items-center justify-center overflow-hidden"
          style={{
            background: "radial-gradient(60% 50% at 50% 45%, rgba(255,60,34,.09), transparent 70%)",
          }}
        >
          <div
            className="relative overflow-hidden rounded-[5px]"
            style={{
              // At most 74vh tall, capped to the column width.
              width: `min(92%, calc(74vh * ${ratio}))`,
              aspectRatio: String(ratio),
              transition:
                "width 500ms cubic-bezier(0.4, 0, 0.2, 1), aspect-ratio 500ms cubic-bezier(0.4, 0, 0.2, 1)",
              boxShadow: "0 50px 100px -34px rgba(0,0,0,.95), 0 0 0 1px rgba(255,255,255,.10)",
            }}
          >
            <img
              ref={imgRef}
              src={resolveImage(flipped && backImage ? backImage : card.image_url)}
              onLoad={(e) => measure(e.currentTarget)}
              alt={squish(card.title)}
              className="card-flight absolute inset-0 h-full w-full object-cover will-change-transform"
            />
            <div
              ref={reticleRef}
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500"
            >
              {[
                { top: "12%", left: "10%", border: "1px 0 0 1px" },
                { top: "12%", right: "10%", border: "1px 1px 0 0" },
                { bottom: "12%", left: "10%", border: "0 0 1px 1px" },
                { bottom: "12%", right: "10%", border: "0 1px 1px 0" },
              ].map((s, i) => (
                <b
                  key={i}
                  className="absolute h-5 w-5 border-[rgba(255,45,26,.9)]"
                  style={{ ...s, borderWidth: s.border, borderStyle: "solid" }}
                />
              ))}
            </div>
          </div>

          {!active.isBuy && backImage && (
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="absolute bottom-8 rounded-full border border-border bg-black/60 px-5 py-2 text-xs uppercase tracking-[0.2em] text-muted-foreground backdrop-blur transition-colors hover:border-[var(--neon)] hover:text-neon"
            >
              {flipped ? "See the front" : "See the back"}
            </button>
          )}
        </div>

        <div className="hidden border-l border-border px-9 lg:flex lg:h-screen lg:flex-col lg:justify-center">
          <p className="font-mono text-[10px] tracking-[0.3em] text-neon">
            {String(stepIndex).padStart(2, "0")} · {active.key}
          </p>
          <h3 className="display-font mt-3 text-2xl font-extrabold leading-tight text-foreground md:text-4xl">
            {active.title}
          </h3>
          <p className="mt-4 max-w-[38ch] text-sm leading-[1.85] text-muted-foreground">
            {active.text}
          </p>
          {active.isBuy && isBuyable(card) && (
            <>
              <p className="font-mono mt-4 text-3xl font-extrabold tracking-[-0.03em] text-foreground">
                €{card.price}
              </p>
              <a
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVintedClick(card.id)}
                className="mt-4 inline-flex w-fit items-center gap-2 rounded-[2px] bg-[var(--neon)] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white shadow-[0_0_24px_rgba(255,45,26,.35)] transition-all duration-500"
              >
                Buy on Vinted <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </>
          )}
        </div>
      </div>

      {showBar && isBuyable(card) && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-border bg-[rgba(5,4,5,.96)] px-4 py-3 backdrop-blur-md md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <ThumbImg
              src={card.image_url}
              alt=""
              className={`${card.orientation === "landscape" ? "h-8 w-10" : "h-10 w-8"} shrink-0 rounded object-contain`}
            />
            <span className="truncate text-sm font-semibold text-foreground">
              {displayTitle(card.title)}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <span className="font-mono text-lg font-bold text-foreground">€{card.price}</span>
            <a
              href={buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackVintedClick(card.id)}
              className="btn-neon inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold"
            >
              Buy
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
