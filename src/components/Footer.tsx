import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useSiteSettings } from "@/lib/siteSettings";
import { SHOW_MYSTERY_PACKS } from "@/lib/site";
import { ClubPicker } from "@/components/ClubPicker";

const allNavLinks = [
  { to: "/benfica", label: "Benfica" },
  { to: "/football", label: "Football" },
  { to: "/tcg", label: "TCG" },
  { to: "/boxes-cases", label: "Boxes & Cases" },
  { to: "/mystery-packs", label: "Mystery Packs" },
  { to: "/vault", label: "The Vault" },
  { to: "/sold", label: "Sold archive" },
  { to: "/find-sell", label: "Find or sell" },
  { to: "/appraise", label: "Appraise my card" },
  { to: "/pull-of-the-week", label: "Pull of the week" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;
const navLinks = allNavLinks.filter((l) => SHOW_MYSTERY_PACKS || l.to !== "/mystery-packs");

/**
 * Literal port of entrega/prototipos/10-rodape.html — three lines only: the call block, one nav
 * row, and the base row. No newsletter, no headed columns, no repeated trust strip.
 */
export function Footer() {
  const { vinted, contact, shop } = useSiteSettings();
  // The break room only exists while it's switched on.
  const links = shop.breaks_enabled
    ? [...navLinks, { to: "/breaks" as const, label: "Breaks" }]
    : navLinks;
  return (
    <footer className="site-footer">
      <div className="footer-wrap">
        <div className="footer-call">
          <h2 className="display-font">
            Collect what
            <br />
            <em>matters</em>
          </h2>
          <Link to="/">
            Browse the collection <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <nav className="footer-nav">
          {links.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="footer-base font-mono">
          <span>© {new Date().getFullYear()} Scammy Collectors · Portugal</span>
          <div className="mid">
            <a href={contact.instagram_url} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href={vinted.url} target="_blank" rel="noopener noreferrer">
              Vinted
            </a>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </div>
          <span>Verified by hand</span>
        </div>

        <ClubPicker lazy className="pb-[14px]" />

        <p className="footer-disc">
          Independent collector and seller. All trademarks and card images belong to their
          respective owners.
        </p>
      </div>
    </footer>
  );
}
