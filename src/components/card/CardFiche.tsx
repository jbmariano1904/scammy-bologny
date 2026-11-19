import { Link } from "@tanstack/react-router";
import { useSiteSettings } from "@/lib/siteSettings";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import {
  displayTitle,
  cardParallel,
  cardPlayers,
  cardQuantity,
  cardShortTitle,
  cardTeams,
  cardLink,
  isBuyable,
  squish,
  type Card,
} from "@/lib/cards";
import { trackVintedClick } from "@/lib/tracking";
import { ThumbImg } from "@/components/ThumbImg";
import { CardInspect, CardLoupe } from "@/components/card/CardLoupe";
import { DeskView } from "@/components/card/DeskView";
import { CardPriceComps } from "@/components/card/CardPriceComps";
import { SoldState } from "@/components/card/SoldState";
import { MakeOffer } from "@/components/card/MakeOffer";
import { BundleToggle } from "@/components/BundleToggle";
import { AlertSignup } from "@/components/card/AlertSignup";
import { CardPlayerForm } from "@/components/card/CardPlayerForm";
import { HOT_MIN_VIEWS, hotCardsQueryOptions } from "@/lib/hotCards";

/**
 * Literal port of entrega/prototipos/05-ficha-carta.html, the `.sec` sections below the dive:
 * the piece, the spec sheet, how we check, and more from the same player.
 *
 * The dive itself is CardDive; this renders under it when the card has focal points, and on its
 * own (with a still `.lensbox`) when it doesn't. The prototype's "Envio 24 horas" spec and its
 * matching "Envio em 24h" step are not here — we don't promise fixed deadlines anywhere.
 */
