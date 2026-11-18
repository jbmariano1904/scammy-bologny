import { createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { Honeypot } from "@/components/Honeypot";
import { HONEYPOT_FIELD } from "@/lib/formGuard";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";
import { useAccount } from "@/lib/account";
import {
  publicBreakQueryOptions,
  reserveSpots,
  type PublicBreak,
  type PublicSpot,
} from "@/lib/breaks";

// Behind shop.breaks_enabled: while it's off this page doesn't exist (404, no link, no sitemap).
export const Route = createFileRoute("/breaks")({
  loader: async ({ context: { queryClient } }) => {
    const settings = await queryClient.ensureQueryData(siteSettingsQueryOptions());
    if (!settings.shop.breaks_enabled) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Break Room | Scammy Collectors" },
      { name: "description", content: "Pick your spots in our next break." },
    ],
  }),
  component: BreaksPage,
});

function BreaksPage() {
  const { data, isLoading } = useQuery(publicBreakQueryOptions());
  return (
    <PageShell>
      <ProtoWrap>
        <CategoryHead
          eyebrow="Break room"
          title={
            <>
              Pick your spot in the <span className="text-neon italic">break</span>
            </>
          }
          description="Every spot is a slice of the box. Grab yours, and once they're all gone, we rip it live."
        />
        <div className="card-fiche pb-24">
          {isLoading ? null : data ? (
            <Break brk={data.brk} spots={data.spots} />
          ) : (
            <p className="break-none">No break open right now. The next one lands here.</p>
          )}
        </div>
      </ProtoWrap>
    </PageShell>
  );
}

const euros = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(2)}`;

function Break({ brk, spots }: { brk: PublicBreak; spots: PublicSpot[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  const free = spots.filter((s) => s.status === "available").length;
  const chosen = spots.filter((s) => picked.includes(s.id));
  const total = chosen.reduce((n, s) => n + s.price, 0);
  const toggle = (id: string) =>
    setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);

  return (
    <>
      <p className="break-status font-mono">
        {brk.title}
        {brk.product && ` · ${brk.product}`} ·{" "}
        <b>
          {brk.status === "full"
            ? "Full · the break is on"
            : `${free} of ${spots.length} spots left`}
        </b>
      </p>
      {brk.description && <p className="break-desc">{brk.description}</p>}
      {brk.status === "full" && brk.live_url && (
        <a href={brk.live_url} target="_blank" rel="noopener noreferrer" className="buy break-live">
          Watch it live <ArrowUpRight className="h-4 w-4" />
        </a>
      )}

      <div className="break-spots">
        {spots.map((s) => {
          const on = picked.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              className={`break-spot ${s.status}`}
              aria-pressed={on}
              disabled={s.status !== "available" || brk.status !== "open"}
              onClick={() => toggle(s.id)}
            >
              <b>{s.name}</b>
              <span>
                {s.status === "taken"
                  ? "Taken"
                  : s.status === "requested"
                    ? "On hold"
                    : euros(s.price)}
              </span>
            </button>
          );
        })}
      </div>

      {brk.status === "open" && free > 0 && (
        <Reserve breakId={brk.id} spots={chosen} total={total} onDone={() => setPicked([])} />
      )}
    </>
  );
}

function Reserve({
  breakId,
  spots,
  total,
  onDone,
}: {
  breakId: string;
  spots: PublicSpot[];
  total: number;
  onDone: () => void;
}) {
  const id = useId();
  const qc = useQueryClient();
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState<string[]>([]);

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
      await reserveSpots(
        breakId,
        spots.map((s) => s.id),
        String(f.get("name") ?? ""),
        String(f.get("email") ?? ""),
      );
      setHeld(spots.map((s) => s.name));
      setState("sent");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    } finally {
      // Whatever happened, show the spots as they are now.
      await qc.invalidateQueries({ queryKey: ["breaks", "public"] });
    }
  };

  if (state === "sent") {
    return (
      <div className="break-panel" role="status">
        <p className="display-font break-done">Spots on hold.</p>
        <p className="note">
          {held.length > 0 && `${held.join(", ")} — `}held for you. We&apos;ll email you to confirm
          them. Until then they show as on hold to everyone else.
        </p>
      </div>
    );
  }
  return (
    <div className="break-panel">
      <div className="break-sum">
        <div>
          <span className="micro">Your spots</span>
          <b className="font-mono">{spots.length}</b>
        </div>
        <div>
          <span className="micro">Total</span>
          <b className="font-mono text-neon">{euros(total)}</b>
        </div>
        {!open && (
          <button
            type="button"
            className="buy"
            disabled={spots.length === 0}
            onClick={() => setOpen(true)}
          >
            Reserve my spots
          </button>
        )}
      </div>
      {open && (
        <form onSubmit={onSubmit} className="offer-form break-form">
          <label className="field">
            <span className="micro font-mono">Name</span>
            <input name="name" required maxLength={100} autoComplete="name" />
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
          </label>
          <Honeypot id={`${id}-hp`} />
          <p className="note">
            This isn&apos;t a payment. It puts the spots on hold and sends us your request — we
            email you to confirm.
          </p>
          {error && (
            <p role="alert" className="offer-error">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="buy"
            disabled={state === "sending" || spots.length === 0}
          >
            {state === "sending"
              ? "Holding…"
              : `Reserve ${spots.length} spot${spots.length === 1 ? "" : "s"}`}
          </button>
        </form>
      )}
    </div>
  );
}
