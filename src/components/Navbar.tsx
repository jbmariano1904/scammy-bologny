import { Link, useLocation } from "@tanstack/react-router";
import { Menu, Search, X, ExternalLink, Shield } from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
import { LogoMark } from "./Logo";
import { useSiteSettings } from "@/lib/siteSettings";
import { useAccount } from "@/lib/account";
import { UserRound } from "lucide-react";
import { SHOW_MYSTERY_PACKS } from "@/lib/site";
import { SearchDialog } from "./SearchDialog";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";

const allShopItems = [
  { to: "/football", label: "Football" },
  { to: "/tcg", label: "TCG" },
  { to: "/boxes-cases", label: "Boxes & Cases" },
  { to: "/mystery-packs", label: "Mystery Packs" },
] as const;
const shopItems = allShopItems.filter((item) => SHOW_MYSTERY_PACKS || item.to !== "/mystery-packs");

const mainLinks = [
  { to: "/", label: "Home" },
  { to: "/benfica", label: "Benfica" },
  { to: "/vault", label: "The Vault" },
] as const;

const afterShopLinks = [
  { to: "/vinted", label: "Vinted" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

/** Number of desktop nav slots before the Shop trigger — used to index itemRefs. */
const SHOP_SLOT = mainLinks.length;

function isPathActive(pathname: string, to: string, exact = false) {
  return exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
}

function isShopActive(pathname: string) {
  return shopItems.some((item) => isPathActive(pathname, item.to));
}

const navLinkClass =
  "text-[12.5px] text-[#a9a0a1] transition-colors duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:text-foreground";
const navLinkActiveClass =
  "text-[12.5px] text-foreground transition-colors duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)]";

const shopTriggerClass =
  "group inline-flex h-auto w-max items-center justify-center gap-1 whitespace-nowrap bg-transparent px-0 py-0 text-[12.5px] font-normal transition-colors duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:bg-transparent hover:text-foreground focus:bg-transparent focus:text-foreground focus:outline-none data-[state=open]:bg-transparent data-[state=open]:text-foreground data-[state=open]:hover:bg-transparent data-[state=open]:focus:bg-transparent";

const mobileLinkClass =
  "px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors";
const mobileLinkActiveClass =
  "px-4 py-3 text-sm font-medium text-neon bg-accent/40 rounded-md border border-[oklch(0.58_0.24_25/0.3)]";

export function Navbar() {
  const { vinted } = useSiteSettings();
  const [open, setOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { isAdmin, user, profile } = useAccount();
  const accountLabel = profile ? `@${profile.handle}` : "Account";
  const location = useLocation();

  const rowRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const [beam, setBeam] = useState<{ left: number; width: number } | null>(null);

  const moveTo = useCallback((el: HTMLElement | null) => {
    const row = rowRef.current;
    if (!row || !el) return;
    const rowRect = row.getBoundingClientRect();
    const targetRect = el.getBoundingClientRect();
    // The rail tracks the width of the label, not of the whole hit area — the padding is there
    // for the pointer, not for the light.
    const cs = getComputedStyle(el);
    const textWidth =
      targetRect.width - parseFloat(cs.paddingLeft || "0") - parseFloat(cs.paddingRight || "0");
    setBeam({
      left: targetRect.left - rowRect.left + targetRect.width / 2,
      width: Math.max(28, textWidth),
    });
  }, []);

  const moveToActive = useCallback(() => {
    const pathname = location.pathname;

    const mainIndex = mainLinks.findIndex((link, i) => isPathActive(pathname, link.to, i === 0));
    if (mainIndex !== -1) {
      moveTo(itemRefs.current[mainIndex]);
      return;
    }
    if (isShopActive(pathname)) {
      moveTo(itemRefs.current[SHOP_SLOT]);
      return;
    }
    const afterIndex = afterShopLinks.findIndex((link) => isPathActive(pathname, link.to));
    if (afterIndex !== -1) {
      moveTo(itemRefs.current[SHOP_SLOT + 1 + afterIndex]);
      return;
    }
    setBeam(null);
  }, [location.pathname, moveTo]);

  useEffect(() => {
    moveToActive();
    window.addEventListener("resize", moveToActive);
    return () => window.removeEventListener("resize", moveToActive);
  }, [moveToActive]);

  // Keep the beam pinned under "Shop" for as long as its dropdown is open, regardless of
  // where the pointer wanders inside the panel.
  useEffect(() => {
    if (shopOpen) moveTo(itemRefs.current[SHOP_SLOT]);
  }, [shopOpen, moveTo]);

  // Ctrl+K / Cmd+K opens search from anywhere; preventDefault stops the browser's own shortcut.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(false);
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header
      className="fixed inset-x-0 top-0 z-50"
      style={{
        background: "linear-gradient(180deg, rgba(4,3,4,.86), rgba(4,3,4,.2) 70%, transparent)",
        backdropFilter: "blur(14px)",
      }}
    >
      <div ref={rowRef} className="relative flex items-center justify-between px-6 py-5 md:px-12">
        <Link
          to="/"
          className="flex shrink-0 items-center opacity-90 transition-opacity hover:opacity-100"
        >
          <img
            src="/brand/scammy-text-nav.webp"
            alt="Scammy Collectors"
            className="hidden h-7 w-auto sm:block xl:h-8"
          />
          <LogoMark className="h-8 w-8 sm:hidden" glow={false} />
        </Link>

        <nav
          aria-label="Primary"
          className="absolute left-1/2 z-10 hidden -translate-x-1/2 items-center gap-9 lg:flex"
          onPointerLeave={() => {
            if (!shopOpen) moveToActive();
          }}
        >
          {mainLinks.map((link, i) => (
            <Link
              key={link.to}
              to={link.to}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              onPointerEnter={(e) => moveTo(e.currentTarget)}
              className={
                isPathActive(location.pathname, link.to, i === 0)
                  ? navLinkActiveClass
                  : navLinkClass
              }
              style={{ textShadow: "0 1px 10px rgba(0,0,0,.8)" }}
            >
              {link.label}
            </Link>
          ))}

          <NavigationMenu
            value={shopOpen ? "shop" : ""}
            onValueChange={(value) => setShopOpen(value === "shop")}
          >
            <NavigationMenuList>
              <NavigationMenuItem value="shop">
                <NavigationMenuTrigger
                  ref={(el) => {
                    itemRefs.current[SHOP_SLOT] = el;
                  }}
                  onPointerEnter={(e) => moveTo(e.currentTarget)}
                  className={`${shopTriggerClass} ${
                    isShopActive(location.pathname) ? "text-foreground" : "text-[#a9a0a1]"
                  }`}
                  style={{ textShadow: "0 1px 10px rgba(0,0,0,.8)" }}
                >
                  Shop
                </NavigationMenuTrigger>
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

          {afterShopLinks.map((link, i) => (
            <Link
              key={link.to}
              to={link.to}
              ref={(el) => {
                itemRefs.current[SHOP_SLOT + 1 + i] = el;
              }}
              onPointerEnter={(e) => moveTo(e.currentTarget)}
              className={
                isPathActive(location.pathname, link.to) ? navLinkActiveClass : navLinkClass
              }
              style={{ textShadow: "0 1px 10px rgba(0,0,0,.8)" }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-4">
          <button
            type="button"
            aria-label="Search the catalogue"
            aria-haspopup="dialog"
            aria-keyshortcuts="Control+K Meta+K"
            onClick={() => {
              setOpen(false);
              setSearchOpen(true);
            }}
            className="inline-flex h-10 w-10 items-center justify-center text-[#a9a0a1] transition-colors hover:text-foreground lg:h-8 lg:w-8"
          >
            <Search className="h-4 w-4" />
          </button>
          {isAdmin && (
            <Link
              to="/admin"
              className="hidden lg:inline-flex items-center gap-1.5 text-xs text-neon opacity-85 transition-opacity hover:opacity-100"
            >
              <Shield className="h-3.5 w-3.5" /> Admin
            </Link>
          )}
          <Link
            to={user ? "/account" : "/account/sign-in"}
            className="hidden lg:inline-flex max-w-[160px] items-center gap-1.5 truncate text-xs text-[#a9a0a1] transition-colors hover:text-foreground"
          >
            <UserRound className="h-3.5 w-3.5 shrink-0" /> {accountLabel}
          </Link>
          <a
            href={vinted.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:inline-flex items-center gap-1.5 text-xs text-neon opacity-85 transition-opacity hover:opacity-100"
          >
            Shop on Vinted <ExternalLink className="h-3 w-3" />
          </a>
          <button
            onClick={() => setOpen(!open)}
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-md border border-border"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <div className="landing-navbeam">
          {beam !== null && <i style={{ left: `${beam.left}px`, width: `${beam.width}px` }} />}
        </div>
      </div>

      {open && (
        <div className="lg:hidden surface-glass border-t border-border">
          <nav className="flex flex-col p-4 gap-1">
            {mainLinks.map((link, i) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className={
                  isPathActive(location.pathname, link.to, i === 0)
                    ? mobileLinkActiveClass
                    : mobileLinkClass
                }
              >
                {link.label}
              </Link>
            ))}

            <p className="display-font mt-2 px-4 pb-1 pt-3 text-xs uppercase tracking-[0.4em] text-neon">
              Shop
            </p>
            {shopItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={
                  isPathActive(location.pathname, item.to) ? mobileLinkActiveClass : mobileLinkClass
                }
              >
                {item.label}
              </Link>
            ))}

            <div className="divider-neon my-2" />

            {afterShopLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className={
                  isPathActive(location.pathname, link.to) ? mobileLinkActiveClass : mobileLinkClass
                }
              >
                {link.label}
              </Link>
            ))}

            <Link
              to={user ? "/account" : "/account/sign-in"}
              onClick={() => setOpen(false)}
              className={
                location.pathname.startsWith("/account") ? mobileLinkActiveClass : mobileLinkClass
              }
            >
              {accountLabel}
            </Link>

            <a
              href={vinted.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 px-4 py-3 text-center rounded-md text-sm font-semibold btn-neon"
            >
              Shop on Vinted
            </a>
          </nav>
        </div>
      )}

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
