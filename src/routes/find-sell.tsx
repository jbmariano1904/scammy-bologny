import { createFileRoute, Link } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useId, useState, type FormEvent } from "react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { Honeypot } from "@/components/Honeypot";
import { HONEYPOT_FIELD, tooSoonMessage } from "@/lib/formGuard";
import { sendRequest } from "@/lib/requests";
import { SELL_MAX_PHOTOS, sellPhotoProblem, uploadSellPhoto } from "@/lib/sellPhotos";
import { SITE_URL } from "@/lib/site";

const tabs = ["find", "sell"] as const;
const searchSchema = z.object({ tab: fallback(z.enum(tabs), "find").default("find") });
const DESCRIPTION =
  "Chasing a card we don't have, or selling yours? Tell us and we'll get back to you.";

export const Route = createFileRoute("/find-sell")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Find a Card or Sell to Us | Scammy Collectors" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Find a Card or Sell to Us | Scammy Collectors" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${SITE_URL}/find-sell` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/find-sell` }],
  }),
  component: FindSellPage,
});

function FindSellPage() {
  const { tab } = Route.useSearch();
  return (
    <PageShell>
      <ProtoWrap>
        <CategoryHead
          eyebrow="The hunt goes both ways"
          title="Find it. Or sell it."
          description="Chasing a grail we don't stock? We'll go looking. Sitting on cards you'd rather turn into cash? Show us."
        />
        <div className="flex flex-wrap gap-2 pb-[26px]" role="tablist" aria-label="Form">
          {tabs.map((t) => (
            <Link
              key={t}
              to="/find-sell"
              search={{ tab: t }}
              replace
              role="tab"
              aria-selected={tab === t}
              className={`rounded-full border px-4 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors duration-300 ease-in-out ${
                tab === t
                  ? "badge-neon"
                  : "border-border text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
              }`}
            >
              {t === "find" ? "Find me a card" : "Sell to us"}
            </Link>
          ))}
        </div>
        <div className="card-fiche find-sell pb-24" role="tabpanel">
          {tab === "find" ? <FindForm key="find" /> : <SellForm key="sell" />}
        </div>
      </ProtoWrap>
    </PageShell>
  );
}

function Done({ title, children }: { title: string; children: string }) {
  return (
    <div className="offer-done" role="status">
      <p className="display-font">{title}</p>
      <p>{children}</p>
    </div>
  );
}

function FindForm() {
  const id = useId();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    try {
      const wanted = String(f.get("wanted") ?? "").trim();
      if (!wanted) throw new Error("Tell us which card you're after.");
      await sendRequest(
        {
          kind: "find",
          name: String(f.get("name") ?? ""),
          email: String(f.get("email") ?? ""),
          message: String(f.get("note") ?? ""),
          data: { wanted, budget: String(f.get("budget") ?? "").trim() },
        },
        String(f.get(HONEYPOT_FIELD) ?? ""),
      );
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <Done title="The hunt is on.">
        Got it. We'll dig through our contacts and breaks, and email you when we find it — or when
        we've honestly run out of places to look.
      </Done>
    );
  }
  return (
    <form onSubmit={onSubmit} className="offer-form find-form">
      <label className="field">
        <span className="micro font-mono">The card you&apos;re chasing</span>
        <input
          name="wanted"
          required
          maxLength={300}
          placeholder="Player, set, parallel, numbering"
        />
      </label>
      <label className="field">
        <span className="micro font-mono">Budget (optional)</span>
        <input name="budget" maxLength={60} placeholder="e.g. up to €250" />
      </label>
      <label className="field">
        <span className="micro font-mono">Anything else (optional)</span>
        <textarea name="note" rows={3} maxLength={5000} />
      </label>
      <label className="field">
        <span className="micro font-mono">Name</span>
        <input name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label className="field">
        <span className="micro font-mono">Email</span>
        <input name="email" type="email" required maxLength={254} autoComplete="email" />
      </label>
      <Honeypot id={`${id}-hp`} />
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
      <button type="submit" className="buy" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Start the hunt"}
      </button>
    </form>
  );
}

function SellForm() {
  const id = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pick = (list: FileList | null) => {
    setError(null);
    const picked = Array.from(list ?? []);
    const bad = picked.map(sellPhotoProblem).find(Boolean);
    if (bad) setError(bad);
    const ok = picked.filter((f) => !sellPhotoProblem(f));
    const next = [...files, ...ok].slice(0, SELL_MAX_PHOTOS);
    if (files.length + ok.length > SELL_MAX_PHOTOS) {
      setError(`Up to ${SELL_MAX_PHOTOS} photos — we kept the first ${SELL_MAX_PHOTOS}.`);
    }
    setFiles(next);
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const honeypot = String(f.get(HONEYPOT_FIELD) ?? "");
    setError(null);
    if (honeypot) {
      setState("sent");
      return;
    }
    const cards = String(f.get("cards") ?? "").trim();
    if (!cards) {
      setError("List the cards you'd like to sell.");
      return;
    }
    const soon = tooSoonMessage();
    if (soon) {
      setError(soon);
      return;
    }
    setState("sending");
    try {
      const photos: string[] = [];
      for (const [i, file] of files.entries()) {
        setProgress(`Uploading photo ${i + 1} of ${files.length}…`);
        photos.push(await uploadSellPhoto(file));
      }
      setProgress("");
      await sendRequest({
        kind: "sell",
        name: String(f.get("name") ?? ""),
        email: String(f.get("email") ?? ""),
        data: { cards, photos },
      });
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setProgress("");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <Done title="Quote request received.">
        We'll look at the cards and the photos ourselves and email you what we can offer. No
        pressure, no obligation.
      </Done>
    );
  }
  return (
    <form onSubmit={onSubmit} className="offer-form find-form">
      <label className="field">
        <span className="micro font-mono">What are you selling</span>
        <textarea
          name="cards"
          required
          rows={5}
          maxLength={2000}
          placeholder="List the cards: player, set, numbering, condition"
        />
      </label>
      <div className="field">
        <label htmlFor={`${id}-ph`} className="micro font-mono">
          Photos, front and back (optional, up to {SELL_MAX_PHOTOS})
        </label>
        <input
          id={`${id}-ph`}
          type="file"
          accept="image/*"
          multiple
          disabled={files.length >= SELL_MAX_PHOTOS}
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = "";
          }}
        />
        {files.length > 0 && (
          <ul className="sell-files font-mono">
            {files.map((file, i) => (
              <li key={`${file.name}-${i}`}>
                <span>{file.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="note">
          The photos are only used to value your cards. They&apos;re private: only we can see them,
          and they&apos;re shrunk in your browser before they&apos;re sent.
        </p>
      </div>
      <label className="field">
        <span className="micro font-mono">Name</span>
        <input name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label className="field">
        <span className="micro font-mono">Email</span>
        <input name="email" type="email" required maxLength={254} autoComplete="email" />
      </label>
      <Honeypot id={`${id}-hp`} />
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
      {progress && <p className="note">{progress}</p>}
      <button type="submit" className="buy" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Get a quote"}
      </button>
    </form>
  );
}
