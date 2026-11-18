import { cardRows, type CardFace } from "@/lib/collectorCard";

/** The collector card as it shows on the site. */
export function CollectorCard({ face, id }: { face: CardFace; id?: string }) {
  return (
    <figure className="idcard" id={id} aria-label={`Collector card of @${face.handle}`}>
      <div className="top">
        <img src="/brand/scammy-text-nav.webp" alt="Scammy Collectors" width={96} height={28} />
        <span className="badge">Collector</span>
      </div>
      <div className="mark" aria-hidden="true">
        <img src="/brand/scammy-mark-outline.png" alt="" />
      </div>
      <p className="name display-font">@{face.handle || "yourname"}</p>
      <dl>
        {cardRows(face).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="display-font">{k}</dt>
            <dd className="font-mono">{v}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}
