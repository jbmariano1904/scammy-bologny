import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { ImageUploader } from "@/components/ImageUploader";
import { saveSiteSetting, siteSettingsQueryOptions, type SiteSettings } from "@/lib/siteSettings";

const inputCls =
  "w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]";
const labelCls =
  "block text-[9px] uppercase tracking-[0.24em] text-muted-foreground display-font mb-1.5";
const sectionCls =
  "text-[9px] uppercase tracking-[0.3em] text-neon mt-9 mb-4 pt-6 border-t border-border first:mt-0 first:pt-0 first:border-t-0";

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
      await saveSiteSetting("vinted", draft.vinted);
      await saveSiteSetting("contact", draft.contact);
      await saveSiteSetting("about", draft.about);
      await saveSiteSetting("trust", draft.trust);
      await saveSiteSetting("legal", draft.legal);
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

  const initials = (v.handle || "SC").slice(0, 2).toUpperCase();

  return (
    <div className="grid gap-0 lg:grid-cols-[minmax(340px,1fr)_minmax(320px,430px)]">
      {/* ─── fields ─── */}
      <div className="border-border p-1 lg:border-r lg:pr-7">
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
          <div className="flex-1">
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
      <div className="p-1 lg:pl-7">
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
