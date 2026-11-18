import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { communityPhotoUrl } from "@/lib/appraisals";
import { pullWinnerQueryOptions } from "@/lib/pull";

/** Last week's winning pull, on the homepage for the week after. Nothing when there's no winner. */
export function PullOfTheWeek() {
  const { data: w } = useQuery(pullWinnerQueryOptions());
  if (!w) return null;
  return (
    <section className="relative px-4 py-24 md:px-6">
      <div className="mx-auto max-w-7xl">
        <SectionHeader
          eyebrow="Voted by the collectors"
          title="Pull of the week"
          description="Last week's best rip, picked by your votes."
        />
        <div className="pull-winner surface-card">
          <div className="pull-winner-photo">
            <img src={communityPhotoUrl(w.public_photo)} alt={w.card} loading="lazy" />
            <span className="badge-neon">Pull of the week</span>
          </div>
          <div className="pull-winner-body">
            <h3 className="display-font">{w.card}</h3>
            <p className="font-mono">Pulled by {w.display_name}</p>
            <p className="font-mono text-neon">
              {w.votes} vote{w.votes === 1 ? "" : "s"}
            </p>
            <Link to="/pull-of-the-week" className="pull-winner-link">
              Enter this week&apos;s vote <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
