import type { ReactNode } from "react";
import { PageShell } from "@/components/PageShell";

/** The panel every /account sign-in page sits in: eyebrow, title, a line, then the form. */
export function AccountFrame({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PageShell hideStickyCta>
      <section className="flex min-h-[80vh] items-center px-4 py-24 md:px-6">
        <div className="card-fiche account-frame surface-glass mx-auto w-full max-w-md rounded-xl p-8">
          <div className="eyeb">
            <i />
            <span>{eyebrow}</span>
          </div>
          <h1 className="display-font account-title">{title}</h1>
          {lead && <p className="note">{lead}</p>}
          {children}
        </div>
      </section>
    </PageShell>
  );
}
