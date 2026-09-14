import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Instagram, ExternalLink, MessageCircle } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { VINTED_URL } from "@/lib/data";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Scammy Collectors" },
      {
        name: "description",
        content: "Get in touch with Scammy Collectors. Buy, sell, trade, or just talk cards.",
      },
      { property: "og:title", content: "Contact — Scammy Collectors" },
      { property: "og:description", content: "Get in touch — buy, sell, or trade cards." },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <PageShell>
      <section className="px-4 md:px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <p className="display-font text-xs uppercase tracking-[0.4em] text-neon mb-4">
              Talk to us
            </p>
            <h1 className="display-font text-5xl md:text-7xl font-black text-chrome">
              Let's <span className="text-neon">talk cards</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-xl mx-auto">
              Buy, sell, trade, or just nerd out about the hobby. We answer fast.
            </p>
          </div>

          <div className="grid lg:grid-cols-5 gap-8">
            <div className="lg:col-span-3 surface-card rounded-2xl p-8">
              {sent ? (
                <div className="text-center py-12">
                  <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[oklch(0.58_0.24_25/0.15)] border border-[oklch(0.58_0.24_25/0.3)] mb-4 pulse-neon">
                    <MessageCircle className="h-7 w-7 text-neon" />
                  </div>
                  <h3 className="display-font text-2xl font-bold text-chrome">Message sent.</h3>
                  <p className="mt-2 text-muted-foreground">
                    We'll get back to you as fast as we can.
                  </p>
                </div>
              ) : (
                <form
                  className="space-y-5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSent(true);
                  }}
                >
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground display-font mb-2">
                      Name
                    </label>
                    <input
                      required
                      type="text"
                      className="w-full bg-input border border-border rounded-md px-4 py-3 focus:outline-none focus:border-[var(--neon)] transition-colors"
                      placeholder="Your name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground display-font mb-2">
                      Email
                    </label>
                    <input
                      required
                      type="email"
                      className="w-full bg-input border border-border rounded-md px-4 py-3 focus:outline-none focus:border-[var(--neon)] transition-colors"
                      placeholder="you@email.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground display-font mb-2">
                      Topic
                    </label>
                    <select className="w-full bg-input border border-border rounded-md px-4 py-3 focus:outline-none focus:border-[var(--neon)] transition-colors">
                      <option>Buy a card</option>
                      <option>Sell to you</option>
                      <option>Trade</option>
                      <option>General question</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground display-font mb-2">
                      Message
                    </label>
                    <textarea
                      required
                      rows={5}
                      className="w-full bg-input border border-border rounded-md px-4 py-3 focus:outline-none focus:border-[var(--neon)] transition-colors resize-none"
                      placeholder="What's on your mind?"
                    />
                  </div>
                  <button type="submit" className="w-full px-6 py-4 rounded-md font-bold btn-neon">
                    Send message
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-2 space-y-4">
              <a
                href={VINTED_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="block surface-card rounded-xl p-6 group"
              >
                <ExternalLink className="h-5 w-5 text-neon mb-3" />
                <h3 className="display-font font-bold text-lg text-chrome-bright">Vinted Store</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Fastest way to buy. Buyer protection included.
                </p>
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="block surface-card rounded-xl p-6 group"
              >
                <Instagram className="h-5 w-5 text-neon mb-3" />
                <h3 className="display-font font-bold text-lg text-chrome-bright">Instagram</h3>
                <p className="text-sm text-muted-foreground mt-1">DMs open. New drops daily.</p>
              </a>
              <a
                href="mailto:hello@scammycollectors.pt"
                className="block surface-card rounded-xl p-6 group"
              >
                <Mail className="h-5 w-5 text-neon mb-3" />
                <h3 className="display-font font-bold text-lg text-chrome-bright">Email</h3>
                <p className="text-sm text-muted-foreground mt-1">hello@scammycollectors.pt</p>
              </a>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
