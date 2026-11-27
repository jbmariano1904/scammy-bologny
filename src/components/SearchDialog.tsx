import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import {
  displayTitle,
  availableCards,
  cardParallel,
  cardPlayers,
  cardTeams,
  cardsQueryOptions,
  normalise,
  type Card,
} from "@/lib/cards";
import { categoryKind, categoryLabel } from "@/lib/card-options";
import { SHOW_MYSTERY_PACKS } from "@/lib/site";
import { ThumbImg } from "@/components/ThumbImg";
import { matchesAll, queryWords } from "@/lib/cardSearch";

/** What the piece is, from the row's category: Card, Box, Case or Pack. */
function pieceKind(card: Pick<Card, "category" | "subcategory">): string {
  const kind = categoryKind(card.category);
  if (kind === "pack") return "Pack";
  if (kind === "box") return card.subcategory === "Cases" ? "Case" : "Box";
  return "Card";
}

/** Typing exactly one of these offers a link to the full listing under the count. */
const CATEGORY_LINKS = {
  benfica: { to: "/benfica", label: "Benfica" },
  football: { to: "/football", label: "Football" },
  tcg: { to: "/tcg", label: "TCG" },
  boxes: { to: "/boxes-cases", label: "Boxes & Cases" },
  mystery: { to: "/mystery-packs", label: "Mystery Packs" },
} as const;

type Indexed = {
  card: Card;
  /** Everything searchable, normalised once: title, players, teams, collection, parallel. */
  haystack: string;
  players: string[];
  title: string;
  secondary: string;
  createdAt: string;
};

function index(cards: Card[]): Indexed[] {
  return availableCards(cards).map((card) => {
    const players = cardPlayers(card).map(normalise);
    const teams = cardTeams(card).map(normalise);
    const title = normalise(card.title);
    const collection = normalise(card.collection ?? "");
    const parallel = normalise(cardParallel(card) ?? "");
    return {
      card,
      haystack: [title, ...players, ...teams, collection, parallel].join(" "),
      players,
      title,
      secondary: [collection, ...teams].join(" "),
      // Not on the Card type (the admin form derives from it), but select("*") brings it back.
      createdAt: (card as Card & { created_at?: string }).created_at ?? "",
    };
  });
}

/** 0 = a player's name starts with the query, 1 = title, 2 = collection/team, 3 = spread across fields. */
function rank(item: Indexed, query: string): number {
  if (item.players.some((p) => p.startsWith(query))) return 0;
  if (item.title.includes(query)) return 1;
  if (item.secondary.includes(query)) return 2;
  return 3;
}

function search(items: Indexed[], raw: string): Indexed[] {
  const query = normalise(raw);
  const newest = (a: Indexed, b: Indexed) => b.createdAt.localeCompare(a.createdAt);
  // No cap: at most ~100 available cards, so the list holds them all and scrolls inside.
  if (!query) return [...items].sort(newest);
  const words = queryWords(query);
  return items
    .filter((item) => matchesAll(item.haystack, words))
    .map((item) => ({ item, r: rank(item, query) }))
    .sort((a, b) => a.r - b.r || newest(a.item, b.item))
    .map(({ item }) => item);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]';

/**
 * Instant search over the cards already in the React Query cache. Everything happens in the
 * browser: nothing typed is sent, logged or stored. Rendered in a portal because PageShell's
 * <main> (transform) and the navbar (backdrop-filter) both trap `position: fixed` descendants.
 */
