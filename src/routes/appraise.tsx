import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { Honeypot } from "@/components/Honeypot";
import { HONEYPOT_FIELD } from "@/lib/formGuard";
import { sellPhotoProblem } from "@/lib/sellPhotos";
import { useAccount } from "@/lib/account";
import { SITE_URL } from "@/lib/site";
import {
  APPRAISE_MAX_PHOTOS,
  communityPhotoUrl,
  publishedAppraisalsQueryOptions,
  sendAppraisal,
  type PublishedAppraisal,
} from "@/lib/appraisals";

const DESCRIPTION =
  "Send us your card and we'll tell you what we think it's worth — and whether to hold, grade or sell.";

export const Route = createFileRoute("/appraise")({
  head: () => ({
    meta: [
      { title: "Appraise My Card | Scammy Collectors" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Appraise My Card | Scammy Collectors" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${SITE_URL}/appraise` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/appraise` }],
  }),
  component: AppraisePage,
});

function AppraisePage() {
  const { data: published = [] } = useQuery(publishedAppraisalsQueryOptions());
  return (
    <PageShell>
      <ProtoWrap>
        <CategoryHead
          eyebrow="Appraise my card"
          title={
            <>
              What&apos;s it <span className="text-neon italic">worth?</span>
            </>
          }
          description="Show us the card. We'll give you a value range and an honest call: hold it, grade it, or sell it now. The best ones end up below."
        />
        <div className="card-fiche find-sell pb-16">
          <AppraiseForm />
        </div>
        {published.length > 0 && <Appraisals list={published} />}
      </ProtoWrap>
    </PageShell>
  );
}

function AppraiseForm() {
  const id = useId();
  const { user, profile } = useAccount();
  const [files, setFiles] = useState<File[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");

  const pick = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      const problem = sellPhotoProblem(file);
      if (problem) {
        setError(problem);
        continue;
      }
      if (next.length < APPRAISE_MAX_PHOTOS) next.push(file);
    }
    setFiles(next);
  };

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
      await sendAppraisal(
        {
          card: String(f.get("card") ?? ""),
          files,
          displayName: String(f.get("display_name") ?? ""),
          email: String(f.get("email") ?? ""),
          consent: Boolean(f.get("consent")),
        },
        setProgress,
      );
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setProgress("");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div className="offer-done" role="status">
        <p className="display-font">In the queue.</p>
        <p>
          We&apos;ll take a proper look. If we pick yours, the appraisal shows up on this page — and
          only after we&apos;ve written it.
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="offer-form find-form">
      <label className="field">
        <span className="micro font-mono">The card</span>
        <input
          name="card"
          required
          maxLength={300}
          placeholder="Player, set, parallel, numbering, condition"
        />
      </label>
      <div className="field">
        <label htmlFor={`${id}-ph`} className="micro font-mono">
          Photos, front and back (1 to {APPRAISE_MAX_PHOTOS})
        </label>
        <input
          id={`${id}-ph`}
          type="file"
          accept="image/*"
          multiple
          disabled={files.length >= APPRAISE_MAX_PHOTOS}
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = "";
          }}
        />
        {files.length > 0 && (
          <ul className="sell-files font-mono">
            {files.map((file, i) => (
              <li key={`${file.name}-${i}`}>
                <span>
                  {i === 0 ? "Main · " : ""}
                  {file.name}
                </span>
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
          Private until we publish: only we can see them. If we publish your appraisal, only the
          main photo goes public.
        </p>
      </div>
      <label className="field">
        <span className="micro font-mono">Name or handle to show (optional)</span>
        <input
          key={profile?.handle ?? "anon"}
          name="display_name"
          maxLength={40}
          defaultValue={profile ? `@${profile.handle}` : ""}
          placeholder="Leave it empty to stay anonymous"
        />
      </label>
      <label className="field">
        <span className="micro font-mono">Email</span>
        <input
          key={user?.email ?? "anon"}
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          defaultValue={user?.email ?? ""}
        />
        <span className="note">Only for us, in case we have a question. Never shown.</span>
      </label>
      <label className="consent">
        <input type="checkbox" name="consent" value="yes" onChange={() => setError(null)} />
        <span>
          Scammy Collectors may publish the appraisal on this page, with the main photo and the name
          above (if I gave one). Never my email.
        </span>
      </label>
      <Honeypot id={`${id}-hp`} />
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
      {progress && <p className="note">{progress}</p>}
      <button type="submit" className="buy" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Appraise my card"}
      </button>
    </form>
  );
}

function Appraisals({ list }: { list: PublishedAppraisal[] }) {
  // One scale for every bar on the page, so the ranges can be compared at a glance.
  const lo = Math.min(...list.map((a) => a.value_min)) * 0.7;
  const hi = Math.max(...list.map((a) => a.value_max)) * 1.1;
  const pct = (v: number) => (hi > lo ? ((v - lo) / (hi - lo)) * 100 : 50);
  return (
    <section className="card-fiche pb-24">
      <div className="sec">
        <div className="eyeb">
          <i />
          <span>The verdicts</span>
        </div>
        <h2>Appraised</h2>
        <div className="appraisals">
          {list.map((a) => (
            <AppraisalCard key={a.id} a={a} left={pct(a.value_min)} right={pct(a.value_max)} />
          ))}
        </div>
      </div>
    </section>
  );
}

function AppraisalCard({ a, left, right }: { a: PublishedAppraisal; left: number; right: number }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="appraisal">
      <div className="appraisal-top">
        <img src={communityPhotoUrl(a.public_photo)} alt={a.card} loading="lazy" />
        <div className="min-w-0">
          <h3>{a.card}</h3>
          {a.display_name && <p className="by font-mono">{a.display_name}</p>}
        </div>
      </div>
      <button
        type="button"
        className="appraisal-reveal"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide appraisal" : "Reveal appraisal"}
      </button>
      <div className="appraisal-verdict" hidden={!open}>
        <div className="appraisal-row">
          <span className="micro">Value range</span>
          <span className="font-mono text-neon">
            €{a.value_min}–€{a.value_max}
          </span>
        </div>
        <div className="appraisal-range" aria-hidden="true">
          <i style={{ left: `${left}%`, width: `${Math.max(2, right - left)}%` }} />
        </div>
        <span className="badge-neon appraisal-badge">{a.verdict}</span>
        {a.note && <p className="appraisal-note">{a.note}</p>}
        <p className="appraisal-disclaimer font-mono">An opinion, not a guarantee of sale price</p>
        {a.verdict === "Sell now" && (
          <Link to="/find-sell" search={{ tab: "sell" }} className="appraisal-sell">
            Sell it to us <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </article>
  );
}
