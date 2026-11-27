import { useEffect, useRef } from "react";
import { ExternalLink, X } from "lucide-react";
import { trackVintedClick } from "@/lib/tracking";
import { PackingVideo } from "@/components/PackingVideo";
import { OriginBadge } from "./OriginBadge";
import { Link } from "@tanstack/react-router";
import type { VaultCard } from "./vaultCards";

const CELL_BACKGROUND = "rgba(14,3,5,.97)";
const CELL_LINE = "rgba(255,255,255,.14)";
/** Arrastar a pega mais do que isto para baixo fecha a ficha. */
const SWIPE_CLOSE_PX = 70;

const PC_SHEET: React.CSSProperties = {
  width: "min(760px, 92vw)",
  maxHeight: "80vh",
  padding: "34px 34px 40px",
  transitionDuration: "0.8s",
  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.28, 1)",
};

/**
 * No telemóvel: folha por baixo com 70% do ecrã no máximo (a carta fica visível por cima),
 * scroll próprio que nunca arrasta a página, e espaço para a barra de gestos.
 */
const PHONE_SHEET: React.CSSProperties = {
  width: "100%",
  maxHeight: "70svh",
  padding: "0 22px calc(28px + env(safe-area-inset-bottom))",
  overscrollBehavior: "contain",
  transitionDuration: "500ms",
  transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
};

