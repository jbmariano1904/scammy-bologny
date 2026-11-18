import { useState, type ReactNode } from "react";
import { QrCode } from "@/components/QrCode";
import { ThumbImg } from "@/components/ThumbImg";
import { displayTitle, type Card } from "@/lib/cards";
import type { Purchase } from "@/lib/purchases";
import { certUrl } from "@/lib/certificates";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * One purchase as a pass (prototype 7, #pass). A tap flips it to the QR code, which opens the
 * public certificate page. Not an Apple/Google Wallet pass — those need developer accounts.
 */
export function PurchasePass({
  purchase,
  card,
  extra,
}: {
  purchase: Purchase;
  card: Card | undefined;
  /** Shown under the pass: the packing video (Pedido 16, item 7). */
  extra?: ReactNode;
}) {
  const [back, setBack] = useState(false);
  const name = card ? displayTitle(card.title) : "A card from the shop";
  const url = certUrl(purchase.cert_code);

  return (
    <div className="pass-wrap">
      <div
        role="button"
        tabIndex={0}
        className={`pass${back ? " is-back" : ""}`}
        onClick={() => setBack((b) => !b)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setBack((b) => !b);
          }
        }}
        aria-pressed={back}
        aria-label={back ? `Show the front of ${name}` : `Show the certificate code of ${name}`}
      >
        <div className="face front" aria-hidden={back}>
          <span className="hd">
            <img src="/brand/scammy-text-nav.webp" alt="" width={92} height={27} />
            <span className="badge">Owned</span>
          </span>
          <span className="art">
            <span className="thumb">
              {card && <ThumbImg src={card.image_url} alt="" loading="lazy" />}
            </span>
            <span className="nm display-font">{name}</span>
          </span>
          <dl>
            {card?.card_number && (
              <div>
                <dt className="display-font">Serial</dt>
                <dd className="font-mono">{card.card_number}</dd>
              </div>
            )}
            <div>
              <dt className="display-font">Since</dt>
              <dd className="font-mono">{day(purchase.purchased_at)}</dd>
            </div>
            <div>
              <dt className="display-font">Cert</dt>
              <dd className="font-mono">{purchase.cert_code}</dd>
            </div>
          </dl>
        </div>
        <div className="face back" aria-hidden={!back}>
          <span className="hd">
            <img src="/brand/scammy-text-nav.webp" alt="" width={92} height={27} />
            <span className="badge">Verify</span>
          </span>
          <span className="qrw">
            <QrCode value={url} label={`QR code for certificate ${purchase.cert_code}`} />
          </span>
          <dl>
            <div>
              <dt className="display-font">Cert</dt>
              <dd className="font-mono">{purchase.cert_code}</dd>
            </div>
            <div>
              <dt className="display-font">Opens</dt>
              <dd className="font-mono">scammycollectors.com</dd>
            </div>
          </dl>
        </div>
      </div>
      {extra}
    </div>
  );
}
