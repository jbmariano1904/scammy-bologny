import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export function VaultEmptyState() {
  return (
    <div
      className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{
        background:
          "radial-gradient(70% 52% at 50% 106%, rgba(150,16,20,.35), transparent 72%), linear-gradient(180deg, #2a080b 0%, #0a0203 100%)",
      }}
    >
      <img src="/brand/scammy-text.webp" alt="Scammy Collectors" className="h-auto w-48 md:w-64" />
      <div className="divider-neon mt-8 h-px w-24" />
      <p className="font-vault-label mt-8 text-xs uppercase tracking-[0.4em] text-neon">
        The Vault
      </p>
      <h1 className="display-font mt-3 max-w-xl text-3xl font-black text-chrome md:text-4xl">
        The curation&apos;s on pause.
      </h1>
      <p className="font-vault-body mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
        No hand-picked pieces on stage yet. Check back soon, or head to the shop and see what&apos;s
        up for grabs right now.
      </p>
      <Link
        to="/"
        className="btn-neon mt-8 inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold"
      >
        Go to the shop
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
