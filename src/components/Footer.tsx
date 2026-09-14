import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { VINTED_URL } from "@/lib/cards";

const navLinks = [
  { to: "/benfica", label: "Benfica" },
  { to: "/football", label: "Football" },
  { to: "/tcg", label: "TCG" },
  { to: "/boxes-cases", label: "Boxes & Cases" },
  { to: "/mystery-packs", label: "Mystery Packs" },
  { to: "/vault", label: "The Vault" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

/**
 * Literal port of entrega/prototipos/10-rodape.html — three lines only: the call block, one nav
 * row, and the base row. No newsletter, no headed columns, no repeated trust strip.
 */
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="glow" />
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
          {navLinks.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="footer-base font-mono">
          <span>© {new Date().getFullYear()} Scammy Collectors · Portugal</span>
          <div className="mid">
            <a
              href="https://instagram.com/scammycollectors"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram
            </a>
            <a href={VINTED_URL} target="_blank" rel="noopener noreferrer">
              Vinted
            </a>
            <Link to="/contact">Privacy</Link>
            <Link to="/contact">Terms</Link>
          </div>
          <span>Verified by hand</span>
        </div>

        <p className="footer-disc">
          Independent collector and seller. All trademarks and card images belong to their
          respective owners.
        </p>
      </div>
    </footer>
  );
}
