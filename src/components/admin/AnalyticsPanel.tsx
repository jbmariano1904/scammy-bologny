import { useSuspenseQuery } from "@tanstack/react-query";
import { TrendingUp, MousePointerClick, Eye, Layers } from "lucide-react";
import { analyticsQueryOptions } from "@/lib/admin-stats";
import { resolveImage, type Card } from "@/lib/cards";

export function AnalyticsPanel({ cards }: { cards: Card[] }) {
  const { data: stats } = useSuspenseQuery(analyticsQueryOptions());
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const ctr = stats.total_views > 0 ? (stats.total_clicks / stats.total_views) * 100 : 0;

  const topCards = stats.per_card
    .map((s) => ({ ...s, card: cardById.get(s.card_id) }))
    .filter((s) => s.card)
    .slice(0, 10);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={Eye}
          label="Total views"
          value={stats.total_views}
          hint={`${stats.views_7d} in last 7d`}
        />
        <Stat
          icon={MousePointerClick}
          label="Vinted clicks"
          value={stats.total_clicks}
          hint={`${stats.clicks_7d} in last 7d`}
        />
        <Stat
          icon={TrendingUp}
          label="Click-through rate"
          value={`${ctr.toFixed(1)}%`}
          hint="clicks ÷ views"
        />
        <Stat
          icon={Layers}
          label="Items tracked"
          value={stats.per_card.length}
          hint={`of ${cards.length} total`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 surface-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="display-font text-sm font-bold uppercase tracking-[0.4em] text-chrome">
              Most-viewed cards
            </h3>
          </div>
          {topCards.length === 0 ? (
            <p className="px-5 py-12 text-sm text-muted-foreground text-center">
              No views recorded yet. Share a card link to start collecting data.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-[0.4em] text-muted-foreground display-font">
                <tr>
                  <th className="text-left px-4 py-3">Card</th>
                  <th className="text-right px-4 py-3">Views</th>
                  <th className="text-right px-4 py-3">Clicks</th>
                  <th className="text-right px-4 py-3">CTR</th>
                </tr>
              </thead>
              <tbody>
                {topCards.map((s) => {
                  const cardCtr = s.views > 0 ? (s.clicks / s.views) * 100 : 0;
                  return (
                    <tr key={s.card_id} className="border-t border-border">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImage(s.card!.image_url)}
                            alt=""
                            className="h-10 w-7 object-cover rounded"
                          />
                          <div className="min-w-0">
                            <p className="font-medium truncate">{s.card!.title}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {s.card!.team} · {s.card!.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono px-4 py-3 text-right font-bold text-chrome-bright">
                        {s.views}
                      </td>
                      <td className="font-mono px-4 py-3 text-right text-neon font-bold">
                        {s.clicks}
                      </td>
                      <td className="font-mono px-4 py-3 text-right text-xs text-muted-foreground">
                        {cardCtr.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="surface-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="display-font text-sm font-bold uppercase tracking-[0.4em] text-chrome">
              Views by category
            </h3>
          </div>
          {stats.per_category.length === 0 ? (
            <p className="px-5 py-12 text-sm text-muted-foreground text-center">No data yet.</p>
          ) : (
            <ul className="p-4 space-y-3">
              {stats.per_category.map((c) => {
                const pct = stats.total_views > 0 ? (c.views / stats.total_views) * 100 : 0;
                return (
                  <li key={c.category}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium uppercase tracking-wider text-xs display-font">
                        {c.category}
                      </span>
                      <span className="font-mono text-muted-foreground text-xs">
                        {c.views} · {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-card overflow-hidden">
                      <div
                        className="h-full bg-neon rounded-full"
                        style={{ width: `${pct}%`, background: "var(--neon)" }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Eye;
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <div className="surface-card rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs uppercase tracking-[0.4em] text-muted-foreground display-font">
          {label}
        </span>
        <Icon className="h-4 w-4 text-neon" />
      </div>
      <p className="font-mono text-3xl font-black text-chrome-bright">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}