export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);

  // staleTime: Infinity for this observer only — cached cards are used as they are, and the one
  // request happens only if the cache is still empty when the panel first opens.
  const { data: cards, isPending } = useQuery({
    ...cardsQueryOptions(),
    enabled: open,
    staleTime: Infinity,
  });
  const items = useMemo(() => index(cards ?? []), [cards]);
  const results = useMemo(() => search(items, query), [items, query]);
  const normalisedQuery = normalise(query);
  const hasQuery = normalisedQuery !== "";
  const category =
    normalisedQuery in CATEGORY_LINKS && (SHOW_MYSTERY_PACKS || normalisedQuery !== "mystery")
      ? CATEGORY_LINKS[normalisedQuery as keyof typeof CATEGORY_LINKS]
      : null;

  const updateMoreBelow = () => {
    const el = listRef.current;
    setMoreBelow(!!el && el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  };

  // New text: back to the first result, list scrolled to the top.
  useEffect(() => {
    setActive(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query]);

  // The fade depends on the list's size, which changes with the results.
  useLayoutEffect(updateMoreBelow, [results, open]);

  // Arrow keys: keep the active row inside the list's visible area.
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  // Open: remember who had focus, focus the field, lock page scroll without a layout jump.
  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prev = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
    html.style.scrollbarGutter = "stable";
    html.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      html.style.overflow = prev.overflow;
      html.style.scrollbarGutter = prev.gutter;
      returnFocusRef.current?.focus();
      setQuery("");
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const go = (card: Card) => {
    onClose();
    navigate({ to: "/card/$slug", params: { slug: card.slug } });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && e.target === inputRef.current && results[active]) {
      e.preventDefault();
      go(results[active].card);
    } else if (e.key === "Tab") {
      // Keep focus inside the dialog while it's open.
      // Visible ones only: the close button is display:none on desktop and can't take focus.
      const nodes = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter(
        (n) => n.getClientRects().length > 0,
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;
  const activeId = results[active] ? optionId(active) : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center md:px-4 md:pt-[12vh]"
      onKeyDown={onKeyDown}
      // The homepage's Lenis listens for wheel on window and scrolls the page itself, whatever
      // the overflow says. Stopping propagation here keeps the page still behind the dialog;
      // the results list still scrolls natively.
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        className="absolute inset-0 bg-black/70 [backdrop-filter:blur(6px)]"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Slide only, never a fade: if the browser doesn't run the animation (a hidden or occluded
          window) a fade would leave the whole panel stuck at opacity 0. */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search the catalogue"
        className="relative flex h-[100dvh] w-full flex-col bg-[rgba(10,8,9,0.92)] [backdrop-filter:blur(20px)] md:h-auto md:max-w-xl md:rounded-md md:border md:border-[rgba(255,255,255,0.11)] md:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] motion-safe:animate-in motion-safe:slide-in-from-top-2 motion-safe:duration-300 motion-safe:[animation-timing-function:cubic-bezier(0.4,0,0.2,1)]"
      >
        <div className="flex items-center gap-3 border-b border-[rgba(255,255,255,0.11)] px-4 md:px-5">
          <Search className="h-4 w-4 shrink-0 text-[#968c8d]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="Search by player, team, set or parallel"
            placeholder="Search players, teams, sets…"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-[#5f5657] focus:outline-none"
          />
          <kbd className="font-mono hidden rounded border border-[rgba(255,255,255,0.11)] px-1.5 py-0.5 text-[10px] text-[#5f5657] md:inline">
            Esc
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-[#968c8d] transition-colors duration-300 hover:text-foreground md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-4 md:px-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[#5f5657]">
            {hasQuery ? "Results" : "Latest additions"}
          </p>
          {cards && (
            <p className="font-mono text-[11px] text-[#968c8d]" aria-live="polite">
              {results.length} {results.length === 1 ? "result" : "results"}
            </p>
          )}
        </div>
        {category && (
          <Link
            to={category.to}
            onClick={onClose}
            className="display-font mx-4 mb-2 inline-flex w-fit items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-neon hover:text-neon-bright md:mx-5"
          >
            Browse all {category.label} <span aria-hidden="true">→</span>
          </Link>
        )}

        {/* ~8 rows (64px each) on desktop, capped by the visible screen; the rest scrolls here.
            On mobile the panel is full screen and the list takes whatever space is left. */}
        <div className="relative flex min-h-0 flex-1 flex-col md:max-h-[min(32rem,calc(100dvh-12vh-11rem))]">
          <div
            ref={listRef}
            onScroll={updateMoreBelow}
            data-lenis-prevent
            className="min-h-0 flex-1 scroll-pb-12 overflow-y-auto overscroll-contain [scrollbar-color:rgba(255,255,255,0.28)_transparent] [scrollbar-width:thin]"
          >
            {isPending && !cards ? (
              <p className="px-4 pb-6 text-sm text-[#968c8d] md:px-5">Loading the catalogue…</p>
            ) : results.length === 0 ? (
              <p className="px-4 pb-6 text-sm leading-[1.8] text-[#968c8d] md:px-5">
                Nothing matching that. Looking for a specific piece?{" "}
                <Link to="/contact" onClick={onClose} className="text-neon underline">
                  Tell us and we'll keep an eye out.
                </Link>
              </p>
            ) : (
              <ul id={listId} role="listbox" aria-label="Results">
                {results.map(({ card }, i) => {
                  const isActive = i === active;
                  const who = cardPlayers(card)[0] || cardTeams(card)[0] || "";
                  return (
                    <li
                      key={card.id}
                      id={optionId(i)}
                      role="option"
                      aria-selected={isActive}
                      onMouseMove={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(card)}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-3 border-l-2 px-4 py-2 transition-colors duration-300 md:px-5 ${
                        isActive
                          ? "border-[#ff2d1a] bg-[rgba(255,45,26,0.08)]"
                          : "border-transparent"
                      }`}
                    >
                      <ThumbImg
                        src={card.image_url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className={`${card.orientation === "landscape" ? "h-9 w-12" : "h-12 w-9"} shrink-0 rounded-[2px] object-contain`}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm ${isActive ? "text-neon-bright" : "text-foreground"}`}
                        >
                          {displayTitle(card.title)}
                        </p>
                        <p className="truncate text-xs text-[#968c8d]">
                          {[who, card.collection, categoryLabel(card.category)]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5f5657]">
                          {pieceKind(card)}
                        </span>
                        <span className="font-mono text-sm text-foreground">€{card.price}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {/* Fades out the bottom edge while there is more below; gone at the end. Same height as
              the list's scroll-padding-bottom, so arrow-key scrolling stops the active row above it. */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[rgba(10,8,9,0.98)] to-transparent transition-opacity duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] ${
              moreBelow ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
