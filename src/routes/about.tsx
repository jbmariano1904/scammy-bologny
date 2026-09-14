import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap } from "@/components/CategoryHeader";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

export const Route = createFileRoute("/about")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "About — Scammy Collectors" },
      {
        name: "description",
        content:
          "The story of Scammy Collectors: a trusted Portuguese sports card brand built by collectors, for collectors.",
      },
      { property: "og:title", content: "About Scammy Collectors" },
      {
        property: "og:description",
        content: "A trusted Portuguese collector brand focused on sports cards, Benfica and TCG.",
      },
    ],
  }),
  component: AboutPage,
});

function Eyebrow({ children }: { children: string }) {
  return (
    <div className="mb-[14px] flex items-center gap-[11px]">
      <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
      <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">{children}</span>
    </div>
  );
}

/** Literal port of entrega/prototipos/08-about-contact-vinted.html, the About section. */
function AboutPage() {
  const { data: settings } = useSuspenseQuery(siteSettingsQueryOptions());
  const about = settings.about;

  return (
    <PageShell>
      <ProtoWrap>
        <div className="manifesto">
          <Eyebrow>{about.eyebrow}</Eyebrow>
          <h1 className="display-font">
            The only thing we're <em>ripping off</em> is card packs
          </h1>
          <p className="lead">{about.lead}</p>
        </div>
      </ProtoWrap>

      <div className="nums font-mono">
        {about.numbers.map((item) => (
          <div key={item.k}>
            <p className="n display-font">{item.n}</p>
            <p className="k">{item.k}</p>
          </div>
        ))}
      </div>

      <ProtoWrap>
        <section className="proto-sec">
          <Eyebrow>The road so far</Eyebrow>
          <h2 className="display-font text-[clamp(22px,2.6vw,38px)] font-extrabold uppercase tracking-[-0.03em]">
            How we got here
          </h2>
          <div className="time">
            {about.timeline.map((ev) => (
              <div className="tev" key={ev.y + ev.h}>
                <p className="y font-mono">{ev.y}</p>
                <h4>{ev.h}</h4>
                <p>{ev.p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="proto-sec">
          <Eyebrow>How we work</Eyebrow>
          <h2 className="display-font text-[clamp(22px,2.6vw,38px)] font-extrabold uppercase tracking-[-0.03em]">
            Four rules
          </h2>
          <div className="vals">
            {about.rules.map((r) => (
              <div key={r.n}>
                <p className="n font-mono">{r.n}</p>
                <h4>{r.h}</h4>
                <p className="no">{r.no}</p>
                <p>{r.p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="proto-sec pb-[70px]">
          <Eyebrow>Our own PC</Eyebrow>
          <h2 className="display-font text-[clamp(22px,2.6vw,38px)] font-extrabold uppercase tracking-[-0.03em]">
            What we chase
          </h2>
          <div className="vals">
            {about.pc.map((item) => (
              <div key={item.h}>
                <p className="n font-mono">{item.n}</p>
                <h4>{item.h}</h4>
                <p>{item.p}</p>
              </div>
            ))}
          </div>
        </section>
      </ProtoWrap>
    </PageShell>
  );
}
