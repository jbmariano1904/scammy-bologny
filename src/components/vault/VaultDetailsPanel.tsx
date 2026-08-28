import { ExternalLink, X } from "lucide-react";
import { trackVintedClick } from "@/lib/tracking";
import type { VaultCard } from "./vaultCards";

function SpecRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex items-center justify-between border-t border-border py-2.5 first:border-t-0">
      <span className="font-vault-label text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-semibold text-chrome-bright">{value}</span>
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
      className="fixed inset-x-0 bottom-0 z-40 transition-transform"
      style={{
        transform: open ? "translateY(0)" : "translateY(102%)",
        transitionDuration: "0.8s",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.28, 1)",
        pointerEvents: open ? "auto" : "none",
      }}
      aria-hidden={!open}
    >
      <div className="surface-glass mx-auto max-h-[72vh] w-full overflow-y-auto rounded-t-2xl border-b-0 px-6 py-6 md:px-10 md:py-8">
        <div className="mx-auto flex max-w-3xl items-start justify-between gap-6">
          <div className="min-w-0">
            <p className="display-font text-xs uppercase tracking-[0.3em] text-neon">
              Ficha da peça
            </p>
            <h3 className="display-font mt-1 text-2xl font-black text-chrome md:text-3xl">
              {card?.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ficha"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-[var(--neon)] hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {card && (
          <div className="mx-auto mt-6 grid max-w-3xl gap-8 md:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="font-vault-body text-sm leading-relaxed text-muted-foreground">
                {card.description}
              </p>
              <div className="mt-5">
                <SpecRow label="Coleção" value={card.collection} />
                <SpecRow label="Paralelo" value={card.parallel} />
                <SpecRow label="Marca" value={card.brand} />
                <SpecRow label="Equipa" value={card.team} />
                <SpecRow label="Numeração" value={card.cardNumber} />
                <SpecRow label="Condição" value={card.condition} />
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 md:items-end">
              <div className="md:text-right">
                <p className="font-vault-label text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
                  Preço
                </p>
                <p
                  className="display-font text-4xl font-black text-neon"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  €{card.price}
                </p>
              </div>
              <a
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => card.id && trackVintedClick(card.id)}
                className="btn-neon inline-flex w-full items-center justify-center gap-2 rounded-md px-6 py-3.5 font-semibold md:w-auto"
              >
                Buy on Vinted
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
