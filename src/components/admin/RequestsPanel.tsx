import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Mail, MailOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { displayTitle, type Card } from "@/lib/cards";
import { signedSellPhotoUrls } from "@/lib/sellPhotos";
import { RequestsRetention } from "./RequestsRetention";
import {
  REQUEST_KINDS,
  requestsQueryOptions,
  type RequestKind,
  type RequestStatus,
  type VisitorRequest,
} from "@/lib/requests";

const STATUSES: RequestStatus[] = ["new", "answered", "closed"];
const kindLabel = (k: RequestKind) => REQUEST_KINDS.find((x) => x.key === k)?.label ?? k;
const euros = (v: unknown) => (typeof v === "number" ? `€${v}` : "—");
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

/**
 * Inbox for offers, bundles, "find me a card" and "sell to us". Visitors only ever write here;
 * the admin reads, marks read/unread and moves the status along. Answering happens by email,
 * outside the site — nothing in here sends one.
 */
export function RequestsPanel({ cards }: { cards: Card[] }) {
  const qc = useQueryClient();
  const { data: requests } = useSuspenseQuery(requestsQueryOptions());
  const [kind, setKind] = useState<RequestKind | "all">("all");
  const shown = kind === "all" ? requests : requests.filter((r) => r.kind === kind);
  const unread = requests.filter((r) => !r.read).length;
  const byId = new Map(cards.map((c) => [c.id, c]));

  const update = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: { status?: RequestStatus; read?: boolean };
    }) => {
      const { error } = await supabase.from("requests").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["requests"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      toast.success("Email copied");
    } catch {
      toast.error(`Couldn't copy — it's ${email}`);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Request type">
          {[{ key: "all" as const, label: "All" }, ...REQUEST_KINDS].map((k) => {
            const n =
              k.key === "all" ? requests.length : requests.filter((r) => r.kind === k.key).length;
            return (
              <button
                key={k.key}
                type="button"
                aria-pressed={kind === k.key}
                onClick={() => setKind(k.key)}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  kind === k.key
                    ? "border-[#ff2d1a] bg-[rgba(255,45,26,0.12)] text-white"
                    : "border-border text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
                }`}
              >
                {k.label} <span className="font-mono">({n})</span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">
          <span className={unread ? "text-neon" : undefined}>{unread} unread</span> · nothing here
          sends email — answer from your own inbox
        </p>
      </div>

      <RequestsRetention requests={requests} />

      {shown.length === 0 && (
        <p className="py-20 text-center text-sm text-muted-foreground">
          {requests.length === 0
            ? "No requests yet. Offers, bundles, finds and sell-to-us forms land here."
            : "Nothing of this type yet."}
        </p>
      )}

      <div className="space-y-3">
        {shown.map((r) => (
          <article
            key={r.id}
            className={`admin-panel p-5 ${r.read ? "opacity-75" : "border-[rgba(255,45,26,0.45)]"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                  {!r.read && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--neon)] pulse-neon" />
                  )}
                  <span className="rounded border border-[oklch(0.58_0.24_25/0.4)] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-neon">
                    {kindLabel(r.kind)}
                  </span>
                  {r.name}
                  <span className="break-all text-sm font-normal text-muted-foreground">
                    {r.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyEmail(r.email)}
                    className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] font-normal text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
                  >
                    <Copy className="h-3 w-3" /> Copy email
                  </button>
                </p>
                <p className="font-mono mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {new Date(r.created_at).toLocaleString("en-GB")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={r.status}
                  onChange={(e) =>
                    update.mutate({
                      id: r.id,
                      patch: { status: e.target.value as RequestStatus, read: true },
                    })
                  }
                  aria-label="Status"
                  className="admin-input !w-auto !py-1.5 text-xs"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => update.mutate({ id: r.id, patch: { read: !r.read } })}
                  className="h-8 w-8 inline-flex items-center justify-center rounded border border-border hover:border-[var(--neon)] hover:text-neon"
                  title={r.read ? "Mark as unread" : "Mark as read"}
                  aria-label={r.read ? "Mark as unread" : "Mark as read"}
                >
                  {r.read ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <RequestDetail request={r} byId={byId} />

            {r.message && (
              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#c9c1c2]">
                {r.message}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function Facts({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false);
  if (!shown.length) return null;
  return (
    <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {k}
          </dt>
          <dd className="text-sm text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The part each kind adds: amounts, the cards involved, the wanted card, the photos… */
function RequestDetail({ request: r, byId }: { request: VisitorRequest; byId: Map<string, Card> }) {
  const d = r.data;
  const cardLinks = r.card_ids.length > 0 && (
    <ul className="space-y-1">
      {r.card_ids.map((id) => {
        const c = byId.get(id);
        return (
          <li key={id}>
            {c ? (
              <Link
                to="/card/$slug"
                params={{ slug: c.slug }}
                target="_blank"
                className="text-neon hover:text-neon-bright"
              >
                {displayTitle(c.title)}
              </Link>
            ) : (
              <span className="text-muted-foreground">
                Card no longer in the catalogue ({id.slice(0, 8)})
              </span>
            )}
            {c && <span className="font-mono text-muted-foreground"> · €{c.price} now</span>}
          </li>
        );
      })}
    </ul>
  );

  if (r.kind === "offer") {
    const amount = typeof d.amount === "number" ? d.amount : null;
    const price = typeof d.price === "number" ? d.price : null;
    const pct = amount && price ? Math.round((amount / price) * 100) : null;
    return (
      <Facts
        items={[
          [
            "Offer",
            amount !== null && <span className="font-mono text-neon">{euros(amount)}</span>,
          ],
          ["Price then", price !== null && <span className="font-mono">{euros(price)}</span>],
          ["Of the price", pct !== null && <span className="font-mono">{pct}%</span>],
          ["Card", cardLinks],
        ]}
      />
    );
  }
  if (r.kind === "bundle") {
    return (
      <Facts
        items={[
          ["Cards", cardLinks],
          ["Total then", <span className="font-mono">{euros(d.total)}</span>],
          [
            "Bundle price shown",
            typeof d.bundle_price === "number" && (
              <span className="font-mono">{euros(d.bundle_price)}</span>
            ),
          ],
        ]}
      />
    );
  }
  if (r.kind === "break") {
    const spots = Array.isArray(d.spots)
      ? d.spots.filter((x): x is string => typeof x === "string")
      : [];
    return (
      <Facts
        items={[
          ["Break", text(d.break)],
          ["Spots", spots.length > 0 && spots.join(", ")],
          ["Total", <span className="font-mono">{euros(d.total)}</span>],
          ["Note", "Spots are on hold — confirm or free them in Breaks."],
        ]}
      />
    );
  }
  if (r.kind === "find") {
    return (
      <Facts
        items={[
          ["Looking for", text(d.wanted)],
          ["Budget", text(d.budget)],
        ]}
      />
    );
  }
  const photos = Array.isArray(d.photos)
    ? d.photos.filter((p): p is string => typeof p === "string")
    : [];
  return (
    <>
      <Facts
        items={[
          ["Cards", text(d.cards) && <span className="whitespace-pre-wrap">{text(d.cards)}</span>],
        ]}
      />
      {photos.length > 0 && <SellPhotos paths={photos} />}
    </>
  );
}

/** The private "Sell to us" photos, opened through signed links that expire after ten minutes. */
function SellPhotos({ paths }: { paths: string[] }) {
  const [urls, setUrls] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = paths.join("|");
  useEffect(() => {
    let live = true;
    signedSellPhotoUrls(key.split("|"))
      .then((u) => live && setUrls(u))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [key]);
  if (error) return <p className="mt-3 text-xs text-neon">Couldn't open the photos: {error}</p>;
  return (
    <div className="mt-4">
      <p className="font-mono mb-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {paths.length} photo{paths.length === 1 ? "" : "s"} · links expire in 10 min
      </p>
      <div className="flex flex-wrap gap-2">
        {(urls ?? paths.map(() => "")).map((u, i) =>
          u ? (
            <a key={i} href={u} target="_blank" rel="noopener noreferrer">
              <img
                src={u}
                alt={`Photo ${i + 1}`}
                className="h-24 w-24 rounded border border-border object-cover"
              />
            </a>
          ) : (
            <span key={i} className="h-24 w-24 rounded border border-border bg-[#0a0809]" />
          ),
        )}
      </div>
    </div>
  );
}
