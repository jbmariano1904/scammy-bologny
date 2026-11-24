import { useMemo, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cardPlayers, type Card } from "@/lib/cards";
import {
  isFootballCard,
  playerKey,
  playerStatsQueryOptions,
  type PlayerStats,
} from "@/lib/playerStats";

/**
 * Season numbers for the players on the football cards that are for sale — the "Player form"
 * block on the card page. A scheduled task fills them in every Monday (Soccerway + FotMob);
 * a save here corrects a row until the next run overwrites it.
 */
export function PlayersPanel({ cards }: { cards: Card[] }) {
  const { data: stats } = useSuspenseQuery(playerStatsQueryOptions());

  const players = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const card of cards) {
      if (card.status !== "available" || !isFootballCard(card)) continue;
      for (const name of cardPlayers(card)) {
        const key = playerKey(name);
        if (key && !byKey.has(key)) byKey.set(key, name.trim());
      }
    }
    return [...byKey]
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [cards]);

  return (
    <div>
      <p className="mb-3 max-w-[70ch] text-sm text-muted-foreground">
        Filled automatically every Monday (Soccerway + FotMob). A manual save is overwritten on the
        next run.
      </p>
      <p className="mb-6 max-w-[70ch] text-sm text-muted-foreground">
        Players on the football cards currently for sale. Fill in a player and the card page shows
        "Player form" with the date you last saved it; leave a player empty and the block stays off.
        Ratings are optional, oldest match first.
      </p>
      {players.length === 0 ? (
        <p className="text-sm text-muted-foreground">No football cards for sale right now.</p>
      ) : (
        <div className="admin-panel divide-y divide-[rgba(255,255,255,0.11)]">
          {players.map((p) => {
            const row = stats.find((s) => s.player_key === p.key);
            // Remount when the stored row changes, so the inputs pick up what was saved.
            return <PlayerRow key={`${p.key}:${row?.updated_at ?? ""}`} player={p} row={row} />;
          })}
        </div>
      )}
    </div>
  );
}

const numCls = "admin-input font-mono w-full";

function PlayerRow({ player, row }: { player: { key: string; name: string }; row?: PlayerStats }) {
  const qc = useQueryClient();
  const [season, setSeason] = useState(row?.season ?? "");
  const [games, setGames] = useState(row ? String(row.games) : "");
  const [goals, setGoals] = useState(row ? String(row.goals) : "");
  const [assists, setAssists] = useState(row ? String(row.assists) : "");
  const [ratings, setRatings] = useState<string[]>(
    Array.from({ length: 5 }, (_, i) => (row?.last5?.[i] != null ? String(row.last5[i]) : "")),
  );

  const save = useMutation({
    mutationFn: async () => {
      const count = (label: string, v: string) => {
        const n = v.trim() === "" ? 0 : Number(v);
        if (!Number.isInteger(n) || n < 0) throw new Error(`${label} must be a whole number.`);
        return n;
      };
      if (!season.trim()) throw new Error('Season is required, e.g. "2026/27 · Benfica".');
      const last5 = ratings
        .filter((r) => r.trim() !== "")
        .map((r) => {
          const n = Math.round(Number(r.replace(",", ".")) * 10) / 10;
          if (!Number.isFinite(n) || n < 0 || n > 10) throw new Error("Ratings go from 0 to 10.");
          return n;
        });
      const { error } = await supabase.from("player_stats").upsert(
        {
          player_key: player.key,
          player_name: player.name,
          season: season.trim(),
          games: count("Games", games),
          goals: count("Goals", goals),
          assists: count("Assists", assists),
          last5: last5.length ? last5 : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "player_key" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["player_stats"] });
      toast.success(`${player.name} saved`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("player_stats").delete().eq("player_key", player.key);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["player_stats"] });
      toast.success(`${player.name}: numbers removed`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const field = (label: string, value: string, onChange: (v: string) => void, extra = {}) => (
    <label className="block min-w-0">
      <span className="admin-label">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={numCls}
        aria-label={`${player.name} — ${label}`}
        {...extra}
      />
    </label>
  );

  return (
    <form
      className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,3fr)_minmax(0,3fr)_auto] lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{player.name}</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {row
            ? `Updated ${new Date(row.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
            : "No numbers yet"}
        </p>
      </div>
      {/* The season carries the club ("2026/27 · Bournemouth"): it gets the room, its own row on a phone. */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-[minmax(0,2.6fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 sm:col-span-1">
          {field("Season", season, setSeason, { placeholder: "2026/27 · Benfica", maxLength: 40 })}
        </div>
        {field("Games", games, setGames, { inputMode: "numeric" })}
        {field("Goals", goals, setGoals, { inputMode: "numeric" })}
        {field("Assists", assists, setAssists, { inputMode: "numeric" })}
      </div>
      <div className="min-w-0">
        <span className="admin-label">Last 5 ratings (oldest → latest, optional)</span>
        <div className="grid grid-cols-5 gap-2">
          {ratings.map((r, i) => (
            <input
              key={i}
              value={r}
              onChange={(e) => setRatings(ratings.map((x, j) => (j === i ? e.target.value : x)))}
              className={numCls}
              inputMode="decimal"
              placeholder="–"
              aria-label={`${player.name} — rating ${i + 1} of 5`}
            />
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={save.isPending} className="admin-btn">
          {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Save
        </button>
        {row && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
            aria-label={`Remove ${player.name}'s numbers`}
            className="rounded-md border border-border p-2.5 text-muted-foreground hover:border-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </form>
  );
}
