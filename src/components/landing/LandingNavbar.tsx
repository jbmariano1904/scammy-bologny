import { useRef, useState, useEffect, useCallback } from "react";
import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { VINTED_URL } from "@/lib/cards";

const links = [
  { to: "/", label: "Home" },
  { to: "/benfica", label: "Benfica" },
  { to: "/vault", label: "The Vault" },
  { to: "/football", label: "Shop" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

const ACTIVE_INDEX = 0;

export function LandingNavbar() {
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [beamLeft, setBeamLeft] = useState<number | null>(null);

  const moveTo = useCallback((el: HTMLAnchorElement | null) => {
    const nav = navRef.current;
    if (!nav || !el) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = el.getBoundingClientRect();
    setBeamLeft(linkRect.left - navRect.left + linkRect.width / 2);
  }, []);

  const moveToActive = useCallback(() => {
    moveTo(linkRefs.current[ACTIVE_INDEX]);
  }, [moveTo]);

  useEffect(() => {
    moveToActive();
    window.addEventListener("resize", moveToActive);
    return () => window.removeEventListener("resize", moveToActive);
  }, [moveToActive]);

  return (
    <nav
      ref={navRef}
      className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-6 py-5 md:px-12"
      style={{
        background: "linear-gradient(180deg, rgba(4,3,4,.86), rgba(4,3,4,.2) 70%, transparent)",
        backdropFilter: "blur(14px)",
      }}
    >
      <Link
        to="/"
        className="flex shrink-0 items-center gap-2 opacity-90 transition-opacity hover:opacity-100"
      >
        <LogoMark className="h-7 w-7" glow={false} />
      </Link>

      <div
        className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-9 md:flex"
        onPointerLeave={moveToActive}
      >
        {links.map((link, i) => (
          <Link
            key={link.to}
            to={link.to}
            ref={(el) => {
              linkRefs.current[i] = el;
            }}
            onPointerEnter={(e) => moveTo(e.currentTarget)}
            className="font-landing-body text-[12.5px] text-[#a9a0a1] transition-colors duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:text-foreground"
            style={{ textShadow: "0 1px 10px rgba(0,0,0,.8)" }}
          >
            {link.label}
          </Link>
        ))}
      </div>

      <a
        href={VINTED_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-landing-body inline-flex shrink-0 items-center gap-1.5 text-xs text-neon opacity-85 transition-opacity hover:opacity-100"
      >
        Shop on Vinted <ExternalLink className="h-3 w-3" />
      </a>

      <div className="landing-navbeam">
        {beamLeft !== null && <i style={{ left: `${beamLeft}px` }} />}
      </div>
    </nav>
  );
}
