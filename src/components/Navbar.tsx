import { Link } from "@tanstack/react-router";
import { Menu, Search, X, ExternalLink, Shield } from "lucide-react";
import { useState, useEffect } from "react";
import { LogoMark, LogoText } from "./Logo";
import { VINTED_URL } from "@/lib/cards";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate, useLocation } from "@tanstack/react-router";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";

const shopItems = [
  { to: "/football", label: "Football" },
  { to: "/tcg", label: "TCG" },
  { to: "/boxes-cases", label: "Boxes & Cases" },
  { to: "/mystery-packs", label: "Mystery Packs" },
] as const;

const navItems = [
  { to: "/", label: "Home" },
  { to: "/benfica", label: "Benfica" },
  { to: "/vault", label: "The Vault" },
] as const;

const navItemsAfterShop = [
  { to: "/vinted", label: "Vinted" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

const navLinkClass =
  "whitespace-nowrap px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors relative group";
const navLinkActiveClass = "whitespace-nowrap px-4 py-2 text-sm font-medium text-neon relative";

const shopTriggerClass =
  "group inline-flex h-9 w-max items-center justify-center gap-1 whitespace-nowrap rounded-md bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus:bg-transparent focus:text-foreground focus:outline-none data-[state=open]:bg-transparent data-[state=open]:text-neon data-[state=open]:hover:bg-transparent data-[state=open]:focus:bg-transparent";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearchClick = async () => {
    if (location.pathname !== "/") {
      await navigate({ to: "/" });
    }
    // Wait a tick for navigation/render, then scroll + focus
    requestAnimationFrame(() => {
      const shop = document.getElementById("shop");
      if (shop) shop.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        const input = document.querySelector<HTMLInputElement>('#shop input[type="search"]');
        input?.focus();
      }, 400);
    });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "surface-glass border-b border-border/60" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 md:px-6">
        <Link to="/" className="group ml-4 flex shrink-0 items-center gap-3 md:ml-8">
          <LogoMark className="h-16 w-16 shrink-0 transition-transform group-hover:scale-110 md:h-20 md:w-20" />
          <LogoText className="hidden h-12 shrink-0 sm:block md:h-16" />
        </Link>

        <nav className="hidden lg:flex lg:shrink-0 items-center gap-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={navLinkClass}
              activeProps={{ className: navLinkActiveClass }}
              activeOptions={{ exact: item.to === "/" }}
            >
              {item.label}
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-px w-0 bg-[var(--neon-bright)] group-hover:w-3/4 transition-all duration-300" />
            </Link>
          ))}

          <NavigationMenu>
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuTrigger className={shopTriggerClass}>Shop</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="surface-glass min-w-[220px] rounded-md border border-border p-1.5">
                    {shopItems.map((item) => (
                      <NavigationMenuLink key={item.to} asChild>
                        <Link
                          to={item.to}
                          className="block whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-[oklch(0.58_0.24_25/0.1)] hover:text-foreground"
                        >
                          {item.label}
                        </Link>
                      </NavigationMenuLink>
                    ))}
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>

          {navItemsAfterShop.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={navLinkClass}
              activeProps={{ className: navLinkActiveClass }}
            >
              {item.label}
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-px w-0 bg-[var(--neon-bright)] group-hover:w-3/4 transition-all duration-300" />
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <button
            aria-label="Search"
            onClick={handleSearchClick}
            className="hidden md:inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground hover:border-[var(--neon)] transition-colors"
          >
            <Search className="h-4 w-4" />
          </button>
          {isAdmin && (
            <Link
              to="/admin"
              className="hidden md:inline-flex items-center gap-2 px-3 py-2 rounded-md text-sm font-semibold border border-[var(--neon)] text-neon hover:bg-[oklch(0.58_0.24_25/0.1)] whitespace-nowrap"
            >
              <Shield className="h-3.5 w-3.5" /> Admin
            </Link>
          )}
          <a
            href={VINTED_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold btn-neon whitespace-nowrap"
          >
            Shop on Vinted
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={() => setOpen(!open)}
            className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-md border border-border"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden surface-glass border-t border-border">
          <nav className="flex flex-col p-4 gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors"
                activeProps={{
                  className:
                    "px-4 py-3 text-sm font-medium text-neon bg-accent/40 rounded-md border border-[oklch(0.58_0.24_25/0.3)]",
                }}
                activeOptions={{ exact: item.to === "/" }}
              >
                {item.label}
              </Link>
            ))}

            <p className="display-font mt-2 px-4 pb-1 pt-3 text-xs uppercase tracking-[0.3em] text-neon">
              Shop
            </p>
            {shopItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors"
                activeProps={{
                  className:
                    "px-4 py-3 text-sm font-medium text-neon bg-accent/40 rounded-md border border-[oklch(0.58_0.24_25/0.3)]",
                }}
              >
                {item.label}
              </Link>
            ))}

            <div className="divider-neon my-2" />

            {navItemsAfterShop.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors"
                activeProps={{
                  className:
                    "px-4 py-3 text-sm font-medium text-neon bg-accent/40 rounded-md border border-[oklch(0.58_0.24_25/0.3)]",
                }}
              >
                {item.label}
              </Link>
            ))}

            <a
              href={VINTED_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 px-4 py-3 text-center rounded-md text-sm font-semibold btn-neon"
            >
              Shop on Vinted
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
