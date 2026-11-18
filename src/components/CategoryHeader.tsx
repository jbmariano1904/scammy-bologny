import type { ReactNode } from "react";

/**
 * Literal port of `.wrap` from entrega/prototipos/03-football-tcg-boxes-mystery.html — the
 * shared page container for every category listing page.
 */
export function ProtoWrap({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto max-w-[1560px] px-[34px] max-[820px]:px-[18px] ${className}`}>
      {children}
    </div>
  );
}

/**
 * Literal port of `.head`/`.eyeb` from the same prototype — used at the top of every category
 * listing page (football, tcg, boxes & cases, mystery packs).
 */
export function CategoryHead({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: ReactNode;
  description: string;
}) {
  return (
    <div className="pb-[26px] pt-[52px]">
      <div className="mb-[14px] flex items-center gap-[11px]">
        <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
        <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">{eyebrow}</span>
      </div>
      <h1 className="display-font text-[clamp(32px,5vw,72px)] font-black uppercase leading-[0.92] tracking-[-0.05em] [overflow-wrap:anywhere]">
        {title}
      </h1>
      <p className="mt-[14px] max-w-[48ch] text-[12.5px] leading-[1.8] text-[#968c8d]">
        {description}
      </p>
    </div>
  );
}