function SpecCell({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  if (!value) return null;
  return (
    // Each cell draws its own hairline (Pedido 31): a ground behind the grid showed through as a
    // grey block wherever the last row wasn't full.
    <div
      style={{ background: CELL_BACKGROUND, boxShadow: `0 0 0 1px ${CELL_LINE}` }}
      className="p-3"
    >
      <p
        className="font-vault-label uppercase text-muted-foreground"
        style={{ fontSize: "8px", letterSpacing: ".34em" }}
      >
        {label}
      </p>
      <p
        className={`mt-1.5 font-semibold text-chrome-bright ${mono ? "font-mono" : ""}`}
        style={{ fontSize: "14px" }}
      >
        {value}
      </p>
    </div>
  );
}

export function VaultDetailsPanel({
  card,
  open,
  onClose,
  phone,
}: {
  card: VaultCard | null;
  open: boolean;
  onClose: () => void;
  phone: boolean;
}) {
  const buyUrl = card?.vintedUrl?.trim() || "";
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; startY: number; dy: number } | null>(null);
  const sheetStyle = phone ? PHONE_SHEET : PC_SHEET;

  // `overscroll-behavior: contain` só trava a página quando a folha tem scroll. Quando o
  // conteúdo cabe inteiro (ou a folha já está no topo/fundo), o swipe passava para a página,
  // que fazia scroll por trás e fechava a ficha. Aqui o gesto que já não tem para onde ir
  // dentro da folha é cancelado logo no início.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!phone || !sheet) return;
    let startY = 0;
    const onTouchStart = (event: TouchEvent) => {
      startY = event.touches[0].clientY;
    };
    const onTouchMove = (event: TouchEvent) => {
      const dy = event.touches[0].clientY - startY;
      const atTop = sheet.scrollTop <= 0;
      const atBottom = sheet.scrollTop + sheet.clientHeight >= sheet.scrollHeight - 1;
      if (event.cancelable && ((dy > 0 && atTop) || (dy < 0 && atBottom))) event.preventDefault();
    };
    sheet.addEventListener("touchstart", onTouchStart, { passive: true });
    sheet.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      sheet.removeEventListener("touchstart", onTouchStart);
      sheet.removeEventListener("touchmove", onTouchMove);
    };
  }, [phone]);

  // Swipe para baixo na pega: a folha segue o dedo e, largada longe o suficiente, fecha.
  const onHandleDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    dragRef.current = { id: event.pointerId, startY: event.clientY, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (sheetRef.current) sheetRef.current.style.transitionDuration = "0s";
  };
  const onHandleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId || !sheetRef.current) return;
    drag.dy = Math.max(0, event.clientY - drag.startY);
    sheetRef.current.style.transform = `translateY(${drag.dy}px)`;
  };
  const onHandleEnd = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    const sheet = sheetRef.current;
    if (!drag || !sheet) return;
    sheet.style.transitionDuration = String(sheetStyle.transitionDuration);
    if (drag.dy > SWIPE_CLOSE_PX) onClose();
    else sheet.style.transform = "translateY(0)";
  };

  return (
    <div
      // phone: assenta no fundo visível, acima da barra do browser quando ela está à mostra
      className="absolute inset-x-0 bottom-0 z-30 flex justify-center phone:bottom-[calc(100lvh-100dvh)]"
      style={{ pointerEvents: open ? "auto" : "none" }}
      aria-hidden={!open}
    >
      <div
        ref={sheetRef}
        className="relative overflow-y-auto"
        style={{
          ...sheetStyle,
          borderRadius: "20px 20px 0 0",
          background: "linear-gradient(180deg, rgba(28,6,9,.94), rgba(14,3,5,.97))",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          border: "1px solid rgba(255,255,255,.14)",
          borderBottom: "none",
          transform: open ? "translateY(0)" : "translateY(102%)",
          transitionProperty: "transform",
        }}
      >
        {phone ? (
          // Pega fixa no topo da folha: arrastar para baixo fecha; o X de 44 px fica sempre à mão.
          <div
            className="sticky top-0 z-10 -mx-[22px] mb-2 flex h-14 touch-none items-center justify-center"
            style={{ background: "rgba(28,6,9,.97)" }}
            onPointerDown={onHandleDown}
            onPointerMove={onHandleMove}
            onPointerUp={onHandleEnd}
            onPointerCancel={onHandleEnd}
          >
            <span className="h-1 w-10 rounded-full bg-white/25" aria-hidden="true" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-1.5 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white hover:text-black"
              style={{ border: "1px solid rgba(255,255,255,.14)" }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-6 top-6 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white hover:text-black"
            style={{ border: "1px solid rgba(255,255,255,.14)" }}
          >
            <X className="h-4 w-4" />
          </button>
        )}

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
                padding: "1px",
              }}
            >
              <SpecCell label="Collection" value={card.collection} />
              <SpecCell label="Parallel" value={card.parallel} />
              <SpecCell label="Brand" value={card.brand} />
              <SpecCell label="Team" value={card.team} />
              <SpecCell label="Numbering" value={card.cardNumber} mono />
              <SpecCell label="Condition" value={card.condition} />
              {card.isNfs && (
                <SpecCell label="Status" value={card.ownedLabel ?? "Personal collection"} />
              )}
            </div>

            {card.origin === "shop" && (
              <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
                <OriginBadge kind="certified" />
                {card.certCode && (
                  <Link
                    to="/cert/$code"
                    params={{ code: card.certCode }}
                    className="font-mono text-xs text-neon underline-offset-4 hover:underline"
                  >
                    Certificate {card.certCode}
                  </Link>
                )}
              </div>
            )}
            {card.origin === "collection" && (
              <div className="mt-6 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <OriginBadge kind="collection" />
                  <span className="font-vault-body text-xs text-muted-foreground">
                    Not verified by Scammy Collectors
                  </span>
                </div>
                {card.reviewLabel && (
                  <p className="font-mono text-[11px] text-neon">
                    {card.reviewLabel}
                    {card.reviewNote ? ` — “${card.reviewNote}”` : ""}
                  </p>
                )}
              </div>
            )}

            {card.packingVideoPath && (
              <div className="mt-6">
                <PackingVideo path={card.packingVideoPath} />
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              {card.isNfs ? (
                <span className="inline-flex items-center justify-center rounded-md border border-border px-6 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  {card.ownedLabel ? "Owned" : "Not for sale"}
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
