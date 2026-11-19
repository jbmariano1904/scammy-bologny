import { forwardRef, type ReactNode } from "react";
import type { Card } from "@/lib/cards";
import { lidTransform, packFaces, packTransform } from "@/lib/boxArt";

/**
 * An image laid over a box part (lid, body, pack). Absolutely positioned, so it never moves the
 * layout; the part's gradient stays underneath until it arrives. Loaded eagerly — it's what the
 * page is about.
 */
export function BoxImage({ src }: { src: string }) {
  return (
    <img className="bimg" src={src} alt="" loading="eager" decoding="async" draggable={false} />
  );
}

type Parts = Pick<Card, "box_lid_image" | "box_front_image" | "box_pack_image">;

/** The packs, with whatever comes out of this box (see packFaces). */
export const BoxPacks = forwardRef<
  HTMLDivElement,
  { box: Parts; chase: Pick<Card, "image_url">[]; fanT?: number }
>(function BoxPacks({ box, chase, fanT }, ref) {
  const faces = packFaces(box, chase);
  return (
    <div ref={ref} className="packs">
      {faces.images.map((src, i) => (
        <div
          key={i}
          className={`pk${src ? ` has-img is-${faces.kind}` : ""}`}
          style={
            fanT === undefined ? undefined : { opacity: fanT, transform: packTransform(i, fanT) }
          }
        >
          {src && <BoxImage src={src} />}
        </div>
      ))}
    </div>
  );
});

/** The body: the front image, or the dark box with its mark. */
export function BoxBody({ box, mark }: { box: Parts; mark: ReactNode }) {
  return (
    <div className={`body${box.box_front_image ? " has-img" : ""}`}>
      {box.box_front_image ? (
        <BoxImage src={box.box_front_image} />
      ) : (
        <span className="mk">{mark}</span>
      )}
    </div>
  );
}

export const BoxLid = forwardRef<HTMLDivElement, { box: Parts; openT?: number }>(function BoxLid(
  { box, openT },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`lid${box.box_lid_image ? " has-img" : ""}`}
      style={
        openT === undefined
          ? undefined
          : { transform: lidTransform(openT), opacity: 1 - openT * 0.35 }
      }
    >
      {box.box_lid_image && <BoxImage src={box.box_lid_image} />}
    </div>
  );
});

/**
 * Admin preview: the box with its images, still and half open, exactly as the page draws it.
 */
export function BoxPreview({
  box,
  chase,
  mark,
}: {
  box: Parts;
  chase: Pick<Card, "image_url">[];
  mark: ReactNode;
}) {
  return (
    <div className="box-fiche box-preview" aria-label="Preview of the box animation, half open">
      <div className="bviz">
        <div className="boxobj" style={{ transform: "rotateX(6deg) rotateY(-14deg)" }}>
          <span className="seal">Sealed</span>
          <BoxPacks box={box} chase={chase} fanT={0.55} />
          <BoxBody box={box} mark={mark} />
          <BoxLid box={box} openT={0.5} />
        </div>
      </div>
    </div>
  );
}
