import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState, type FormEvent } from "react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { Honeypot } from "@/components/Honeypot";
import { HONEYPOT_FIELD } from "@/lib/formGuard";
import { sellPhotoProblem } from "@/lib/sellPhotos";
import { useAccount } from "@/lib/account";
import { SITE_URL } from "@/lib/site";
import { communityPhotoUrl } from "@/lib/appraisals";
import {
  castVote,
  myVote,
  pullTotalsQueryOptions,
  pullWeekQueryOptions,
  sendPullEntry,
  type PullEntry,
} from "@/lib/pull";

const DESCRIPTION =
  "Show off the best card you pulled this week. We pick the finalists, the collectors vote.";

export const Route = createFileRoute("/pull-of-the-week")({
  head: () => ({
    meta: [
      { title: "Pull of the Week | Scammy Collectors" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Pull of the Week | Scammy Collectors" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${SITE_URL}/pull-of-the-week` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/pull-of-the-week` }],
  }),
  component: PullPage,
});

function PullPage() {
  const { data: entries = [] } = useQuery(pullWeekQueryOptions());
  return (
    <PageShell>
      <ProtoWrap>
        <CategoryHead
          eyebrow="Pull of the week"
          title={
            <>
              Best rip of the <span className="text-neon italic">week</span>
            </>
          }
          description="Pulled something nasty? Send it in. We pick the finalists, you all vote, and the winner takes the homepage for a week."
        />
        {entries.length > 0 && <Vote entries={entries} />}
        <section className="card-fiche find-sell pb-24">
          <div className={entries.length > 0 ? "sec" : ""}>
            {entries.length > 0 && (
              <>
                <div className="eyeb">
                  <i />
                  <span>Your turn</span>
                </div>
                <h2>Enter your pull</h2>
              </>
            )}
            <EntryForm />
          </div>
        </section>
      </ProtoWrap>
    </PageShell>
  );
}

function Vote({ entries }: { entries: PullEntry[] }) {
  const qc = useQueryClient();
  const week = entries[0].week;
  const { data: totals } = useQuery(pullTotalsQueryOptions());
  const [mine, setMine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // Read after mount: the server has no idea what this browser voted.
  useEffect(() => setMine(myVote(week)), [week]);

  const votes = (id: string) => totals?.get(id) ?? 0;
  const total = entries.reduce((n, e) => n + votes(e.id), 0);
  const max = Math.max(1, ...entries.map((e) => votes(e.id)));

  const vote = async (e: PullEntry) => {
    setBusy(true);
    setMsg(null);
    try {
      const counted = await castVote(e.id, week);
      setMine(counted ? e.id : (myVote(week) ?? e.id));
      setMsg(counted ? `Vote counted for ${e.card}.` : "This browser already voted this week.");
      await qc.invalidateQueries({ queryKey: ["pull", "totals"] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Couldn't count the vote.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-fiche pb-10">
      <div className="pull-grid">
        {entries.map((e) => {
          const v = votes(e.id);
          const lead = total > 0 && v === max;
          return (
            <article key={e.id} className={`pull-entry ${lead ? "is-lead" : ""}`}>
              <div className="pull-photo">
                <img src={communityPhotoUrl(e.public_photo)} alt={e.card} loading="lazy" />
              </div>
              <h3>{e.card}</h3>
              <p className="pull-by font-mono">
                <span>{e.display_name}</span>
                <span>
                  {v} vote{v === 1 ? "" : "s"}
                  {total > 0 && ` · ${Math.round((v / total) * 100)}%`}
                </span>
              </p>
              <div className="pull-bar" aria-hidden="true">
                {mine && <i style={{ width: `${(v / max) * 100}%` }} />}
              </div>
              <button
                type="button"
                className={mine === e.id ? "pull-vote on" : "pull-vote"}
                disabled={busy || mine !== null}
                onClick={() => vote(e)}
              >
                {mine === e.id ? "Your vote" : "Vote"}
              </button>
            </article>
          );
        })}
      </div>
      <p className="pull-status font-mono" role="status">
        {msg ?? "One vote per visitor · closes Sunday at 23:59, Lisbon time"}
      </p>
    </section>
  );
}

function EntryForm() {
  const id = useId();
  const { profile } = useAccount();
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    if (f.get(HONEYPOT_FIELD)) {
      setState("sent");
      return;
    }
    setState("sending");
    try {
      await sendPullEntry({
        card: String(f.get("card") ?? ""),
        displayName: String(f.get("display_name") ?? ""),
        file,
        consent: Boolean(f.get("consent")),
      });
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div className="offer-done" role="status">
        <p className="display-font">Pull received.</p>
        <p>
          We look at every one. If yours makes the cut, it shows up in the vote — nothing goes
          public before we approve it.
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="offer-form find-form">
      <div className="field">
        <label htmlFor={`${id}-ph`} className="micro font-mono">
          Photo of the pull
        </label>
        <input
          id={`${id}-ph`}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const picked = e.target.files?.[0] ?? null;
            const problem = picked ? sellPhotoProblem(picked) : null;
            setError(problem);
            setFile(problem ? null : picked);
          }}
        />
      </div>
      <label className="field">
        <span className="micro font-mono">The card</span>
        <input
          name="card"
          required
          maxLength={200}
          placeholder="Player, set, parallel, numbering"
        />
      </label>
      <label className="field">
        <span className="micro font-mono">Name or handle to show</span>
        <input
          key={profile?.handle ?? "anon"}
          name="display_name"
          required
          maxLength={40}
          defaultValue={profile ? `@${profile.handle}` : ""}
        />
      </label>
      <label className="consent">
        <input type="checkbox" name="consent" value="yes" onChange={() => setError(null)} />
        <span>
          Scammy Collectors may show my photo, the card and the name above on this page and, if it
          wins, on the homepage.
        </span>
      </label>
      <Honeypot id={`${id}-hp`} />
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
      <button type="submit" className="buy" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Enter my pull"}
      </button>
    </form>
  );
}
