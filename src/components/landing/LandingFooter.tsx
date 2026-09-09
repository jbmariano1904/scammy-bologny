import { Link } from "@tanstack/react-router";
import { Instagram, Mail, ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { VINTED_URL } from "@/lib/cards";

const shopLinks = [
  { to: "/benfica", label: "Benfica" },
  { to: "/football", label: "Football" },
  { to: "/tcg", label: "TCG" },
] as const;

const brandLinks = [
  { to: "/vault", label: "The Vault" },
  { to: "/about", label: "Our Story" },
  { to: "/contact", label: "Contact" },
] as const;

export function LandingFooter() {
  return (
    <footer className="relative z-[16] border-t border-white/[0.12] bg-[#040304] px-6 pb-10 pt-16 md:px-10">
      <div className="mx-auto grid max-w-[1400px] gap-12 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div>
          <LogoMark className="h-9 w-9" glow={false} />
          <p className="font-landing-body mt-5 max-w-[34ch] text-[13px] leading-[1.85] text-[#a49a9b]">
            Portugal&rsquo;s vault for sports cards, Benfica collectibles and curated TCG. Where the
            only thing we&rsquo;re ripping off is card packs.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] text-[#a49a9b] transition-colors duration-500 hover:border-[rgba(255,45,26,.5)] hover:text-neon"
            >
              <Instagram className="h-3.5 w-3.5" />
            </a>
            <a
              href="mailto:hello@scammycollectors.pt"
              aria-label="Email"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] text-[#a49a9b] transition-colors duration-500 hover:border-[rgba(255,45,26,.5)] hover:text-neon"
            >
              <Mail className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div>
          <p className="font-landing-mono text-[9.5px] uppercase tracking-[0.34em] text-[#6d6465]">
            Shop
          </p>
          <ul className="font-landing-body mt-4 space-y-2.5 text-[13px]">
            {shopLinks.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-[#a49a9b] transition-colors duration-300 hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="font-landing-mono text-[9.5px] uppercase tracking-[0.34em] text-[#6d6465]">
            Brand
          </p>
          <ul className="font-landing-body mt-4 space-y-2.5 text-[13px]">
            {brandLinks.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-[#a49a9b] transition-colors duration-300 hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start md:items-end md:justify-end">
          <a
            href={VINTED_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-landing-body inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.045] px-5 py-2.5 text-[11.5px] text-foreground no-underline transition-all duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:border-[rgba(255,45,26,.6)] hover:shadow-[0_0_22px_rgba(255,45,26,.26)]"
          >
            Shop on Vinted <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <div className="mx-auto mt-12 flex max-w-[1400px] flex-col items-center justify-between gap-3 border-t border-white/[0.12] pt-6 md:flex-row">
        <p className="font-landing-mono text-[9px] uppercase tracking-[0.28em] text-[#6d6465]">
          © {new Date().getFullYear()} Scammy Collectors · Lisboa
        </p>
        <p className="font-landing-mono text-[9px] uppercase tracking-[0.28em] text-[#6d6465]">
          The only thing we rip off — is packs.
        </p>
      </div>
    </footer>
  );
}
