import type { VaultCard } from "./vaultCards";

type Direction = "top-left" | "right" | "below" | "left" | "bottom";

const OFFSETS: Record<Direction, string> = {
  "top-left": "-translate-x-4 -translate-y-3",
  right: "translate-x-6",
  below: "translate-y-4",
  left: "-translate-x-6",
  bottom: "translate-y-6",
};

function InfoBlock({
  revealed,
  direction,
  positionClassName,
  label,
  value,
  align = "left",
  mono = false,
}: {
  revealed: boolean;
  direction: Direction;
  positionClassName: string;
  label: string;
  value: string;
  align?: "left" | "right";
  /** Numbers (04/10, 1/1): JetBrains Mono, like every number on the site. */
  mono?: boolean;
}) {
  if (!value) return null;
  return (
    <div
      className={`absolute max-w-[220px] transition-all duration-500 ${positionClassName} ${
        revealed ? "translate-x-0 translate-y-0 opacity-100" : `${OFFSETS[direction]} opacity-0`
      }`}
      style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
    >
      <p
        className={`font-vault-label text-[10px] uppercase tracking-[0.25em] text-muted-foreground ${
          align === "right" ? "text-right" : "text-left"
        }`}
      >
        {label}
      </p>
      <span
        className={`mt-1 block h-px bg-[var(--neon-bright)] transition-transform duration-500 ${
          align === "right" ? "ml-auto origin-right" : "origin-left"
        } ${revealed ? "scale-x-100" : "scale-x-0"}`}
        style={{
          transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
          transitionDelay: "120ms",
        }}
      />
      <p
        className={`${mono ? "font-mono" : "display-font"} mt-1.5 text-sm font-bold text-chrome-bright ${
          align === "right" ? "text-right" : "text-left"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export function VaultCardOverlay({
  card,
  revealStep,
}: {
  card: VaultCard | null;
  revealStep: number;
}) {
  if (!card) return null;

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden={revealStep === 0}>
      <InfoBlock
        revealed={revealStep >= 1}
        direction="top-left"
        positionClassName="left-[6%] top-[14%] md:left-[10%]"
        label="Piece"
        value={card.title}
      />
      <InfoBlock
        revealed={revealStep >= 2}
        direction="right"
        positionClassName="right-[6%] top-[18%] md:right-[10%]"
        label="Numbering"
        value={card.cardNumber}
        align="right"
        mono
      />
      <InfoBlock
        revealed={revealStep >= 3}
        direction="below"
        positionClassName="right-[6%] top-[29%] md:right-[10%]"
        label="Condition"
        value={card.condition}
        align="right"
      />
      <div
        className={`absolute bottom-[30%] left-[6%] max-w-xs transition-all duration-500 md:left-[10%] ${
          revealStep >= 4 ? "translate-x-0 opacity-100" : "-translate-x-6 opacity-0"
        }`}
        style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
      >
        <p className="font-vault-label text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          Details
        </p>
        <span
          className={`mt-1 block h-px origin-left bg-[var(--neon-bright)] transition-transform duration-500 ${
            revealStep >= 4 ? "scale-x-100" : "scale-x-0"
          }`}
          style={{
            transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
            transitionDelay: "120ms",
          }}
        />
        <p className="font-vault-body mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {card.description}
        </p>
      </div>

      <div
        className={`absolute bottom-[9%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 transition-all duration-500 phone:bottom-[calc(9%+100lvh-100dvh)] ${
          revealStep >= 5 ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
        }`}
        style={{ transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)" }}
      >
        {!card.isNfs && (
          <p className="font-mono text-3xl font-black text-foreground">€{card.price}</p>
        )}
        <div className="pointer-events-auto flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--neon-bright)] pulse-neon" />
          <span className="font-vault-label uppercase tracking-[0.2em] phone:hidden">
            Click for the details
          </span>
          <span className="font-vault-label hidden uppercase tracking-[0.2em] phone:inline">
            Tap for the details
          </span>
        </div>
      </div>
    </div>
  );
}
