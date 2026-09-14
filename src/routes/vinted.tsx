import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap } from "@/components/CategoryHeader";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";
import { testimonialsQueryOptions } from "@/lib/testimonials";

export const Route = createFileRoute("/vinted")({
  loader: ({ context: { queryClient } }) => {
    void queryClient.ensureQueryData(testimonialsQueryOptions());
    return queryClient.ensureQueryData(siteSettingsQueryOptions());
  },
  head: () => ({
    meta: [
      { title: "Our Vinted Store — Scammy Collectors" },
      {
        name: "description",
        content:
          "Every card in the catalogue is listed on our Vinted store, with buyer protection included.",
      },
      { property: "og:title", content: "Our Vinted Store — Scammy Collectors" },
      {
        property: "og:description",
        content: "Browse here, buy there — buyer protection included.",
      },
    ],
  }),
  component: VintedPage,
});

const STEPS = [
  {
    n: "01",
    h: "Browse here",
    p: "Full write-up on every card — front, back, set, numbering and condition.",
  },
  {
    n: "02",
    h: "Buy on Vinted",
    p: "The button takes you straight to that card's listing, buyer protection included.",
  },
  {
    n: "03",
    h: "We pack it",
    p: "Sleeve, toploader, team bag and a rigid box. Graded cards braced in their own case.",
  },
  {
    n: "04",
    h: "Tracked all the way",
    p: "Out as fast as we can get it out, and you follow it to the door.",
  },
];

function Eyebrow({ children }: { children: string }) {
  return (
    <div className="mb-[14px] flex items-center gap-[11px]">
      <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
      <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">{children}</span>
    </div>
  );
}

/**
 * Literal port of entrega/prototipos/08-about-contact-vinted.html, the Vinted section.
 * Reputation numbers come from site_settings and render "—" when they haven't been filled in:
 * Vinted has no public API, so they're entered by hand in the admin.
 */
function VintedPage() {
  const { data: settings } = useSuspenseQuery(siteSettingsQueryOptions());
  const { data: reviews } = useSuspenseQuery(testimonialsQueryOptions());
  const v = settings.vinted;
  const visible = reviews.filter((r) => r.is_visible).slice(0, 3);
  const initials = v.handle.slice(0, 2).toUpperCase();

  return (
    <PageShell>
      <ProtoWrap>
        <div className="vhero">
          <div>
            <Eyebrow>Where you buy, for now</Eyebrow>
            <h1 className="display-font">The shop lives on Vinted</h1>
            <p>
              Every card in the catalogue is listed there, with buyer protection included. Browse
              here, buy there — two taps, and the same hands pack it either way.
            </p>
            <a className="vbtn" href={v.url} target="_blank" rel="noopener noreferrer">
              Open the shop on Vinted ↗
            </a>
          </div>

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
        </div>

        {visible.length > 0 && (
          <section className="proto-sec">
            <Eyebrow>What buyers say</Eyebrow>
            <h2 className="display-font text-[clamp(22px,2.6vw,38px)] font-extrabold uppercase tracking-[-0.03em]">
              Recent reviews
            </h2>
            <div className="revs">
              {visible.map((r) => (
                <div className="rev" key={r.id}>
                  <p className="st">{"★".repeat(Math.max(1, Math.min(5, r.rating)))}</p>
                  <p>{r.content}</p>
                  {/* Buyers' words stay exactly as they wrote them; the translation sits under
                      the quote for anyone who doesn't read the original language. */}
                  {r.translation && <p className="tr">{r.translation}</p>}
                  <p className="by font-mono">
                    — {r.author_name}
                    {r.shown_at ? ` · ${r.shown_at}` : ""}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="proto-sec pb-[70px]">
          <Eyebrow>No surprises</Eyebrow>
          <h2 className="display-font text-[clamp(22px,2.6vw,38px)] font-extrabold uppercase tracking-[-0.03em]">
            How buying works
          </h2>
          <div className="steps">
            {STEPS.map((s) => (
              <div key={s.n}>
                <p className="n font-mono">{s.n}</p>
                <h4>{s.h}</h4>
                <p>{s.p}</p>
              </div>
            ))}
          </div>
        </section>
      </ProtoWrap>
    </PageShell>
  );
}
