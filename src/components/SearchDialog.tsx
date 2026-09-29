import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import {
  availableCards,
  cardParallel,
  cardPlayers,
  cardTeams,
  cardsQueryOptions,
  normalise,
  resolveImage,
  type Card,
} from "@/lib/cards";
import { categoryLabel } from "@/lib/card-options";

const MAX_RESULTS = 8;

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
  if (!query) return [...items].sort(newest).slice(0, MAX_RESULTS);
  const words = query.split(" ");
  return items
    .filter((item) => words.every((w) => item.haystack.includes(w)))
    .map((item) => ({ item, r: rank(item, query) }))
    .sort((a, b) => a.r - b.r || newest(a.item, b.item))
    .slice(0, MAX_RESULTS)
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

  // staleTime: Infinity for this observer only — cached cards are used as they are, and the one
  // request happens only if the cache is still empty when the panel first opens.
  const { data: cards, isPending } = useQuery({
    ...cardsQueryOptions(),
    enabled: open,
    staleTime: Infinity,
  });
  const items = useMemo(() => index(cards ?? []), [cards]);
  const results = useMemo(() => search(items, query), [items, query]);
  const hasQuery = normalise(query) !== "";

  useEffect(() => setActive(0), [query]);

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
        className="absolute inset-0 bg-black/70 [backdrop-filter:blur(6px)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300 motion-safe:[animation-timing-function:cubic-bezier(0.4,0,0.2,1)]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search cards"
        className="relative flex h-full w-full flex-col bg-[rgba(10,8,9,0.92)] [backdrop-filter:blur(20px)] md:h-auto md:max-h-[76vh] md:max-w-xl md:rounded-md md:border md:border-[rgba(255,255,255,0.11)] md:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-300 motion-safe:[animation-timing-function:cubic-bezier(0.4,0,0.2,1)]"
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
            aria-label="Search cards by player, team, set or parallel"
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

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <p className="font-mono px-4 pb-2 pt-4 text-[10px] uppercase tracking-[0.4em] text-[#5f5657] md:px-5">
            {hasQuery ? "Results" : "Latest additions"}
          </p>

          {isPending && !cards ? (
            <p className="px-4 pb-6 text-sm text-[#968c8d] md:px-5">Loading the catalogue…</p>
          ) : results.length === 0 ? (
            <p className="px-4 pb-6 text-sm leading-[1.8] text-[#968c8d] md:px-5">
              Nothing matching that. Looking for a specific card?{" "}
              <Link to="/contact" onClick={onClose} className="text-neon underline">
                Tell us and we'll keep an eye out.
              </Link>
            </p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Cards" className="pb-2">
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
                      isActive ? "border-[#ff2d1a] bg-[rgba(255,45,26,0.08)]" : "border-transparent"
                    }`}
                  >
                    <img
                      src={resolveImage(card.image_url)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-9 shrink-0 rounded-[2px] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm ${isActive ? "text-neon-bright" : "text-foreground"}`}
                      >
                        {card.title}
                      </p>
                      <p className="truncate text-xs text-[#968c8d]">
                        {[who, card.collection, categoryLabel(card.category)]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span className="font-mono shrink-0 text-sm text-foreground">
                      €{card.price}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
