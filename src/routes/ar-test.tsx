import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { cardsQueryOptions } from "@/lib/cards";
import { useAuth } from "@/hooks/useAuth";
import { generateCardModel } from "@/lib/cardModel";
import { loadViewer, makeViewer } from "@/lib/arViewer";

/**
 * Hidden test page for "View on your desk" (Pedido 24): straight intent:// links into Scene
 * Viewer, to tell a bad model from a bad hand-off. Not linked anywhere, noindex, not in the
 * sitemap. Each link falls back to /ar-test#falhou-<letter>, and the page says which one failed.
 */
export const Route = createFileRoute("/ar-test")({
  head: () => ({
    meta: [
      { title: "AR test | Scammy Collectors" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ArTestPage,
});

const TOMAS_ID = "41014f92-424b-4217-92d0-b5fddbd04eaf";
/** The model as it was before the fix (query-string version, non-power-of-two textures). */
const OLD_TOMAS =
  "https://nnikhnnntqalsutrklbb.supabase.co/storage/v1/object/public/card-models/41014f92-424b-4217-92d0-b5fddbd04eaf.glb?v=1795107962616";
const ASTRONAUT = "https://modelviewer.dev/shared-assets/models/Astronaut.glb";
const GOOGLE_APP = "com.google.android.googlequicksearchbox";
const ARCORE = "com.google.ar.core";

function intent(file: string, pkg: string, mode: string, letter: string, origin: string) {
  const fallback = `${origin}/ar-test#falhou-${letter}`;
  return (
    `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(file)}&mode=${mode}` +
    `#Intent;scheme=https;package=${pkg};action=android.intent.action.VIEW;` +
    `S.browser_fallback_url=${encodeURIComponent(fallback)};end;`
  );
}

function ArTestPage() {
  const { isAdmin } = useAuth();
  const { data: cards = [] } = useQuery(cardsQueryOptions());
  const tomas = cards.find((c) => c.id === TOMAS_ID);
  const fixed = tomas?.model_url && !tomas.model_url.includes("?v=") ? tomas.model_url : null;
  const [origin, setOrigin] = useState("");
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    const read = () => setFailed(window.location.hash.match(/^#falhou-([A-D])$/)?.[1] ?? null);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const tests = [
    {
      l: "A",
      what: "Tomás Araújo, old model — Google app, ar_preferred",
      file: OLD_TOMAS,
      pkg: GOOGLE_APP,
      mode: "ar_preferred",
    },
    {
      l: "B",
      what: "Tomás Araújo, old model — ARCore, ar_only",
      file: OLD_TOMAS,
      pkg: ARCORE,
      mode: "ar_only",
    },
    {
      l: "C",
      what: "Google's astronaut — Google app, ar_preferred",
      file: ASTRONAUT,
      pkg: GOOGLE_APP,
      mode: "ar_preferred",
    },
    {
      l: "D",
      what: "Tomás Araújo, fixed model — Google app, ar_preferred",
      file: fixed,
      pkg: GOOGLE_APP,
      mode: "ar_preferred",
    },
  ];

  return (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead
          eyebrow="Hidden"
          title="AR test"
          description="Open on an Android phone. Tap each one; if it fails, you land back here."
        />
        {failed && (
          <p className="badge-neon mb-6 inline-block rounded-md px-3 py-2 text-sm">
            {failed} failed — Scene Viewer sent you back.
          </p>
        )}
        <ol className="space-y-3">
          {tests.map((t) => (
            <li
              key={t.l}
              className="surface-glass flex flex-wrap items-center justify-between gap-3 rounded-lg p-4"
            >
              <div className="min-w-0">
                <p className="display-font text-sm font-extrabold">
                  {t.l}
                  {failed === t.l && <span className="text-neon"> · failed</span>}
                </p>
                <p className="text-sm text-muted-foreground">{t.what}</p>
                {t.file && (
                  <p className="break-all font-mono text-[10px] text-muted-foreground">{t.file}</p>
                )}
              </div>
              {t.file && origin ? (
                <a
                  href={intent(t.file, t.pkg, t.mode, t.l, origin)}
                  className="btn-outline-neon rounded-md px-5 py-2.5 font-semibold"
                >
                  Open {t.l}
                </a>
              ) : (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {t.file ? "…" : "No fixed model yet"}
                </span>
              )}
            </li>
          ))}
        </ol>
        <WebXrOnly url={fixed} />
        {isAdmin && tomas && (
          <button
            type="button"
            disabled={busy}
            className="btn-chrome mt-6 inline-flex items-center gap-2 rounded-md px-6 py-3.5 font-semibold"
            onClick={async () => {
              setBusy(true);
              try {
                // keepOld: A and B still point at the old file, to compare.
                const url = await generateCardModel(tomas, { keepOld: true });
                toast.success("New model saved");
                console.info("ar-test new model", url);
                window.location.reload();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Couldn't make the model");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Regenerate Tomás Araújo&apos;s model (admin)
          </button>
        )}
      </ProtoWrap>
    </PageShell>
  );
}

/** E: the fixed model in a <model-viewer> with WebXR only — tap its own AR button. */
function WebXrOnly({ url }: { url: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    void loadViewer().then(() => {
      if (!alive || !box.current) return;
      const mv = makeViewer(
        { model_url: url, title: "Tomás Araújo (fixed, WebXR only)" },
        true,
        "webxr",
      );
      mv.style.cssText = "width:100%;height:100%;background:transparent";
      box.current.replaceChildren(mv);
    });
    return () => {
      alive = false;
    };
  }, [url]);
  return (
    <section className="surface-glass mt-3 rounded-lg p-4">
      <p className="display-font text-sm font-extrabold">E</p>
      <p className="text-sm text-muted-foreground">
        Tomás Araújo, fixed model — model-viewer with ar-modes=&quot;webxr&quot; only. Tap the AR
        button in the corner of the viewer.
      </p>
      {url ? (
        <div ref={box} className="mt-3 h-[320px] w-full" />
      ) : (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">No fixed model yet</p>
      )}
    </section>
  );
}
