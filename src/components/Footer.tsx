import { Link } from "@tanstack/react-router";
import { Instagram, Mail, ExternalLink } from "lucide-react";
import { LogoMark, LogoText } from "./Logo";
import { VINTED_URL } from "@/lib/data";

export function Footer() {
  return (
    <footer className="relative mt-32 border-t border-border bg-[oklch(0.06_0.005_20)]">
      <div className="divider-neon absolute top-0 left-0 right-0" />
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <LogoMark className="h-14 w-14" />
              <LogoText className="h-12" />
            </div>
            <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
              Portugal's premium destination for sports cards, Benfica collectibles and curated TCG.
              The only thing we're ripping off is card packs.
            </p>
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
            <h4 className="display-font text-sm font-bold uppercase tracking-widest text-chrome mb-4">
              Shop
            </h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/benfica" className="text-muted-foreground hover:text-neon transition-colors">Benfica</Link></li>
              <li><Link to="/football" className="text-muted-foreground hover:text-neon transition-colors">Football</Link></li>
              <li><Link to="/tcg" className="text-muted-foreground hover:text-neon transition-colors">TCG</Link></li>
              <li><Link to="/vinted" className="text-muted-foreground hover:text-neon transition-colors">Vinted Store</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="display-font text-sm font-bold uppercase tracking-widest text-chrome mb-4">
              Brand
            </h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/about" className="text-muted-foreground hover:text-neon transition-colors">Our Story</Link></li>
              <li><Link to="/contact" className="text-muted-foreground hover:text-neon transition-colors">Contact</Link></li>
              <li><a href={VINTED_URL} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-neon transition-colors">Sell to Us</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Scammy Collectors. Made in Portugal 🇵🇹
          </p>
          <p className="text-xs text-muted-foreground display-font tracking-widest uppercase">
            The only thing we rip off — is packs.
          </p>
        </div>
      </div>
    </footer>
  );
}
