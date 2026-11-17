import { priceCompStats, type Card } from "@/lib/cards";

const W = 520;
const H = 170;
const PAD = { l: 8, r: 8, t: 22, b: 26 };

const euros = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(2)}`;
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/**
 * "Why this price": the comparable sales typed in by hand in the admin. Needs two of them to say
 * anything, and never shows on sold or not-for-sale pieces.
 */
export function CardPriceComps({ card }: { card: Card }) {
  const comps = card.price_comps;
  if (comps.length < 2 || card.status === "sold" || card.is_nfs) return null;

  const { average, diffPct } = priceCompStats(card.price, comps);
  const rows = [...comps].sort((a, b) => b.date.localeCompare(a.date));

  const times = comps.map((c) => Date.parse(c.date));
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const prices = [...comps.map((c) => c.price), card.price];
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const x = (t: number) =>
    t1 === t0 ? W / 2 : PAD.l + 6 + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r - 12);
  const y = (p: number) =>
    hi === lo ? H / 2 : H - PAD.b - ((p - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const oursY = y(card.price);

  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>The receipts</span>
      </div>
      <h2 className="display-font">Why this price</h2>
      <p className="note">The sales we priced this one against. Real ones, dates and all.</p>

      <div className="stats">
        <div>
          <span className="k font-mono">Our price</span>
          <span className="v font-mono text-neon">{euros(card.price)}</span>
        </div>
        <div>
          <span className="k font-mono">Average sold</span>
          <span className="v font-mono">{euros(Math.round(average * 100) / 100)}</span>
        </div>
        <div>
          <span className="k font-mono">Vs average</span>
          <span className={`v font-mono${diffPct <= 0 ? " text-neon" : ""}`}>
            {diffPct > 0 ? "+" : diffPct < 0 ? "−" : ""}
            {Math.abs(diffPct)}%
          </span>
        </div>
      </div>

      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${comps.length} comparable sales between ${day(rows[rows.length - 1].date)} and ${day(rows[0].date)}, against our price of ${euros(card.price)}`}
      >
        <line className="ours" x1={PAD.l} x2={W - PAD.r} y1={oursY} y2={oursY} />
        <text className="ours-label" x={W - PAD.r} y={oursY - 7} textAnchor="end">
          Our price
        </text>
        {comps.map((c, i) => (
          <circle key={i} cx={x(Date.parse(c.date))} cy={y(c.price)} r={4.5} />
        ))}
        <text x={PAD.l} y={H - 6}>
          {day(rows[rows.length - 1].date)}
        </text>
        {t1 !== t0 && (
          <text x={W - PAD.r} y={H - 6} textAnchor="end">
            {day(rows[0].date)}
          </text>
        )}
      </svg>

      <div className="comps-wrap">
        <table className="comps">
          <thead>
            <tr>
              <th>Sold</th>
              <th>Card</th>
              <th>Where</th>
              <th>Price</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => (
              <tr key={i}>
                <td className="font-mono d">{day(c.date)}</td>
                <td>
                  {c.url ? (
                    <a href={c.url} target="_blank" rel="noopener noreferrer nofollow">
                      {c.label} ↗
                    </a>
                  ) : (
                    c.label
                  )}
                </td>
                <td>{c.where}</td>
                <td className="font-mono">{euros(c.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
