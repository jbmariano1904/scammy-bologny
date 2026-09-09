import { Link } from "@tanstack/react-router";
import {
  Instagram,
  Mail,
  ExternalLink,
  Star,
  Package,
  MapPin,
  ShieldCheck,
  Truck,
  MessageCircle,
} from "lucide-react";
import { LogoMark, LogoText } from "./Logo";
import { VINTED_URL } from "@/lib/data";

export function Footer() {
  return (
    <footer className="relative mt-32 border-t border-border bg-[oklch(0.06_0.005_20)]">
      <div className="divider-neon absolute top-0 left-0 right-0" />

      {/* Trust strip */}
      <div className="border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 md:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--neon)]/40 text-neon">
              <Star className="h-5 w-5 fill-current" />
            </div>
            <div>
              <div className="display-font text-sm font-bold text-chrome">5.0 ★ Vinted</div>
              <div className="text-xs text-muted-foreground">
                Top-rated seller, 100% positive reviews
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--neon)]/40 text-neon">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="display-font text-sm font-bold text-chrome">
                Tracked & Protected Shipping
              </div>
              <div className="text-xs text-muted-foreground">Every order, every time</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--neon)]/40 text-neon">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <div className="display-font text-sm font-bold text-chrome inline-flex items-center gap-2">
                Based in Portugal
                <PortugalFlag className="h-3.5 w-5 rounded-[2px] shadow-sm" />
              </div>
              <div className="text-xs text-muted-foreground">
                Ships nationwide &amp; across the EU
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--neon)]/40 text-neon">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="display-font text-sm font-bold text-chrome">Buyer Protection</div>
              <div className="text-xs text-muted-foreground">
                Secure checkout via Vinted guarantee
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
        <div className="grid gap-12 md:grid-cols-5">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <LogoMark className="h-14 w-14" />
              <LogoText className="h-12" />
            </div>
            <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
              Portugal's premium destination for sports cards, Benfica collectibles and curated TCG.
              The only thing we're ripping off is card packs.
            </p>
            <div className="mt-6 space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 text-neon" />
                <span>CTT tracked shipping — 1-3 business days in PT</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-neon" />
                <span>Every card sleeved, top-loaded &amp; bubble-wrapped</span>
              </div>
              <div className="flex items-center gap-2">
                <MessageCircle className="h-3.5 w-3.5 text-neon" />
                <span>DM us anytime — we usually reply within an hour</span>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <a
                href={VINTED_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold btn-neon"
              >
                Vinted Store
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border hover:border-[var(--neon)] hover:text-neon transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href="mailto:hello@scammycollectors.pt"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border hover:border-[var(--neon)] hover:text-neon transition-colors"
                aria-label="Email"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="display-font text-sm font-bold uppercase tracking-[0.4em] text-chrome mb-4">
              Shop
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  to="/benfica"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Benfica
                </Link>
              </li>
              <li>
                <Link
                  to="/football"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Football
                </Link>
              </li>
              <li>
                <Link to="/tcg" className="text-muted-foreground hover:text-neon transition-colors">
                  TCG
                </Link>
              </li>
              <li>
                <Link
                  to="/vinted"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Vinted Store
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="display-font text-sm font-bold uppercase tracking-[0.4em] text-chrome mb-4">
              Brand
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  to="/about"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Our Story
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Contact
                </Link>
              </li>
              <li>
                <a
                  href={VINTED_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Sell to Us
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="display-font text-sm font-bold uppercase tracking-[0.4em] text-chrome mb-4">
              Help
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href={VINTED_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Shipping &amp; Returns
                </a>
              </li>
              <li>
                <a
                  href={VINTED_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Buyer Protection
                </a>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  Authenticity
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="text-muted-foreground hover:text-neon transition-colors"
                >
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground inline-flex items-center gap-1.5 flex-wrap">
            © {new Date().getFullYear()} Scammy Collectors · Lisboa, Portugal
            <PortugalFlag className="h-3 w-[18px] rounded-[2px] inline-block" />· All trademarks
            belong to their respective owners.
          </p>
          <p className="text-xs text-muted-foreground display-font tracking-[0.4em] uppercase">
            The only thing we rip off — is packs.
          </p>
        </div>
      </div>
    </footer>
  );
}

function PortugalFlag({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 400"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Portugal flag"
      className={className}
    >
      <rect width="240" height="400" fill="#006600" />
      <rect x="240" width="360" height="400" fill="#FF0000" />
      <circle cx="240" cy="200" r="72" fill="#FFD700" stroke="#000" strokeWidth="2" />
      <circle cx="240" cy="200" r="56" fill="#FF0000" stroke="#000" strokeWidth="1.5" />
    </svg>
  );
}
