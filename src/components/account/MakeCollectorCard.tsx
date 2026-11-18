import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cardsQueryOptions, cardTeams, normalise } from "@/lib/cards";
import type { Collects, Profile } from "@/lib/account";
import { NAME_MAX, cleanHandle, handleProblem, nameProblem } from "@/lib/handle";
import { useAuth } from "@/hooks/useAuth";
import { CollectorCard } from "./CollectorCard";

const NO_CLUB = "";
const COLLECTS: { key: Collects; label: string }[] = [
  { key: "football", label: "Football" },
  { key: "tcg", label: "TCG" },
  { key: "both", label: "Both" },
];

/** Every club that appears on a card, one spelling each, A to Z. */
function clubsFromCards(cards: { team: string; teams: string[] }[]): string[] {
  const byKey = new Map<string, string>();
  for (const c of cards)
    for (const t of cardTeams(c)) {
      const k = normalise(t);
      if (k && !byKey.has(k)) byKey.set(k, t.trim());
    }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

/**
 * "Make your collector card": the form on one side, the card updating live on the other (on
 * top, on a phone). Saving creates the profile — the database hands out the collector number —
 * or updates it when the card already exists.
 */
export function MakeCollectorCard({
  userId,
  existing,
  onDone,
}: {
  userId: string;
  existing: Profile | null;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const { data: cards = [] } = useQuery(cardsQueryOptions());
  const [handle, setHandle] = useState(existing?.handle ?? "");
  const [name, setName] = useState(existing?.display_name ?? "");
  const [club, setClub] = useState(existing?.club ?? NO_CLUB);
  const [collects, setCollects] = useState<Collects>(existing?.collects ?? "both");
  const [chasing, setChasing] = useState(existing?.looking_for ?? "");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clubs = useMemo(() => {
    const list = clubsFromCards(cards);
    return existing?.club && !list.includes(existing.club) ? [existing.club, ...list] : list;
  }, [cards, existing?.club]);
  const { isAdmin } = useAuth();
  const problem = handleProblem(handle, isAdmin);
  const badName = nameProblem(name, isAdmin);
  const h = cleanHandle(handle);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (problem || badName) return;
    setSaving(true);
    setError(null);
    const fields = {
      handle: h,
      display_name: name.trim() || null,
      club: club || null,
      collects,
      looking_for: chasing.trim() || null,
    };
    const { error: err } = existing
      ? await supabase.from("profiles").update(fields).eq("user_id", userId)
      : await supabase.from("profiles").insert({ user_id: userId, ...fields });
    setSaving(false);
    if (err) {
      setError(
        err.code === "23505"
          ? "That handle is taken. Try another."
          : err.message.includes("profiles_handle")
            ? "That handle isn't allowed. Pick another."
            : err.message,
      );
      return;
    }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    onDone();
  };

  return (
    <div className="make-card">
      <div className="make-card-preview">
        <CollectorCard
          face={{
            handle: h,
            display_name: name.trim() || null,
            club: club || null,
            collects,
            looking_for: chasing.trim() || null,
            collector_number: existing?.collector_number ?? null,
          }}
        />
      </div>
      <form onSubmit={onSubmit} className="offer-form make-card-form" noValidate>
        <label className="field">
          <span className="micro font-mono">Your handle</span>
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            onBlur={() => setTouched(true)}
            maxLength={23}
            placeholder="@yourname"
            autoComplete="off"
            aria-invalid={touched && !!problem}
            aria-describedby="handle-help"
          />
          <span id="handle-help" className={`note${touched && problem ? " bad" : ""}`}>
            {touched && problem
              ? problem
              : "3–22 letters, numbers or _. It's how the shop sees you."}
          </span>
        </label>
        <label className="field">
          <span className="micro font-mono">Name (optional)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX}
            placeholder="Shown big on the card"
            autoComplete="nickname"
            aria-invalid={!!badName}
            aria-describedby="name-help"
          />
          <span id="name-help" className={`note${badName ? " bad" : ""}`}>
            {badName ?? `Up to ${NAME_MAX} characters. Leave it empty to show just your @handle.`}
          </span>
        </label>
        <label className="field">
          <span className="micro font-mono">Club</span>
          <select value={club} onChange={(e) => setClub(e.target.value)}>
            <option value={NO_CLUB}>No club, just cards</option>
            {clubs.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="micro font-mono">You collect</span>
          <div className="loupe-row" role="group" aria-label="You collect">
            {COLLECTS.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={collects === o.key}
                className={`loupe-pill${collects === o.key ? " badge-neon" : ""}`}
                onClick={() => setCollects(o.key)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span className="micro font-mono">What you&apos;re chasing (optional)</span>
          <input
            value={chasing}
            onChange={(e) => setChasing(e.target.value)}
            maxLength={40}
            placeholder="Low-numbered rookies"
            autoComplete="off"
          />
        </label>
        {error && (
          <p role="alert" className="offer-error">
            {error}
          </p>
        )}
        <div className="acts">
          <button type="submit" className="buy" disabled={saving}>
            {saving ? "Saving…" : existing ? "Save changes" : "Make my card"}
          </button>
          {existing && (
            <button type="button" className="act" onClick={onDone}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
