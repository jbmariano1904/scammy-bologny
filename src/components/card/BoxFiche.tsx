import { useEffect, useRef, useState } from "react";
import { useSiteSettings } from "@/lib/siteSettings";
import { Link } from "@tanstack/react-router";
import { isBuyable, displayTitle, cardLink, cardQuantity, type Card } from "@/lib/cards";
import { SoldState } from "@/components/card/SoldState";
import { trackVintedClick } from "@/lib/tracking";
import { ThumbImg } from "@/components/ThumbImg";

const PACK_COUNT = 9;
const DAMPING = 0.12;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** "2024 Topps Total Football" -> "TOPPS", for the outlined mark on the box face. */
function boxMark(card: Card): string {
  const source = (card.collection || card.subcategory || "").replace(/\d+([/-]\d+)?/g, " ");
  const word = source.split(/\s+/).find((w) => w.length > 3);
  return (word || "SEALED").toUpperCase().slice(0, 10);
}

type Step = { key: string; title: string; body: React.ReactNode };

/**
 * Literal port of entrega/prototipos/07-ficha-caixa-e-mystery.html, section A: a pinned stage
 * where scrolling lifts the lid, fans the packs out and then pulls the box back, with the side
 * panel stepping through the product. Drag rotates the box; left alone it sways.
 *
 * Odds bars only render for odds_* values that actually exist in the database — a box with no
 * published odds shows no bars rather than an invented one.
 */