export function CardFiche({
  card,
  related,
  diving,
}: {
  card: Card;
  related: Card[];
  /** CardDive is already on the page, so the still image and the buy block are redundant. */
  diving: boolean;
}) {
  const buyUrl = cardLink(card, useSiteSettings().vinted.url);
  const quantity = cardQuantity(card);
  // Views in the last 24 hours — shown only from HOT_MIN_VIEWS up, exactly as counted.
  const viewsToday =
    useQuery(hotCardsQueryOptions("today")).data?.find((h) => h.card_id === card.id)?.views ?? 0;
  const grading = [card.grading_company, card.grade_value].filter(Boolean).join(" ");
  // Graded with a certificate number: the "Verify it" block shows it, so the spec sheet doesn't.
  const verifiable = card.is_graded && squish(card.certification_number) !== "";
  const specs: { k: string; v: string }[] = [
    // No "Brand" row: the prototype had one ("Topps"), we have no column behind it.
    { k: "Collection", v: card.collection ?? "" },
    { k: "Category", v: card.subcategory ?? "" },
    { k: "Parallel", v: cardParallel(card) ?? "" },
    { k: "Card number", v: card.card_number ?? "" },
    { k: "Condition", v: card.condition ?? "" },
    { k: "Club", v: cardTeams(card).join(", ") },
    { k: "Competition", v: (card.competitions ?? []).join(", ") },
    { k: "Patch", v: card.patch_type ?? "" },
    { k: "Grading", v: grading },
    { k: "Certificate", v: verifiable ? "" : (card.certification_number ?? "") },
    { k: "Available", v: quantity > 0 ? `${quantity} unit${quantity === 1 ? "" : "s"}` : "" },
  ].filter((s) => s.v.trim() !== "");

  return (
    <div className="card-fiche">
      {!diving && (
        <section className="sec" style={{ borderTop: "none", paddingTop: 34 }}>
          <CardLoupe card={card} />
          <DeskView card={card} />
        </section>
      )}
      {diving && card.model_url && (
        <section className="sec" style={{ borderTop: "none", paddingTop: 0 }}>
          <DeskView card={card} />
        </section>
      )}

      <Section eyebrow="The piece">
        <h2 className="display-font">{displayTitle(card.title)}</h2>
        {card.description && <p className="lead">{card.description}</p>}
        {viewsToday >= HOT_MIN_VIEWS && (
          <p className="micro font-mono hot-line">
            <i className="pulse-neon" />
            Looked at {viewsToday} times in the last 24 hours
          </p>
        )}
        {diving && <CardInspect card={card} />}

        <SoldState card={card} />
        {!diving && isBuyable(card) && (
          <>
            <p className="price display-font font-mono">€{card.price}</p>
            <div>
              <a
                className="buy"
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVintedClick(card.id)}
              >
                Buy on Vinted ↗
              </a>
            </div>
          </>
        )}
        <div className="acts">
          <MakeOffer card={card} />
          <BundleToggle card={card} />
        </div>
        <AlertSignup card={card} />
        {!diving && card.is_nfs && (
          <p className="lead" style={{ marginTop: 18 }}>
            Not for sale — this one lives in the personal collection.
          </p>
        )}
      </Section>

      {specs.length > 0 && (
        <Section eyebrow="Spec sheet">
          <dl className="specs">
            {specs.map((s) => (
              <div key={s.k}>
                <dt className="font-mono">{s.k}</dt>
                <dd className={s.k === "Card number" ? "font-mono" : undefined}>{s.v}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {verifiable && <VerifyBlock card={card} />}

      <CardPriceComps card={card} />

      <CardPlayerForm card={card} />

      <Section eyebrow="Before it leaves here">
        <h2 className="display-font">How we check</h2>
        <div className="proc">
          <div>
            <p className="n font-mono">01</p>
            <h4>Checked by hand</h4>
            <p>Print, cut, surface and corners, piece by piece, before it enters the catalogue.</p>
          </div>
          <div>
            <p className="n font-mono">02</p>
            <h4>Front and back</h4>
            <p>We photograph the exact copy you get. No stock photos.</p>
          </div>
          <div>
            <p className="n font-mono">03</p>
            <h4>Protection</h4>
            <p>Sleeve, toploader and rigid packaging. Graded pieces travel in their own case.</p>
          </div>
          <div>
            <p className="n font-mono">04</p>
            <h4>Tracked shipping</h4>
            <p>It goes out as fast as we can, tracked from end to end.</p>
          </div>
        </div>
      </Section>

      {related.length > 0 && (
        <Section eyebrow={cardPlayers(card).length > 0 ? "From the same player" : "Related drops"}>
          <h2 className="display-font">
            {cardPlayers(card)[0] ? `More ${cardPlayers(card)[0]}` : "You may also love"}
          </h2>
          <div className="rel">
            {related.map((c) => (
              <Link key={c.id} to="/card/$slug" params={{ slug: c.slug }} className="rc">
                <div className="im">
                  <ThumbImg src={c.image_url} alt="" loading="lazy" />
                </div>
                <div className="cap">
                  <span className="t">{cardShortTitle(c) ?? displayTitle(c.title)}</span>
                  <span className="p font-mono">€{c.price}</span>
                </div>
                <p className="s font-mono">
                  {[c.collection || c.subcategory, c.card_number].filter(Boolean).join(" · ")}
                </p>
              </Link>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

/** Graded cards: grader, grade and certificate number, to check against the grader's own records. */
function VerifyBlock({ card }: { card: Card }) {
  const [copied, setCopied] = useState(false);
  const cert = squish(card.certification_number);
  const company = squish(card.grading_company);
  const facts = [
    { k: "Grader", v: company },
    { k: "Grade", v: squish(card.grade_value) },
    { k: "Certificate", v: cert },
  ].filter((f) => f.v !== "");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cert);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard access (old browser, plain http): the number is on screen to copy by hand.
    }
  };

  return (
    <Section eyebrow="Nothing scammy">
      <h2 className="display-font">Verify it</h2>
      <p className="note">
        Don&apos;t take our word for it. This is the number printed on the slab&apos;s label.
      </p>
      <dl className="specs">
        {facts.map((f) => (
          <div key={f.k}>
            <dt className="font-mono">{f.k}</dt>
            <dd className="font-mono">{f.v}</dd>
          </div>
        ))}
      </dl>
      <div className="acts">
        {/* Only PSA has a lookup address we know to be right; we don't guess the others. */}
        {company.toLowerCase() === "psa" && (
          <a
            className="act"
            href={`https://www.psacard.com/cert/${encodeURIComponent(cert)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Verify on PSA ↗
          </a>
        )}
        <button type="button" className="act" onClick={copy}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy cert number"}</span>
        </button>
      </div>
    </Section>
  );
}

function Section({ eyebrow, children }: { eyebrow: string; children: ReactNode }) {
  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>{eyebrow}</span>
      </div>
      {children}
    </section>
  );
}
