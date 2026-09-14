import { createLink } from "@tanstack/react-router";
import { forwardRef } from "react";

/**
 * Literal port of `.chip`/`.chip.on` from entrega/prototipos/03-football-tcg-boxes-mystery.html,
 * section B. Shared by every category filter row on the site (football leagues, tcg types,
 * boxes & cases, mystery packs, benfica sets) so they stay visually coherent.
 */
const BaseFilterChip = forwardRef<
  HTMLAnchorElement,
  React.AnchorHTMLAttributes<HTMLAnchorElement> & { active?: boolean; count?: number }
>(({ active, count, className, style, children, ...props }, ref) => (
  <a
    ref={ref}
    {...props}
    style={{ transition: "all .4s", ...style }}
    className={`rounded-full border px-[15px] py-[9px] text-[10px] uppercase tracking-[0.14em] ${
      active
        ? "border-[#ff2d1a] bg-[rgba(255,45,26,0.12)] text-white shadow-[0_0_18px_rgba(255,45,26,0.18)]"
        : "border-[rgba(255,255,255,0.11)] bg-transparent text-[#968c8d] hover:text-white"
    } ${className ?? ""}`}
  >
    {children}
    {count !== undefined && <span className="text-[#5f5657]"> {count}</span>}
  </a>
));
BaseFilterChip.displayName = "BaseFilterChip";

export const FilterChip = createLink(BaseFilterChip);
