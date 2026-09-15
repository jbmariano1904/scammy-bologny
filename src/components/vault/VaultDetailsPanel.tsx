import { ExternalLink, X } from "lucide-react";
import { trackVintedClick } from "@/lib/tracking";
import type { VaultCard } from "./vaultCards";

const CELL_BACKGROUND = "rgba(14,3,5,.97)";

function SpecCell({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div style={{ background: CELL_BACKGROUND }} className="p-3">
      <p
        className="font-vault-label uppercase text-muted-foreground"
        style={{ fontSize: "8px", letterSpacing: ".34em" }}
      >
        {label}
      </p>
      <p className="mt-1.5 font-semibold text-chrome-bright" style={{ fontSize: "14px" }}>
        {value}
      </p>
    </div>
  );
}

export function VaultDetailsPanel({
  card,
  open,
  onClose,
}: {
  card: VaultCard | null;
  open: boolean;
  onClose: () => void;
}) {
  const buyUrl = card?.vintedUrl?.trim() || "";

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-30 flex justify-center"
      style={{ pointerEvents: open ? "auto" : "none" }}
      aria-hidden={!open}
    >
      <div
        className="relative overflow-y-auto"
        style={{
          width: "min(760px, 92vw)",
          maxHeight: "80vh",
          borderRadius: "20px 20px 0 0",
          background: "linear-gradient(180deg, rgba(28,6,9,.94), rgba(14,3,5,.97))",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          border: "1px solid rgba(255,255,255,.14)",
          borderBottom: "none",
          padding: "34px 34px 40px",
          transform: open ? "translateY(0)" : "translateY(102%)",
          transitionProperty: "transform",
          transitionDuration: "0.8s",
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.28, 1)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-6 top-6 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white hover:text-black"
          style={{ border: "1px solid rgba(255,255,255,.14)" }}
        >
          <X className="h-4 w-4" />
        </button>

        <p className="display-font text-xs uppercase tracking-[0.4em] text-neon">The piece</p>
        <h3 className="display-font mt-1 max-w-[85%] text-2xl font-black text-chrome md:text-3xl">
          {card?.title}
        </h3>

        {card && (
          <>
            <p className="font-vault-body mt-4 text-sm leading-relaxed text-muted-foreground">
              {card.description}
            </p>

            <div
              className="mt-6"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "1px",
                background: "rgba(255,255,255,.14)",
              }}
            >
              <SpecCell label="Collection" value={card.collection} />
              <SpecCell label="Parallel" value={card.parallel} />
              <SpecCell label="Brand" value={card.brand} />
              <SpecCell label="Team" value={card.team} />
              <SpecCell label="Numbering" value={card.cardNumber} />
              <SpecCell label="Condition" value={card.condition} />
              {card.isNfs && <SpecCell label="Status" value="Personal collection" />}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              {card.isNfs ? (
                <span className="inline-flex items-center justify-center rounded-md border border-border px-6 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Not for sale
                </span>
              ) : (
                <>
                  <div>
                    <p className="font-vault-label text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
                      Price
                    </p>
                    {/* White, like every price in the prototypes — red is for the eyebrow, the
                        active filter and the buttons, never for the number itself. */}
                    <p className="font-mono text-4xl font-black text-foreground">€{card.price}</p>
                  </div>
                  <a
                    href={buyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => card.id && trackVintedClick(card.id)}
                    className="btn-neon inline-flex items-center justify-center gap-2 rounded-md px-6 py-3.5 font-semibold"
                  >
                    Buy on Vinted
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