export function BoxFiche({ card, chase }: { card: Card; chase: Card[] }) {
  const runwayRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const lidRef = useRef<HTMLDivElement>(null);
  const packsRef = useRef<HTMLDivElement>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const scrollRef = useRef({ target: 0, current: 0 });
  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0, ry: 0, rx: 0 });

  const odds: { k: string; value: number }[] = [
    { k: "Autos", value: card.odds_auto ?? NaN },
    { k: "Numbered", value: card.odds_numbered ?? NaN },
    { k: "Hits", value: card.odds_hits ?? NaN },
  ].filter((o) => Number.isFinite(o.value));

  const buyUrl = cardLink(card, useSiteSettings().vinted.url);

  const steps: Step[] = [
    {
      key: "The product",
      title: displayTitle(card.title),
      body: (
        <>
          {card.description && <p>{card.description}</p>}
          <dl className="cfg">
            <div>
              <dt className="font-mono">Collection</dt>
              <dd>{card.collection || card.subcategory || "—"}</dd>
            </div>
            <div>
              <dt className="font-mono">Condition</dt>
              <dd>{card.condition || "Sealed"}</dd>
            </div>
            <div>
              <dt className="font-mono">Stock</dt>
              <dd className="font-mono">
                {cardQuantity(card)} unit{cardQuantity(card) > 1 ? "s" : ""}
              </dd>
            </div>
            <div>
              <dt className="font-mono">Type</dt>
              <dd>{card.subcategory || "Box"}</dd>
            </div>
          </dl>
        </>
      ),
    },
    ...(odds.length > 0
      ? [
          {
            key: "Odds",
            title: "What usually comes out",
            body: (
              <>
                <div className="bars font-mono">
                  {odds.map((o) => (
                    <div className="bar" key={o.k}>
                      <span className="k">{o.k}</span>
                      <span className="tr">
                        <i style={{ width: `${Math.min(100, Math.max(0, o.value))}%` }} />
                      </span>
                      <span className="v">{o.value}%</span>
                    </div>
                  ))}
                </div>
                <p style={{ marginTop: 16 }}>
                  Average figures for this product. They are not guarantees.
                </p>
              </>
            ),
          },
        ]
      : []),
    {
      key: "Take it",
      title: "Sealed and ready to ship",
      body: (
        <>
          <dl className="cfg">
            <div>
              <dt className="font-mono">Condition</dt>
              <dd>{card.condition || "Sealed"}</dd>
            </div>
            <div>
              <dt className="font-mono">Shipping</dt>
              <dd>Tracked</dd>
            </div>
            <div>
              <dt className="font-mono">Stock</dt>
              <dd className="font-mono">
                {cardQuantity(card)} unit{cardQuantity(card) > 1 ? "s" : ""}
              </dd>
            </div>
            <div>
              <dt className="font-mono">Protection</dt>
              <dd>Buyer</dd>
            </div>
          </dl>
          <SoldState card={card} />
          {isBuyable(card) && (
            <>
              <p className="price-label display-font">Price</p>
              <p className="price display-font font-mono">€{card.price}</p>
              <a
                className="buy"
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVintedClick(card.id)}
              >
                Buy on Vinted ↗
              </a>
            </>
          )}
        </>
      ),
    },
  ];

  useEffect(() => {
    const onScroll = () => {
      const el = runwayRef.current;
      if (!el) return;
      const total = el.offsetHeight - window.innerHeight;
      const y = Math.min(Math.max(0, -el.getBoundingClientRect().top), Math.max(total, 0));
      scrollRef.current.target = total > 0 ? y / total : 0;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const packs = packsRef.current ? Array.from(packsRef.current.children) : [];

    const frame = (now: number) => {
      const s = scrollRef.current;
      s.current += (s.target - s.current) * DAMPING;
      const cur = s.current;

      // 0–0.33 lifts the lid · 0.18–0.6 fans the packs out · after 0.62 the box pulls back
      const openT = ease(Math.min(1, cur / 0.33));
      if (lidRef.current) {
        lidRef.current.style.transform = `translateY(${-openT * 86}%) rotateX(${-openT * 58}deg)`;
        lidRef.current.style.opacity = String(1 - openT * 0.35);
      }

      const fanT = ease(Math.min(1, Math.max(0, (cur - 0.18) / 0.42)));
      const mid = (PACK_COUNT - 1) / 2;
      packs.forEach((node, i) => {
        const off = i - mid;
        const el = node as HTMLElement;
        el.style.opacity = String(fanT);
        el.style.transform =
          `translate(calc(-50% + ${off * fanT * 30}px), ${-fanT * 36 - Math.abs(off) * fanT * 3}px) ` +
          `rotate(${off * fanT * 7}deg) scale(${0.7 + fanT * 0.3})`;
      });

      const back = ease(Math.max(0, (cur - 0.62) / 0.38));
      const drag = dragRef.current;
      // Idle sway only while the visitor isn't holding the box.
      if (!drag.dragging) {
        const t = (now - start) / 1000;
        drag.ry += (Math.sin(t * 0.55) * 9 - drag.ry) * 0.02;
        drag.rx += (Math.sin(t * 0.4) * 4 - drag.rx) * 0.02;
      }
      if (boxRef.current) {
        boxRef.current.style.transform =
          `translateY(${back * 16}px) scale(${1 - back * 0.12}) ` +
          `rotateX(${back * 6 + drag.rx}deg) rotateY(${drag.ry}deg)`;
      }

      const near = Math.min(steps.length - 1, Math.round(cur * (steps.length - 1)));
      setStepIndex((prev) => (prev === near ? prev : near));

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [steps.length]);

  const onPointerDown = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    drag.dragging = true;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag.dragging) return;
    drag.ry += (e.clientX - drag.lastX) * 0.4;
    drag.rx = Math.min(24, Math.max(-24, drag.rx - (e.clientY - drag.lastY) * 0.25));
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  };
  const onPointerUp = () => {
    dragRef.current.dragging = false;
  };

  const goToStep = (i: number) => {
    const el = runwayRef.current;
    if (!el) return;
    const total = el.offsetHeight - window.innerHeight;
    const per = steps.length > 1 ? total / (steps.length - 1) : 0;
    window.scrollTo({ top: el.offsetTop + i * per, behavior: "smooth" });
  };

  return (
    <div className="box-fiche">
      <div ref={runwayRef} className="relative" style={{ height: `${steps.length * 100}vh` }}>
        <div className="bstage">
          <div className="bviz">
            <div
              ref={boxRef}
              className="boxobj"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <span className="seal">Sealed</span>
              <div ref={packsRef} className="packs">
                {Array.from({ length: PACK_COUNT }).map((_, i) => (
                  <div key={i} className="pk" />
                ))}
              </div>
              <div className="body">
                <span className="mk">{boxMark(card)}</span>
              </div>
              <div ref={lidRef} className="lid" />
            </div>

            <div className="bdepth">
              {steps.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  className={i === stepIndex ? "on" : ""}
                  onClick={() => goToStep(i)}
                >
                  <i />
                  {String(i).padStart(2, "0")} {s.key}
                </button>
              ))}
            </div>
          </div>

          <div className="bpanel">
            {steps.map((s, i) => (
              <div key={s.key} className={`bstep ${i === stepIndex ? "on" : ""}`}>
                <p className="n font-mono">
                  {String(i).padStart(2, "0")} · {s.key}
                </p>
                <h3 className="display-font">{s.title}</h3>
                {s.body}
              </div>
            ))}
          </div>
        </div>
      </div>

      {chase.length > 0 && (
        <section className="fiche-pulls">
          <h2 className="display-font">Cards from this release</h2>
          <p className="s">
            Pieces from the same set that we currently have for sale — not what came out of this
            particular box, and not a promise of what you'll pull from it.
          </p>
          <div className="fiche-pullrow">
            {chase.map((c) => (
              <Link key={c.id} to="/card/$slug" params={{ slug: c.slug }} className="fiche-pull">
                <ThumbImg src={c.image_url} alt="" loading="lazy" />
                <div className="cap">
                  <p className="t">{displayTitle(c.title)}</p>
                  <p className="d font-mono">€{c.price}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
