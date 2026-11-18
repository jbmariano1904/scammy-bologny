import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { cardRows, type CardFace } from "@/lib/collectorCard";

/** The collector card as it shows on the site. */
export function CollectorCard({ face, id }: { face: CardFace; id?: string }) {
  return (
    <figure className="idcard" id={id} aria-label={`Collector card of @${face.handle}`}>
      <div className="top">
        <img src="/brand/scammy-text-nav.webp" alt="Scammy Collectors" width={96} height={28} />
        <span className="badge">Collector</span>
      </div>
      <div className="mark" aria-hidden="true">
        <img src={face.logoUrl || "/brand/scammy-mark-outline.png"} alt="" />
      </div>
      {face.display_name?.trim() ? (
        <>
          <FitLine className="name display-font" text={face.display_name.trim()} />
          <FitLine
            className="handle-line display-font"
            text={`@${face.handle || "yourname"}`}
            under={face.display_name.trim()}
          />
        </>
      ) : (
        <FitLine className="name display-font" text={`@${face.handle || "yourname"}`} />
      )}
      <dl>
        {cardRows(face).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="display-font">{k}</dt>
            <dd className="font-mono">{v}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

/**
 * One line, always (the name, the @handle): CSS sets a first size from the length (so the server
 * render is close), then the browser measures and shrinks it until it fits — wide letters (W, M)
 * and narrow ones (I) take very different room. Never cut, never "…".
 */
function FitLine({
  text,
  className,
  under,
}: {
  text: string;
  className: string;
  /** The line above (the name): this one never gets bigger than 60% of it. */
  under?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      const base = parseFloat(getComputedStyle(el).fontSize);
      let size = base;
      if (el.scrollWidth > el.clientWidth + 0.5) size = base * (el.clientWidth / el.scrollWidth);
      const above = under !== undefined ? el.previousElementSibling : null;
      if (above) size = Math.min(size, parseFloat(getComputedStyle(above).fontSize) * 0.6);
      if (size < base) el.style.fontSize = `${Math.floor(size * 10) / 10}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, under]);
  return (
    <p ref={ref} className={className} style={{ "--len": text.length } as CSSProperties}>
      {text}
    </p>
  );
}
