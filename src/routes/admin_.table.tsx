import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera, Loader2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSettings } from "@/lib/siteSettings";
import {
  approveWelcome,
  CODE_RE,
  lookupCode,
  normalizeCode,
  shortDate,
  type CodeOwner,
} from "@/lib/welcome";

export const Route = createFileRoute("/admin_/table")({
  head: () => ({
    meta: [{ title: "Table mode | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: TablePage,
});

function TablePage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return (
      <PageShell>
        <div className="py-32 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-neon" />
        </div>
      </PageShell>
    );
  }
  if (!isAdmin) {
    return (
      <PageShell>
        <p className="px-6 py-32 text-center text-muted-foreground">Admins only.</p>
      </PageShell>
    );
  }
  return <TableMode />;
}

type Result =
  | { kind: "checking"; code: string }
  | { kind: "found"; code: string; owner: CodeOwner }
  | { kind: "missing"; code: string }
  | { kind: "approved"; code: string; owner: CodeOwner }
  | { kind: "error"; code: string; message: string };

/** BarcodeDetector isn't in lib.dom yet. */
type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (o: { formats: string[] }) => Detector;
  }
}

function TableMode() {
  const qc = useQueryClient();
  const { shop } = useSiteSettings();
  const [result, setResult] = useState<Result | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const exclusions = shop.welcome_discount_exclusions.trim();

  const check = useCallback(async (raw: string) => {
    const code = normalizeCode(raw);
    if (!CODE_RE.test(code)) {
      setResult({ kind: "missing", code: code || raw });
      return;
    }
    setResult({ kind: "checking", code });
    try {
      const owner = await lookupCode(code);
      setResult(owner ? { kind: "found", code, owner } : { kind: "missing", code });
    } catch (e) {
      setResult({ kind: "error", code, message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const next = () => {
    setResult(null);
    setTyped("");
  };

  const approve = async (code: string, owner: CodeOwner) => {
    setBusy(true);
    try {
      await approveWelcome(code);
      setResult({ kind: "approved", code, owner });
      void qc.invalidateQueries({ queryKey: ["table-today"] });
      setTimeout(
        () => setResult((r) => (r?.kind === "approved" && r.code === code ? null : r)),
        2500,
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // Someone else approved it in the meantime: show the fresh state.
      if (/already used/i.test(message)) await check(code);
      else setResult({ kind: "error", code, message });
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim()) void check(typed);
  };

  return (
    <PageShell>
      <section className="relative px-4 py-8 md:px-6 md:py-12">
        <div className="mx-auto max-w-xl">
          <Link
            to="/admin"
            className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors duration-300 hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Admin
          </Link>
          <p className="display-font text-xs uppercase tracking-[0.4em] text-neon">Card show</p>
          <h1 className="display-font mt-2 text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.03em] text-foreground">
            Table mode
          </h1>

          {!shop.welcome_discount_enabled ? (
            <p className="surface-glass mt-6 rounded-lg px-4 py-3 text-sm text-muted-foreground">
              The welcome discount is switched off in Site content.
            </p>
          ) : (
            <>
              <Scanner paused={result !== null} onCode={(c) => void check(c)} />

              <form onSubmit={onSubmit} className="mt-4 flex gap-2">
                <input
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="SC10-XXXXXX"
                  aria-label="Code"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono min-w-0 flex-1 rounded-md border border-border bg-card px-4 py-3.5 text-lg uppercase tracking-[0.08em] text-foreground outline-none transition-colors duration-300 focus:border-[oklch(0.58_0.24_25/0.7)]"
                />
                <button type="submit" className="btn-chrome rounded-md px-6 py-3.5 font-semibold">
                  Check
                </button>
              </form>

              {result && (
                <ResultPanel
                  result={result}
                  exclusions={exclusions}
                  busy={busy}
                  onApprove={approve}
                  onNext={next}
                />
              )}
            </>
          )}

          <Today />
        </div>
      </section>
    </PageShell>
  );
}

const who = (o: CodeOwner) => (o.display_name ? `${o.display_name} @${o.handle}` : `@${o.handle}`);

function ResultPanel({
  result,
  exclusions,
  busy,
  onApprove,
  onNext,
}: {
  result: Result;
  exclusions: string;
  busy: boolean;
  onApprove: (code: string, owner: CodeOwner) => void;
  onNext: () => void;
}) {
  const box = "surface-glass mt-6 rounded-xl p-5";
  const big = "display-font text-3xl font-extrabold leading-[1.05] tracking-[-0.03em]";
  const nextBtn = (
    <button
      type="button"
      onClick={onNext}
      className="btn-outline-neon mt-5 w-full rounded-md px-6 py-3.5 font-semibold"
    >
      Next customer
    </button>
  );

  if (result.kind === "checking") {
    return (
      <div className={box}>
        <Loader2 className="h-6 w-6 animate-spin text-neon" />
      </div>
    );
  }
  if (result.kind === "missing") {
    return (
      <div className={box} role="status">
        <p className={`${big} text-foreground`}>Code not found</p>
        <p className="font-mono mt-2 text-sm text-muted-foreground">{result.code}</p>
        {nextBtn}
      </div>
    );
  }
  if (result.kind === "error") {
    return (
      <div className={box} role="alert">
        <p className={`${big} text-foreground`}>Couldn&apos;t check it</p>
        <p className="mt-2 text-sm text-muted-foreground">{result.message}</p>
        {nextBtn}
      </div>
    );
  }
  if (result.kind === "approved") {
    return (
      <div className={`${box} border-[oklch(0.58_0.24_25/0.7)]`} role="status">
        <p className={`${big} text-neon`}>Approved ✓</p>
        <p className="mt-2 text-lg text-foreground">{who(result.owner)}</p>
        {nextBtn}
      </div>
    );
  }
  const { owner, code } = result;
  if (owner.is_self) {
    return (
      <div className={box} role="status">
        <p className={`${big} text-foreground`}>That&apos;s your own code</p>
        <p className="mt-2 text-sm text-muted-foreground">Admins can&apos;t approve their own.</p>
        {nextBtn}
      </div>
    );
  }
  if (owner.used_at) {
    return (
      <div className={box} role="status">
        <p className={`${big} text-foreground`}>Already used on {shortDate(owner.used_at)}</p>
        <p className="mt-2 text-lg text-muted-foreground">{who(owner)}</p>
        {nextBtn}
      </div>
    );
  }
  return (
    <div className={`${box} border-[oklch(0.58_0.24_25/0.7)]`} role="status">
      <p className={`${big} text-foreground`}>
        <span className="text-neon">✓ 10% OFF</span>
      </p>
      <p className="mt-2 break-words text-xl font-semibold text-foreground">{who(owner)}</p>
      <p className="font-mono mt-1 text-sm text-muted-foreground">{code}</p>
      {exclusions && (
        <p className="mt-5 rounded-md border border-[oklch(0.58_0.24_25/0.7)] bg-[oklch(0.58_0.24_25/0.15)] px-4 py-3 text-base font-semibold text-neon-bright">
          Not included: {exclusions}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => onApprove(code, owner)}
        className="btn-neon mt-4 w-full rounded-md px-6 py-5 text-lg font-semibold"
      >
        {busy ? "Approving…" : "Approve"}
      </button>
      <button
        type="button"
        onClick={onNext}
        className="mt-3 w-full py-2 text-sm text-muted-foreground"
      >
        Cancel
      </button>
    </div>
  );
}

/**
 * The phone's camera, read on the device with the browser's BarcodeDetector. The picture never
 * leaves the phone: only the code it reads goes to the database. No detector or no camera: the
 * text field alone.
 */
function Scanner({ paused, onCode }: { paused: boolean; onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "on" | "off">("starting");
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (paused) return;
    if (
      typeof window === "undefined" ||
      !window.BarcodeDetector ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setState("off");
      return;
    }
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        setState("on");
        const tick = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(v);
            const raw = found.find((f) => f.rawValue)?.rawValue;
            if (raw) return onCodeRef.current(raw);
          } catch {
            // a frame that isn't ready yet
          }
          timer = setTimeout(tick, 250);
        };
        void tick();
      } catch {
        setState("off");
      }
    })();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [paused]);

  if (state === "off") return null;
  return (
    <div
      className={`relative mt-6 aspect-square overflow-hidden rounded-xl border border-border bg-card ${paused ? "hidden" : ""}`}
    >
      <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-[oklch(0.58_0.24_25/0.8)] shadow-[0_0_24px_oklch(0.58_0.24_25/0.5)]" />
      <p className="display-font absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.4em] text-foreground">
        {state === "starting" ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Camera className="h-3 w-3" />
        )}
        Point at the customer&apos;s QR
      </p>
    </div>
  );
}

type TodayRow = { at: string; handle: string; what: string };

/** Approved today (local day), newest first. */
function Today() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["table-today"],
    queryFn: async (): Promise<TodayRow[]> => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { data: used, error } = await supabase
        .from("welcome_discounts")
        .select("user_id, used_at")
        .gte("used_at", start.toISOString())
        .order("used_at", { ascending: false });
      if (error) throw new Error(error.message);
      const ids = (used ?? []).map((u) => u.user_id);
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("user_id, handle").in("user_id", ids)
        : { data: [] as { user_id: string; handle: string }[] };
      const handles = new Map((profiles ?? []).map((p) => [p.user_id, p.handle]));
      return (used ?? []).map((u) => ({
        at: u.used_at!,
        handle: handles.get(u.user_id) ?? "deleted",
        what: "10% off",
      }));
    },
  });

  return (
    <div className="mt-12">
      <p className="display-font text-xs uppercase tracking-[0.4em] text-neon">Today</p>
      {isLoading ? (
        <Loader2 className="mt-4 h-5 w-5 animate-spin text-neon" />
      ) : data.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing approved yet today.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {data.map((r, i) => (
            <li key={`${r.at}-${i}`} className="flex items-baseline gap-3 py-3 text-sm">
              <span className="font-mono text-muted-foreground">
                {new Date(r.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="min-w-0 flex-1 truncate text-foreground">@{r.handle}</span>
              <span className="text-muted-foreground">{r.what}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
