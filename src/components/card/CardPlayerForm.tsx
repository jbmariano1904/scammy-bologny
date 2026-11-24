import { useQuery } from "@tanstack/react-query";
import type { Card } from "@/lib/cards";
import { cardPlayerStats, isFootballCard, playerStatsQueryOptions } from "@/lib/playerStats";

/**
 * "Player form" on football cards: the season numbers, filled in every week by a scheduled task
 * (games, goals and assists for the current club in all competitions from Soccerway; the last
 * rated matches from FotMob) and correctable in the admin, with the date they were last
 * updated. Numbers only — no trend lines, nothing inferred. No numbers for the player, no block.
 */
export function CardPlayerForm({ card }: { card: Card }) {
  const football = isFootballCard(card);
  const { data = [] } = useQuery({ ...playerStatsQueryOptions(), enabled: football });
  const stats = football ? cardPlayerStats(card, data) : undefined;
  if (!stats) return null;

  const updated = new Date(stats.updated_at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const last5 = stats.last5 ?? [];

  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>On the pitch</span>
      </div>
      <h2 className="display-font">Player form</h2>
      <p className="note">
        {stats.player_name} · {stats.season}
        <br />
        Club, all competitions
      </p>

      <div className="stats">
        <div>
          <span className="k font-mono">Games</span>
          <span className="v font-mono">{stats.games}</span>
        </div>
        <div>
          <span className="k font-mono">Goals</span>
          <span className="v font-mono text-neon">{stats.goals}</span>
        </div>
        <div>
          <span className="k font-mono">Assists</span>
          <span className="v font-mono">{stats.assists}</span>
        </div>
      </div>

      {last5.length > 0 && (
        <>
          <p className="micro font-mono">
            Last {last5.length === 1 ? "rated match" : `${last5.length} rated matches`} · FotMob
            rating
          </p>
          <ol
            className="form5"
            aria-label={`Ratings of the last ${last5.length} matches, oldest first`}
          >
            {last5.map((v, i) => (
              <li key={i}>
                <i style={{ height: `${Math.min(10, Math.max(0, v)) * 10}%` }} />
                <span className="font-mono">{v.toFixed(1)}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      <p className="micro font-mono text-muted-foreground" style={{ marginTop: 22 }}>
        Updated {updated} · Stats: Soccerway · Ratings: FotMob
      </p>
    </section>
  );
}
