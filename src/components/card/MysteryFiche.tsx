import { Link } from "@tanstack/react-router";
import { useSiteSettings } from "@/lib/siteSettings";
import { isBuyable, displayTitle, cardLink, cardMarkers, type Card } from "@/lib/cards";
import { SoldState } from "@/components/card/SoldState";
import { trackVintedClick } from "@/lib/tracking";
import { ThumbImg } from "@/components/ThumbImg";

/** "Mystery Pack Jumbo" -> "JUMBO", for the outlined mark on the pack. */
function packMark(card: Card): string {
  const words = (card.subcategory || card.title).split(/\s+/);
  return (words[words.length - 1] || "PACK").toUpperCase().slice(0, 10);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

/**
 * Literal port of entrega/prototipos/07-ficha-caixa-e-mystery.html, section B: the breathing
 * sealed pack, the guarantees, the odds list and the log of what came out recently.
 *
 * Both the odds and the recent pulls are real: odds come from the card's published odds_*
 * values (nothing renders when they're empty), and the pulls are cards actually marked sold,
 * with their sale date and price. The prototype's "guaranteed minimum value" block is not here
 * because there is no field behind it — see comparisons/NOTAS.md.
 */
export function MysteryFiche({ card, recentPulls }: { card: Card; recentPulls: Card[] }) {
  const guarantees = cardMarkers(card).map((m) => m.label);
  const odds: { k: string; value: number }[] = [
    { k: "Autograph", value: card.odds_auto ?? NaN },
    { k: "Numbered", value: card.odds_numbered ?? NaN },
    { k: "Hit of any kind", value: card.odds_hits ?? NaN },
  ].filter((o) => Number.isFinite(o.value));

  const buyUrl = cardLink(card, useSiteSettings().vinted.url);
  const hasRightColumn = card.guaranteed_value != null || recentPulls.length > 0;

  return (
    <div className="mp-fiche">
      <div className="mphead">
        <div>
          <div className="mb-[14px] flex items-center gap-[11px]">
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
            <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">
              {card.subcategory || "Mystery pack"} · Curated luck
            </span>
          </div>
          <h1 className="display-font">{displayTitle(card.title)}</h1>
          {card.description && <p className="lead">{card.description}</p>}

          {guarantees.length > 0 && (
            <div className="guar">
              {guarantees.map((g) => (
                <div key={g}>
                  <i />
                  <span>{g}</span>
                </div>
              ))}
            </div>
          )}

          <SoldState card={card} />
          {isBuyable(card) && (
            <div className="mpbuy">
              <p className="price display-font font-mono" style={{ margin: 0 }}>
                €{card.price}
              </p>
              <a
                className="buy"
                style={{ margin: 0 }}
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVintedClick(card.id)}
              >
                Buy on Vinted ↗
              </a>
            </div>
          )}
        </div>

        <div className="packbig">
          <span className="lvl font-mono">{card.subcategory || "Pack"}</span>
          <span className="mk">{packMark(card)}</span>
        </div>
      </div>

      {(odds.length > 0 || hasRightColumn) && (
        <div
          className="mpodds"
          // One column when only one side has content, so an empty half doesn't open up.
          style={odds.length === 0 || !hasRightColumn ? { gridTemplateColumns: "1fr" } : undefined}
        >
          <div>
            {odds.length > 0 && (
              <>
                <h2 className="display-font">What can come out</h2>
                <div className="oddlist">
                  {odds.map((o) => (
                    <div className="od" key={o.k}>
                      <span className="k">{o.k}</span>
                      <span className="v font-mono">{o.value}%</span>
                      <span className="track">
                        <i style={{ width: `${Math.min(100, Math.max(0, o.value))}%` }} />
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div>
            {/* Only renders with a real number behind it — no value, no block. */}
            {card.guaranteed_value != null && (
              <div className="floor">
                <p className="k font-mono">Guaranteed minimum value</p>
                <p className="v display-font font-mono">€{card.guaranteed_value}</p>
                <p>
                  Adding up the market value of the pieces you receive, it never comes to less than
                  this. If it does, we make up the difference on your next order.
                </p>
              </div>
            )}

            {recentPulls.length > 0 && (
              <>
                <h2
                  className="display-font"
                  style={card.guaranteed_value != null ? { marginTop: 40 } : undefined}
                >
                  Recently pulled
                </h2>
                <div
                  className="fiche-pullrow"
                  style={{
                    marginTop: 20,
                    gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))",
                  }}
                >
                  {recentPulls.map((c) => (
                    <Link
                      key={c.id}
                      to="/card/$slug"
                      params={{ slug: c.slug }}
                      className="fiche-pull"
                    >
                      <ThumbImg src={c.image_url} alt="" loading="lazy" />
                      <div className="cap">
                        <p className="t">{displayTitle(c.title)}</p>
                        <p className="d font-mono">
                          {c.sold_at ? `${formatDate(c.sold_at)} · ` : ""}€{c.price}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <section className="fiche-pulls" style={{ paddingBottom: 0 }}>
        <h2 className="display-font">How these packs are built</h2>
        <p className="s">
          Every pack is assembled by hand from our own stock — never machine-randomised. We pick
          what goes in, card by card, so the level you buy is the level you get.
        </p>
      </section>
    </div>
  );
}
