import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap } from "@/components/CategoryHeader";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

export const Route = createFileRoute("/contact")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Contact — Scammy Collectors" },
      {
        name: "description",
        content:
          "Questions, trades and want lists — reach Scammy Collectors on Instagram, Vinted or email.",
      },
      { property: "og:title", content: "Contact — Scammy Collectors" },
      {
        property: "og:description",
        content: "Chasing a specific card? Write to us, we answer everything.",
      },
    ],
  }),
  component: ContactPage,
});

const SUBJECTS = [
  "Question about a card",
  "Looking for a specific piece",
  "Trade offer",
  "Problem with an order",
  "Breaks",
  "Something else",
];

/** Literal port of entrega/prototipos/08-about-contact-vinted.html, the Contact section. */
function ContactPage() {
  const { data: settings } = useSuspenseQuery(siteSettingsQueryOptions());
  const c = settings.contact;
  const [sent, setSent] = useState(false);

  const channels = [
    {
      t: "Instagram",
      s: `${c.instagram} — fastest way to reach us`,
      r: c.instagram_reply,
      href: c.instagram_url,
    },
    {
      t: "Vinted",
      s: `${c.vinted_handle} — for anything about an order`,
      r: c.vinted_reply,
      href: settings.vinted.url,
    },
    { t: "Email", s: c.email, r: c.email_reply, href: `mailto:${c.email}` },
  ];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <PageShell>
      <ProtoWrap>
        <div className="cgrid">
          <div>
            <div className="mb-[14px] flex items-center gap-[11px]">
              <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
              <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">
                Get in touch
              </span>
            </div>
            <h1 className="display-font">
              Questions, trades
              <br />
              and want lists
            </h1>
            <p className="sub">
              Chasing a specific card? Want more photos before you buy? Write to us — we answer
              everything, even when the answer is that we don't have it.
            </p>

            <div className="chans">
              {channels.map((ch) => (
                <a
                  key={ch.t}
                  className="chan"
                  href={ch.href}
                  target={ch.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                >
                  <div>
                    <p className="t">{ch.t}</p>
                    <p className="s">{ch.s}</p>
                  </div>
                  <p className="r font-mono">
                    Reply<b>{ch.r}</b>
                  </p>
                </a>
              ))}
            </div>
          </div>

          <div className="proto-form">
            {sent ? (
              <div className="py-8 text-center">
                <p className="ct font-mono">Message sent</p>
                <h3 className="display-font text-2xl font-bold text-foreground">
                  Thanks — got it.
                </h3>
                <p className="mt-3 text-sm text-muted-foreground">
                  We'll get back to you as fast as we can.
                </p>
              </div>
            ) : (
              <form onSubmit={onSubmit}>
                <p className="ct font-mono">Send a message</p>
                <div className="fld">
                  <label htmlFor="c-name">Name</label>
                  <input id="c-name" placeholder="What we should call you" required />
                </div>
                <div className="fld">
                  <label htmlFor="c-email">Email</label>
                  <input id="c-email" type="email" placeholder="So we can reply" required />
                </div>
                <div className="fld">
                  <label htmlFor="c-subject">Subject</label>
                  <select id="c-subject">
                    {SUBJECTS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="fld">
                  <label htmlFor="c-msg">Message</label>
                  <textarea id="c-msg" placeholder="Tell us what you need" required />
                </div>
                <button className="subm" type="submit">
                  Send
                </button>
                <p className="fnote">
                  If it's about a specific card, give us the player and the set — we'll get there
                  faster.
                </p>
              </form>
            )}
          </div>
        </div>
      </ProtoWrap>
    </PageShell>
  );
}
