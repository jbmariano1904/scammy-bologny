import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { cardRows, type BadgeFace, type CardFace } from "@/lib/collectorCard";
import { badgeShort } from "@/lib/badges";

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
      {face.badges && <BadgeRow badges={face.badges} />}
    </figure>
  );
}

export const BADGES_VISIBLE = 6;

/**
 * Pedido 25: the card-show badges, in a row of fixed height at the bottom — the card keeps its
 * size with 0, 1 or 20. Up to 6, then "+N". None yet: one quiet line.
 */
function BadgeRow({ badges }: { badges: BadgeFace[] }) {
  if (!badges.length)
    return <p className="badges empty">Visit us at a card show to unlock badges</p>;
  const shown = badges.slice(0, BADGES_VISIBLE);
  const more = badges.length - shown.length;
  return (
    <ul className="badges" aria-label="Card show badges">
      {shown.map((b) => (
        <li key={b.id} title={`${b.name} · ${b.when}`}>
          <BadgeSeal badge={b} />
        </li>
      ))}
      {more > 0 && <li className="more font-mono">+{more}</li>}
    </ul>
  );
}

/** The event's own round badge, or — without one — a red seal drawn by the site. */
export function BadgeSeal({ badge }: { badge: BadgeFace }) {
  return badge.imageUrl ? (
    <img className="badge-img" src={badge.imageUrl} alt={badge.name} loading="lazy" />
  ) : (
    <span className="badge-seal" role="img" aria-label={badge.name}>
      <b className="display-font">{badgeShort(badge.name)}</b>
      <i className="font-mono">{badge.when}</i>
    </span>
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
