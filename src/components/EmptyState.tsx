import type { ReactNode } from "react";

/**
 * The "nothing here" state for the category pages. Deliberately not a box: the prototypes never
 * draw a light surface or a dashed frame anywhere, so this is type on the page background, in the
 * same register as the category lead — an eyebrow rule, a line, and an optional way back.
 */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="py-[90px]">
      <div className="mb-[14px] flex items-center gap-[11px]">
        <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
        <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">Empty shelf</span>
      </div>
      <p className="display-font text-[clamp(22px,2.8vw,40px)] font-extrabold uppercase leading-[1.05] tracking-[-0.035em] text-foreground">
        {children}
      </p>
      {action && <div className="mt-[22px]">{action}</div>}
    </div>
  );
}

/** The discreet text link used inside an EmptyState — same weight as the filter row above it. */
export const emptyStateLinkClass =
  "inline-flex text-[10px] uppercase tracking-[0.14em] text-[#968c8d] border-b border-[rgba(255,255,255,0.11)] pb-1 transition-colors duration-500 hover:text-foreground hover:border-[#ff2d1a]";
