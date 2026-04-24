import { Star, Quote } from "lucide-react";
import { type Testimonial } from "@/lib/testimonials";
import { SectionHeader } from "./SectionHeader";

export function TestimonialsStrip({ items }: { items: Testimonial[] }) {
  if (items.length === 0) return null;

  return (
    <section className="relative py-24 px-4 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          align="center"
          eyebrow="Real Buyers"
          title="What collectors say"
          description="Reviews straight from our Vinted DMs and inbox."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <article
              key={t.id}
              className="surface-card rounded-xl p-6 flex flex-col gap-4 hover:translate-y-[-3px] transition-transform"
            >
              <div className="flex items-center justify-between">
                <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < t.rating
                          ? "fill-[oklch(0.85_0.18_85)] text-[oklch(0.85_0.18_85)]"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  ))}
                </div>
                <Quote className="h-5 w-5 text-neon/40" />
              </div>

              {t.image_url && (
                <a
                  href={t.image_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-md overflow-hidden border border-border hover:border-[var(--neon)] transition-colors"
                >
                  <img
                    src={t.image_url}
                    alt={`Review screenshot from ${t.author_name}`}
                    loading="lazy"
                    className="w-full h-auto max-h-48 object-cover"
                  />
                </a>
              )}

              <p className="text-sm text-foreground leading-relaxed flex-1">
                "{t.content}"
              </p>

              <div className="flex items-center gap-2 pt-2 border-t border-border">
                <div className="h-8 w-8 rounded-full bg-[oklch(0.58_0.24_25/0.15)] border border-[oklch(0.58_0.24_25/0.3)] flex items-center justify-center text-xs font-bold text-neon">
                  {t.author_name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-chrome-bright">{t.author_name}</p>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground display-font">
                    Verified Vinted buyer
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
