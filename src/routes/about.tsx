import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap } from "@/components/CategoryHeader";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

export const Route = createFileRoute("/about")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "About | Scammy Collectors" },
      {
        name: "description",
        content:
          "The story of Scammy Collectors: a trusted Portuguese sports card brand built by collectors, for collectors.",
      },
      { property: "og:title", content: "About | Scammy Collectors" },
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
  const shoutout = about.shoutout;
  // Only well-formed https links reach the page, whatever ends up stored.
  const shoutoutLinks = shoutout.links.filter(
    (l) => l.label.trim() && l.url.trim().startsWith("https://"),
  );
  const hasShoutout = Boolean(shoutout.title.trim() || shoutout.text.trim());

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

        <section className={`proto-sec ${hasShoutout ? "" : "pb-[70px]"}`}>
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

        {hasShoutout && (
          <section className="mt-14 border-t border-[rgba(255,255,255,0.11)] pb-[70px] pt-9">
            <Eyebrow>Shoutout</Eyebrow>
            {shoutout.title && (
              <h3 className="display-font text-[15px] font-extrabold uppercase tracking-[0.04em] text-foreground">
                {shoutout.title}
              </h3>
            )}
            {shoutout.text && (
              <p className="mt-2 max-w-[62ch] text-[13.5px] leading-[1.8] text-[#968c8d]">
                {shoutout.text}
              </p>
            )}
            {shoutoutLinks.length > 0 && (
              <ul className="font-mono mt-5 flex flex-wrap gap-x-6 gap-y-3 text-[10px] uppercase tracking-[0.24em]">
                {shoutoutLinks.map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 border-b border-[rgba(255,255,255,0.11)] pb-1 text-[#c9c1c2] transition-colors duration-500 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-[#ff2d1a] hover:text-white focus-visible:border-[#ff2d1a] focus-visible:text-white"
                    >
                      {link.label}
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </ProtoWrap>
    </PageShell>
  );
}
