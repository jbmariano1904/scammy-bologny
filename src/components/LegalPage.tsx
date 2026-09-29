import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap } from "@/components/CategoryHeader";
import { useAuth } from "@/hooks/useAuth";

/** Shared layout for /privacy and /terms: eyebrow, title, date, and long-form sections. */
export function LegalPage({
  eyebrow,
  title,
  updated,
  missing,
  children,
}: {
  eyebrow: string;
  title: string;
  /** Human date of the last real change to the text, e.g. "29 September 2026". */
  updated: string;
  /** Labels of the admin-editable legal fields that are still empty. */
  missing: string[];
  children: ReactNode;
}) {
  const { isAdmin } = useAuth();

  return (
    <PageShell>
      <ProtoWrap>
        <article className="max-w-[760px] pb-24 pt-14">
          <div className="mb-[14px] flex items-center gap-[11px]">
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
            <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">{eyebrow}</span>
          </div>
          <h1 className="display-font text-[clamp(30px,4.4vw,62px)] font-black uppercase leading-[0.96] tracking-[-0.045em] text-foreground">
            {title}
          </h1>
          <p className="font-mono mt-5 text-[10px] uppercase tracking-[0.2em] text-[#5f5657]">
            Last updated {updated}
          </p>

          {isAdmin && missing.length > 0 && (
            <p className="mt-8 rounded-md border border-[rgba(255,45,26,0.35)] bg-[rgba(255,45,26,0.06)] px-4 py-3 text-[12px] leading-[1.7] text-[#c9c1c2]">
              <span className="text-neon">Only admins see this.</span> Still empty, so left off this
              page: {missing.join(", ")}. Fill them in under{" "}
              <Link to="/admin" className="text-neon underline">
                Admin → Site content → Legal
              </Link>
              .
            </p>
          )}

          <div className="legal-body mt-12">{children}</div>
        </article>
      </ProtoWrap>
    </PageShell>
  );
}
