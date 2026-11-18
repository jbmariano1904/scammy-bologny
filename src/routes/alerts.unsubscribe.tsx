import { createFileRoute, Link } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { unsubscribeAlerts } from "@/lib/alerts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const searchSchema = z.object({ code: fallback(z.string(), "").default("") });

// One call per code, however many times the effect runs (React runs it twice in development):
// the second call would find nothing left and report the wrong thing.
const calls = new Map<string, Promise<number>>();
const unsubscribeOnce = (code: string) => {
  if (!calls.has(code)) calls.set(code, unsubscribeAlerts(code));
  return calls.get(code)!;
};

export const Route = createFileRoute("/alerts/unsubscribe")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [{ title: "Unsubscribe | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: UnsubscribePage,
});

/** Removes the alerts behind a code. Never asks for, or shows, the email. */
function UnsubscribePage() {
  const { code } = Route.useSearch();
  const [result, setResult] = useState<"working" | "done" | "none" | "error">("working");

  useEffect(() => {
    if (!UUID_RE.test(code)) {
      setResult("none");
      return;
    }
    let live = true;
    unsubscribeOnce(code)
      .then((n) => live && setResult(n > 0 ? "done" : "none"))
      .catch(() => live && setResult("error"));
    return () => {
      live = false;
    };
  }, [code]);

  const copy = {
    working: { title: "One sec…", text: "Taking you off the list." },
    done: { title: "You're off the list", text: "No more alerts from us. No hard feelings." },
    none: {
      title: "Nothing to remove",
      text: "This link has already been used, or it isn't one of ours. Either way, you're not getting alerts from it.",
    },
    error: {
      title: "That didn't work",
      text: "Something went wrong on our side. Try the link again in a minute.",
    },
  }[result];

  return (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead eyebrow="Alerts" title={copy.title} description={copy.text} />
        <Link to="/" className="btn-outline-neon inline-flex rounded-md px-6 py-3.5 font-semibold">
          Back to the shop
        </Link>
      </ProtoWrap>
    </PageShell>
  );
}
