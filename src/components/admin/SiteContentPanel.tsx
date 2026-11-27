import { useState } from "react";
import { walletDiagnostics } from "@/lib/googleWallet.functions";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { ImageUploader } from "@/components/ImageUploader";
import { PhotoTrimTool } from "@/components/admin/PhotoTrimTool";
import { saveSiteSetting, siteSettingsQueryOptions, type SiteSettings } from "@/lib/siteSettings";
import { cleanLevels } from "@/lib/levels";
import { cardsQueryOptions, displayTitle, type Card } from "@/lib/cards";
import { canHaveModel, generateCardModel } from "@/lib/cardModel";
import { generateWalletImage, refreshSavedPasses } from "@/lib/walletImage";
import { CardShowsPanel } from "@/components/admin/CardShowsPanel";

const inputCls =
  "w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]";
const labelCls =
  "block text-[9px] uppercase tracking-[0.24em] text-muted-foreground display-font mb-1.5";
const sectionCls =
  "text-[9px] uppercase tracking-[0.3em] text-neon mt-9 mb-4 pt-6 border-t border-border first:mt-0 first:pt-0 first:border-t-0";

/** A real https:// URL — the only kind the shoutout links accept. */
function isHttpsUrl(value: string) {
  try {
    return new URL(value.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3.5 block">
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}

/**
 * Literal port of entrega/prototipos/09-admin-loja-vinted.html: fields on the left, a live
 * preview of the Vinted reputation card on the right. Reviews live in their own tab
 * (TestimonialsPanel) since they're a separate table.
 */
export function SiteContentPanel() {
  const qc = useQueryClient();
  const { data: saved } = useSuspenseQuery(siteSettingsQueryOptions());
  const [draft, setDraft] = useState<SiteSettings>(saved);

  const save = useMutation({
    mutationFn: async () => {
      const badLink = draft.about.shoutout.links.find((l) => !l.label.trim() || !isHttpsUrl(l.url));
      if (badLink) {
        throw new Error(
          "Shoutout links need a label and a URL starting with https:// — fix or remove them.",
        );
      }
      await saveSiteSetting("vinted", draft.vinted);
      await saveSiteSetting("contact", draft.contact);
      await saveSiteSetting("about", draft.about);
      await saveSiteSetting("trust", draft.trust);
      await saveSiteSetting("legal", draft.legal);
      await saveSiteSetting("shop", draft.shop);
      await saveSiteSetting("levels", cleanLevels(draft.levels));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["site-settings"] });
      toast.success("Site content saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const v = draft.vinted;
  const c = draft.contact;
  const about = draft.about;
  const legal = draft.legal;

  const setV = (k: keyof SiteSettings["vinted"], value: string) =>
    setDraft({ ...draft, vinted: { ...v, [k]: value } });
  const setC = (k: keyof SiteSettings["contact"], value: string) =>
    setDraft({ ...draft, contact: { ...c, [k]: value } });
  const setL = (k: keyof SiteSettings["legal"], value: string) =>
    setDraft({ ...draft, legal: { ...legal, [k]: value } });
  const shoutout = about.shoutout;
  const setShoutout = (patch: Partial<SiteSettings["about"]["shoutout"]>) =>
    setDraft({ ...draft, about: { ...about, shoutout: { ...shoutout, ...patch } } });

  const initials = (v.handle || "SC").slice(0, 2).toUpperCase();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-0 lg:grid-cols-[minmax(340px,1fr)_minmax(320px,430px)]">
      {/* ─── fields ─── */}
      <div className="min-w-0 border-border p-1 lg:border-r lg:pr-7">
        <p className={sectionCls}>Store identity</p>
        <div className="mb-4 flex items-center gap-4">
          <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-full border border-border bg-[#0a0809]">
            {v.logo_url ? (
              <img src={v.logo_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center font-[Archivo] text-[22px] font-black text-transparent [-webkit-text-stroke:1px_rgba(255,120,90,.8)]">
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <ImageUploader value={v.logo_url} onChange={(url) => setV("logo_url", url)} />
          </div>
        </div>
        <div className="grid gap-x-3.5 sm:grid-cols-2">
          <Field label="Handle">
            <input
              value={v.handle}
              onChange={(e) => setV("handle", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Location">
            <input
              value={v.location}
              onChange={(e) => setV("location", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Selling since">
            <input
              value={v.since}
              onChange={(e) => setV("since", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Store URL">
            <input
              value={v.url}
              onChange={(e) => setV("url", e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>

        <p className={sectionCls}>Reputation numbers</p>
        <p className="-mt-1.5 mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Vinted has no public API and scraping it breaks their terms, so these are entered by hand
          — copy them from your profile now and then. Anything left empty shows as “—” on the page
          instead of a made-up number.
        </p>
        <div className="grid gap-x-3.5 sm:grid-cols-2">
          <Field label="Sales">
            <input
              value={v.sales}
              onChange={(e) => setV("sales", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Reviews">
            <input
              value={v.reviews_count}
              onChange={(e) => setV("reviews_count", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Rating">
            <select
              value={v.rating}
              onChange={(e) => setV("rating", e.target.value)}
              className={inputCls}
            >
              {["5.0", "4.9", "4.8", "4.7"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Positive">
            <input
              value={v.positive}
              onChange={(e) => setV("positive", e.target.value)}
              placeholder="100%"
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="Dispatch speed">
          <input
            value={v.dispatch}
            onChange={(e) => setV("dispatch", e.target.value)}
            className={inputCls}
          />
        </Field>
        <p className="-mt-1.5 mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Avoid fixed deadlines here. “Fast” or “Same day” is safer than “24h”.
        </p>

        <p className={sectionCls}>Contact channels</p>
        <div className="grid gap-x-3.5 sm:grid-cols-2">
          <Field label="Instagram handle">
            <input
              value={c.instagram}
              onChange={(e) => setC("instagram", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Instagram URL">
            <input
              value={c.instagram_url}
              onChange={(e) => setC("instagram_url", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Vinted handle">
            <input
              value={c.vinted_handle}
              onChange={(e) => setC("vinted_handle", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Email">
            <input
              value={c.email}
              onChange={(e) => setC("email", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Instagram reply time">
            <input
              value={c.instagram_reply}
              onChange={(e) => setC("instagram_reply", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Vinted reply time">
            <input
              value={c.vinted_reply}
              onChange={(e) => setC("vinted_reply", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Email reply time">
            <input
              value={c.email_reply}
              onChange={(e) => setC("email_reply", e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>

        <p className={sectionCls}>Legal — Privacy &amp; Terms</p>
        <p className="-mt-1.5 mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Shown on /privacy and /terms. Fill in only what is true and confirmed — anything left
          empty is simply left off those pages, and you'll see a reminder there while signed in.
        </p>
        <div className="grid gap-x-3.5 sm:grid-cols-2">
          <Field label="Legal name">
            <input
              value={legal.legal_name}
              onChange={(e) => setL("legal_name", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="NIF">
            <input
              value={legal.nif}
              onChange={(e) => setL("nif", e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="Address">
          <textarea
            value={legal.address}
            onChange={(e) => setL("address", e.target.value)}
            rows={2}
            className={inputCls}
          />
        </Field>
        <Field label="Contact message retention">
          <input
            value={legal.message_retention}
            onChange={(e) => setL("message_retention", e.target.value)}
            placeholder="e.g. 12 months after the last reply"
            className={inputCls}
          />
        </Field>
        <Field label="RAL entity (Terms)">
          <input
            value={legal.ral_entity}
            onChange={(e) => setL("ral_entity", e.target.value)}
            placeholder="confirm with an accountant or lawyer first"
            className={inputCls}
          />
        </Field>

        <p className={sectionCls}>About</p>
        <Field label="Eyebrow">
          <input
            value={about.eyebrow}
            onChange={(e) => setDraft({ ...draft, about: { ...about, eyebrow: e.target.value } })}
            className={inputCls}
          />
        </Field>
        <Field label="Opening paragraph">
          <textarea
            rows={5}
            value={about.lead}
            onChange={(e) => setDraft({ ...draft, about: { ...about, lead: e.target.value } })}
            className={inputCls}
          />
        </Field>

        <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          Number strip
        </p>
        {about.numbers.map((item, i) => (
          <div key={i} className="mb-2 grid grid-cols-[110px_1fr_auto] items-center gap-2">
            <input
              value={item.n}
              onChange={(e) => {
                const numbers = about.numbers.map((x, j) =>
                  j === i ? { ...x, n: e.target.value } : x,
                );
                setDraft({ ...draft, about: { ...about, numbers } });
              }}
              className={inputCls}
            />
            <input
              value={item.k}
              onChange={(e) => {
                const numbers = about.numbers.map((x, j) =>
                  j === i ? { ...x, k: e.target.value } : x,
                );
                setDraft({ ...draft, about: { ...about, numbers } });
              }}
              className={inputCls}
            />
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  about: { ...about, numbers: about.numbers.filter((_, j) => j !== i) },
                })
              }
              className="text-muted-foreground hover:text-red-500"
              aria-label="Remove"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              about: { ...about, numbers: [...about.numbers, { n: "", k: "" }] },
            })
          }
          className="mb-5 inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-3.5 w-3.5" /> Add number
        </button>

        <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          Timeline
        </p>
        {about.timeline.map((ev, i) => {
          const patch = (k: "y" | "h" | "p", value: string) => {
            const timeline = about.timeline.map((x, j) => (j === i ? { ...x, [k]: value } : x));
            setDraft({ ...draft, about: { ...about, timeline } });
          };
          return (
            <div key={i} className="mb-3 rounded-md border border-border p-3">
              <div className="mb-2 grid grid-cols-[110px_1fr_auto] items-center gap-2">
                <input
                  value={ev.y}
                  onChange={(e) => patch("y", e.target.value)}
                  className={inputCls}
                />
                <input
                  value={ev.h}
                  onChange={(e) => patch("h", e.target.value)}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      about: { ...about, timeline: about.timeline.filter((_, j) => j !== i) },
                    })
                  }
                  className="text-muted-foreground hover:text-red-500"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={3}
                value={ev.p}
                onChange={(e) => patch("p", e.target.value)}
                className={inputCls}
              />
            </div>
          );
        })}
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              about: { ...about, timeline: [...about.timeline, { y: "", h: "", p: "" }] },
            })
          }
          className="mb-5 inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-3.5 w-3.5" /> Add event
        </button>

        <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          Four rules
        </p>
        {about.rules.map((rule, i) => {
          const patch = (k: "n" | "h" | "no" | "p", value: string) => {
            const rules = about.rules.map((x, j) => (j === i ? { ...x, [k]: value } : x));
            setDraft({ ...draft, about: { ...about, rules } });
          };
          return (
            <div key={i} className="mb-3 rounded-md border border-border p-3">
              <div className="mb-2 grid grid-cols-[70px_1fr_auto] items-center gap-2">
                <input
                  value={rule.n}
                  onChange={(e) => patch("n", e.target.value)}
                  className={inputCls}
                />
                <input
                  value={rule.h}
                  onChange={(e) => patch("h", e.target.value)}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      about: { ...about, rules: about.rules.filter((_, j) => j !== i) },
                    })
                  }
                  className="text-muted-foreground hover:text-red-500"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input
                value={rule.no}
                onChange={(e) => patch("no", e.target.value)}
                placeholder="What we don't do (shown struck through)"
                className={`${inputCls} mb-2`}
              />
              <textarea
                rows={3}
                value={rule.p}
                onChange={(e) => patch("p", e.target.value)}
                className={inputCls}
              />
            </div>
          );
        })}
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              about: { ...about, rules: [...about.rules, { n: "", h: "", no: "", p: "" }] },
            })
          }
          className="mb-5 inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-3.5 w-3.5" /> Add rule
        </button>

        <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          What we chase
        </p>
        {about.pc.map((item, i) => {
          const patch = (k: "n" | "h" | "p", value: string) => {
            const pc = about.pc.map((x, j) => (j === i ? { ...x, [k]: value } : x));
            setDraft({ ...draft, about: { ...about, pc } });
          };
          return (
            <div key={i} className="mb-3 rounded-md border border-border p-3">
              <div className="mb-2 grid grid-cols-[110px_1fr_auto] items-center gap-2">
                <input
                  value={item.n}
                  onChange={(e) => patch("n", e.target.value)}
                  className={inputCls}
                />
                <input
                  value={item.h}
                  onChange={(e) => patch("h", e.target.value)}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      about: { ...about, pc: about.pc.filter((_, j) => j !== i) },
                    })
                  }
                  className="text-muted-foreground hover:text-red-500"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={3}
                value={item.p}
                onChange={(e) => patch("p", e.target.value)}
                className={inputCls}
              />
            </div>
          );
        })}
        <button
          type="button"
          onClick={() =>
            setDraft({ ...draft, about: { ...about, pc: [...about.pc, { n: "", h: "", p: "" }] } })
          }
          className="mb-5 inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-3.5 w-3.5" /> Add block
        </button>

        <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          Shoutout
        </p>
        <p className="mb-3 text-[11px] leading-[1.7] text-muted-foreground">
          Small block at the end of /about. Links only — nothing is loaded from their side. Leave
          title and text empty to hide it; with no links, the link row is hidden.
        </p>
        <Field label="Title">
          <input
            value={shoutout.title}
            onChange={(e) => setShoutout({ title: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Text">
          <textarea
            rows={2}
            value={shoutout.text}
            onChange={(e) => setShoutout({ text: e.target.value })}
            className={inputCls}
          />
        </Field>
        {shoutout.links.map((link, i) => {
          const patch = (k: "label" | "url", value: string) =>
            setShoutout({
              links: shoutout.links.map((x, j) => (j === i ? { ...x, [k]: value } : x)),
            });
          const move = (dir: -1 | 1) => {
            const links = [...shoutout.links];
            [links[i], links[i + dir]] = [links[i + dir], links[i]];
            setShoutout({ links });
          };
          const badUrl = link.url.trim() !== "" && !isHttpsUrl(link.url);
          return (
            <div key={i} className="mb-2">
              <div className="grid grid-cols-[110px_1fr_auto] items-center gap-2">
                <input
                  value={link.label}
                  onChange={(e) => patch("label", e.target.value)}
                  placeholder="Label"
                  aria-label={`Link ${i + 1} label`}
                  className={inputCls}
                />
                <input
                  value={link.url}
                  onChange={(e) => patch("url", e.target.value)}
                  placeholder="https://"
                  aria-label={`Link ${i + 1} URL`}
                  aria-invalid={badUrl}
                  className={`${inputCls} ${badUrl ? "border-[var(--neon)]" : ""}`}
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => move(-1)}
                    disabled={i === 0}
                    className="text-muted-foreground hover:text-neon disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(1)}
                    disabled={i === shoutout.links.length - 1}
                    className="text-muted-foreground hover:text-neon disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShoutout({ links: shoutout.links.filter((_, j) => j !== i) })}
                    className="text-muted-foreground hover:text-red-500"
                    aria-label="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {badUrl && (
                <p className="mt-1 text-[11px] text-neon-bright">Must start with https://</p>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setShoutout({ links: [...shoutout.links, { label: "", url: "" }] })}
          className="mb-5 inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-3.5 w-3.5" /> Add link
        </button>

        <p className={sectionCls}>Sold archive</p>
        <label className="mb-1 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.shop.show_sold_prices}
            onChange={(e) =>
              setDraft({ ...draft, shop: { ...draft.shop, show_sold_prices: e.target.checked } })
            }
          />
          Show the sale price on /sold
        </label>
        <p className="mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Off by default: the archive shows the card, the SOLD stamp and when it went, not what it
          went for.
        </p>

        <p className={sectionCls}>Breaks</p>
        <label className="mb-1 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.shop.breaks_enabled}
            onChange={(e) =>
              setDraft({ ...draft, shop: { ...draft.shop, breaks_enabled: e.target.checked } })
            }
          />
          Open the break room (/breaks)
        </label>
        <p className="mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Off by default. While it&apos;s off, /breaks doesn&apos;t exist, there&apos;s no link and
          no sitemap entry. Selling spots in breaks may have its own rules in Portugal — check them
          before switching this on.
        </p>

        <p className={sectionCls}>Google Wallet</p>
        <label className="mb-1 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.shop.google_wallet_enabled}
            onChange={(e) =>
              setDraft({
                ...draft,
                shop: { ...draft.shop, google_wallet_enabled: e.target.checked },
              })
            }
          />
          Show &quot;Add to Google Wallet&quot; to every customer
        </label>
        <p className="mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Off by default: only admins see the button, for testing in demo mode. Switch it on once
          Google has approved publishing access.
        </p>
        <WalletCheck />

        <p className={sectionCls}>Offers</p>
        <Field label="Lowest offer taken (% of the price)">
          <input
            type="number"
            min={1}
            max={100}
            value={draft.shop.offer_min_pct}
            onChange={(e) =>
              setDraft({
                ...draft,
                shop: {
                  ...draft.shop,
                  offer_min_pct: Math.min(
                    100,
                    Math.max(1, Math.round(Number(e.target.value) || 70)),
                  ),
                },
              })
            }
            className={inputCls}
          />
        </Field>
        <p className="mb-4 -mt-2 text-[11px] leading-[1.7] text-muted-foreground">
          The offer slider on a card page can't go below this. Switch offers off for a single card
          in its own editor.
        </p>

        <p className={sectionCls}>Bundles</p>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.shop.bundle_discount_enabled}
            onChange={(e) =>
              setDraft({
                ...draft,
                shop: { ...draft.shop, bundle_discount_enabled: e.target.checked },
              })
            }
          />
          Show a bundle discount
        </label>
        <div className="grid gap-x-3.5 sm:grid-cols-2">
          <Field label="From how many cards">
            <input
              type="number"
              min={2}
              max={30}
              value={draft.shop.bundle_min_cards}
              disabled={!draft.shop.bundle_discount_enabled}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  shop: {
                    ...draft.shop,
                    bundle_min_cards: Math.min(
                      30,
                      Math.max(2, Math.round(Number(e.target.value) || 3)),
                    ),
                  },
                })
              }
              className={inputCls}
            />
          </Field>
          <Field label="Discount (%)">
            <input
              type="number"
              min={1}
              max={50}
              value={draft.shop.bundle_discount_pct}
              disabled={!draft.shop.bundle_discount_enabled}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  shop: {
                    ...draft.shop,
                    bundle_discount_pct: Math.min(
                      50,
                      Math.max(1, Math.round(Number(e.target.value) || 10)),
                    ),
                  },
                })
              }
              className={inputCls}
            />
          </Field>
        </div>
        <p className="mb-4 -mt-2 text-[11px] leading-[1.7] text-muted-foreground">
          Off by default: the bundle panel shows the lot total and you answer each ask by hand.
        </p>

        <p className={sectionCls}>Welcome discount (card shows)</p>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.shop.welcome_discount_enabled}
            onChange={(e) =>
              setDraft({
                ...draft,
                shop: { ...draft.shop, welcome_discount_enabled: e.target.checked },
              })
            }
          />
          10% off once per account, approved at the table
        </label>
        <Field label="Not included (shown to customers and at the table)">
          <input
            value={draft.shop.welcome_discount_exclusions}
            maxLength={80}
            placeholder="Prestianni and Enchanted cards"
            onChange={(e) =>
              setDraft({
                ...draft,
                shop: { ...draft.shop, welcome_discount_exclusions: e.target.value.slice(0, 80) },
              })
            }
            className={inputCls}
          />
        </Field>
        <p className="mb-4 -mt-2 text-[11px] leading-[1.7] text-muted-foreground">
          On by default. While it&apos;s off, customers don&apos;t see the discount, the sign-up
          line is gone and the table can&apos;t approve codes. The codes stay saved. Leave &quot;Not
          included&quot; empty to hide that line.
        </p>

        <p className={sectionCls}>Card shows</p>
        <div className="mb-4">
          <CardShowsPanel />
        </div>

        <p className={sectionCls}>Collector levels</p>
        <p className="-mt-1.5 mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          By number of cards bought. The perk is a promise to your customers: leave it empty and the
          level shows only its name. The site never applies a perk by itself. Levels &quot;by
          hand&quot; are never reached by buying: you give them to a collector in Collectors.
        </p>
        {draft.levels.map((level, i) => (
          <div
            key={i}
            className="mb-2 grid grid-cols-[minmax(0,1fr)_80px_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_80px_minmax(0,2fr)_auto]"
          >
            <input
              aria-label={`Level ${i + 1} name`}
              value={level.name}
              maxLength={30}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  levels: draft.levels.map((l, j) =>
                    j === i ? { ...l, name: e.target.value } : l,
                  ),
                })
              }
              className={inputCls}
            />
            {level.manual ? (
              <span className="self-center font-mono text-[11px] text-muted-foreground">
                by hand
              </span>
            ) : (
              <input
                aria-label={`Level ${i + 1} cards`}
                type="number"
                min={0}
                value={level.cards}
                disabled={i === 0}
                title={i === 0 ? "The first level starts at 0 cards" : "Cards bought to reach it"}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    levels: draft.levels.map((l, j) =>
                      j === i
                        ? { ...l, cards: Math.max(0, Math.round(Number(e.target.value) || 0)) }
                        : l,
                    ),
                  })
                }
                className={`${inputCls} font-mono`}
              />
            )}
            <input
              aria-label={`Level ${i + 1} perk`}
              value={level.perk}
              maxLength={140}
              placeholder="Perk (optional)"
              onChange={(e) =>
                setDraft({
                  ...draft,
                  levels: draft.levels.map((l, j) =>
                    j === i ? { ...l, perk: e.target.value } : l,
                  ),
                })
              }
              className={`${inputCls} col-span-2 sm:col-span-1`}
            />
            <button
              type="button"
              aria-label={`Remove level ${i + 1}`}
              disabled={!level.manual && draft.levels.filter((l) => !l.manual).length <= 1}
              onClick={() => setDraft({ ...draft, levels: draft.levels.filter((_, j) => j !== i) })}
              className="row-start-1 col-start-3 rounded-md border border-border px-2.5 text-muted-foreground hover:border-destructive hover:text-destructive sm:col-start-4 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const auto = draft.levels.filter((l) => !l.manual);
              const byHand = draft.levels.filter((l) => l.manual);
              setDraft({
                ...draft,
                levels: [
                  ...auto,
                  { name: "", cards: (auto.at(-1)?.cards ?? 0) + 5, perk: "" },
                  ...byHand,
                ],
              });
            }}
            className="inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
          >
            <Plus className="h-3.5 w-3.5" /> Add level
          </button>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                levels: [...draft.levels, { name: "", cards: 0, perk: "", manual: true }],
              })
            }
            className="inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
          >
            <Plus className="h-3.5 w-3.5" /> Add level by hand
          </button>
        </div>

        <p className={sectionCls}>Trust claims</p>
        <p className="-mt-1.5 mb-4 text-[11px] leading-[1.7] text-muted-foreground">
          Used across the site. Keep them true and without fixed deadlines.
        </p>
        {draft.trust.claims.map((claim, i) => (
          <div key={i} className="mb-2 flex items-center gap-2">
            <input
              value={claim}
              onChange={(e) => {
                const claims = draft.trust.claims.map((x, j) => (j === i ? e.target.value : x));
                setDraft({ ...draft, trust: { claims } });
              }}
              className={inputCls}
            />
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  trust: { claims: draft.trust.claims.filter((_, j) => j !== i) },
                })
              }
              className="text-muted-foreground hover:text-red-500"
              aria-label="Remove"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setDraft({ ...draft, trust: { claims: [...draft.trust.claims, ""] } })}
          className="mb-6 inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
        >
          <Plus className="h-3.5 w-3.5" /> Add claim
        </button>

        <div className="sticky bottom-0 border-t border-border bg-background py-4">
          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="btn-neon inline-flex items-center gap-2 rounded-md px-6 py-3 font-semibold disabled:opacity-60"
          >
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Save content
          </button>
        </div>
      </div>

      {/* ─── live preview ─── */}
      <div className="min-w-0 p-1 lg:pl-7">
        <div className="sticky top-6">
          <p className="mb-3.5 text-[9px] uppercase tracking-[0.3em] text-muted-foreground">
            How it looks on the page
          </p>
          <div className="rep">
            <div className="who">
              <div className="av">
                {v.logo_url ? <img src={v.logo_url} alt="" /> : <span>{initials}</span>}
              </div>
              <div>
                <p className="hn">{v.handle}</p>
                <p className="hs">
                  {v.location} · selling since {v.since}
                </p>
              </div>
            </div>
            <div className="stars">
              <span className="st">★★★★★</span>
              <span className="sc font-mono">{v.rating || "—"}</span>
              <span className="cnt font-mono">
                · {v.reviews_count ? `${v.reviews_count} reviews` : "reviews"}
              </span>
            </div>
            <div className="repnums font-mono">
              <div>
                <p className="n display-font">{v.sales || "—"}</p>
                <p className="k">Sales</p>
              </div>
              <div>
                <p className="n display-font">{v.positive || "—"}</p>
                <p className="k">Positive</p>
              </div>
              <div>
                <p className="n display-font">{v.dispatch || "—"}</p>
                <p className="k">Dispatch</p>
              </div>
            </div>
          </div>

          <div className="chans mt-6">
            {[
              { t: "Instagram", s: c.instagram, r: c.instagram_reply },
              { t: "Vinted", s: c.vinted_handle, r: c.vinted_reply },
              { t: "Email", s: c.email, r: c.email_reply },
            ].map((ch) => (
              <div className="chan" key={ch.t}>
                <div>
                  <p className="t">{ch.t}</p>
                  <p className="s">{ch.s}</p>
                </div>
                <p className="r font-mono">
                  Reply<b>{ch.r}</b>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * "Generate wallet images" (Pedido 23): the 1032x812 PNG for every card that doesn't have one
 * yet, one at a time — running it again only does what's still missing. "Regenerate all" makes
 * every card's again (after a confirm), e.g. when the drawing changes.
 */
function WalletImagesBatch() {
  return (
    <GenerateBatch
      noun="wallet images"
      eligible={(c) => !!c.image_url}
      isMissing={(c) => !c.wallet_image_url}
      make={async (c) => {
        await generateWalletImage(c);
        await refreshSavedPasses(c.id).catch(() => 0);
      }}
      confirmNote="Passes already saved get the new one."
    />
  );
}

/** "Generate 3D models" (Pedido 24): the AR model of every card (boxes excluded). */
function CardModelsBatch() {
  return (
    <GenerateBatch
      noun="3D models"
      eligible={canHaveModel}
      isMissing={(c) => !c.model_url}
      make={(c) => generateCardModel(c).then(() => undefined)}
      allLabel="Rebuild all 3D models"
      confirmNote="Needed after a change to how models are drawn: old ones don't update by themselves."
    />
  );
}

/** Makes what's missing, or everything again (after a confirm), one card at a time. */
function GenerateBatch({
  noun,
  eligible,
  isMissing,
  make,
  confirmNote = "",
  allLabel = "Regenerate all",
}: {
  noun: string;
  eligible: (c: Card) => boolean;
  isMissing: (c: Card) => boolean;
  make: (c: Card) => Promise<void>;
  confirmNote?: string;
  allLabel?: string;
}) {
  const qc = useQueryClient();
  const { data: cards = [] } = useQuery(cardsQueryOptions());
  const all = cards.filter(eligible);
  const missing = all.filter(isMissing);
  const [run, setRun] = useState<{ done: number; total: number; failed: string[] } | null>(null);
  const busy = !!run && run.done < run.total;
  const start = async (todo: Card[]) => {
    const failed: string[] = [];
    setRun({ done: 0, total: todo.length, failed });
    for (const [i, card] of todo.entries()) {
      try {
        await make(card);
      } catch {
        failed.push(displayTitle(card.title));
      }
      setRun({ done: i + 1, total: todo.length, failed: [...failed] });
    }
    await qc.invalidateQueries({ queryKey: ["cards"] });
    if (failed.length) toast.warning(`${failed.length} of the ${noun} couldn't be made.`);
    else toast.success(`${noun[0].toUpperCase()}${noun.slice(1)} ready`);
  };
  const btn =
    "rounded-md border border-border px-3 py-2 text-xs hover:border-[var(--neon)] hover:text-neon disabled:opacity-50";
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => start(missing)}
          disabled={busy || missing.length === 0}
          className={btn}
        >
          {busy
            ? `Generating… ${run.done} / ${run.total}`
            : missing.length
              ? `Generate ${noun} (${missing.length} missing)`
              : `${noun[0].toUpperCase()}${noun.slice(1)}: all done`}
        </button>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                `Make the ${noun} again for all ${all.length} cards? ${confirmNote}`.trim(),
              )
            )
              void start(all);
          }}
          disabled={busy || all.length === 0}
          className={btn}
          aria-label={allLabel.includes(noun) ? undefined : `${allLabel} ${noun}`}
        >
          {allLabel}
        </button>
      </div>
      {run && run.total > 0 && (
        <div className="mt-2 max-w-xs">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label={`Making ${noun}`}
            aria-valuemin={0}
            aria-valuemax={run.total}
            aria-valuenow={run.done}
          >
            <div
              className="h-full bg-[var(--neon)] transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
              style={{ width: `${(run.done / run.total) * 100}%` }}
            />
          </div>
          {run.failed.length > 0 && (
            <p className="mt-1 font-mono text-[11px] text-neon">
              Couldn&apos;t make: {run.failed.join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * "Check setup": what the server sees for Google Wallet, as yes/no — never a secret's value.
 * Plus whether this browser would hide the button (iPhone, iPad).
 */
function WalletCheck() {
  const [rows, setRows] = useState<[string, boolean | string][] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const apple =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    try {
      const d = await walletDiagnostics();
      setRows([
        ["Issuer ID secret found", d.issuerIdPresent],
        ["Issuer ID looks right (a long number)", d.issuerIdValid],
        ["Service account key secret found", d.keyPresent],
        ["Key readable (JSON with client_email and private_key)", d.keyReadable],
        ["Google accepts the key", d.google === "ok" ? true : d.google],
        ["Your account is an admin", d.admin],
        ["Switched on for everyone", d.switchOn ? true : "no — admins only"],
        ["This browser shows the button (not an iPhone or iPad)", !apple],
      ]);
    } catch (e) {
      setRows([["The server function answered", e instanceof Error ? e.message : "no"]]);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="rounded-md border border-border px-3 py-2 text-xs hover:border-[var(--neon)] hover:text-neon"
      >
        {busy ? "Checking…" : "Check setup"}
      </button>
      <WalletImagesBatch />
      <CardModelsBatch />
      <PhotoTrimTool />
      {rows && (
        <ul className="mt-2 space-y-1 font-mono text-[11px]">
          {rows.map(([label, v]) => (
            <li key={label} className={v === true ? "text-muted-foreground" : "text-neon"}>
              {v === true ? "✓" : "✗"} {label}
              {typeof v === "string" ? ` — ${v}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
