import type { ComponentProps, Ref } from "react";
import { cardThumb, resolveImage } from "@/lib/cards";

function fallBack(img: HTMLImageElement, full: string) {
  if (img.dataset.fallback) return;
  img.dataset.fallback = "1";
  img.src = full;
}

/**
 * A card image for listings: loads the small thumbnail and swaps to the original if it's
 * missing. The ref check covers an error that fired before hydration, which onError misses.
 */
export function ThumbImg({
  src,
  ref,
  ...rest
}: Omit<ComponentProps<"img">, "src" | "ref"> & { src: string; ref?: Ref<HTMLImageElement> }) {
  const full = resolveImage(src);
  const thumb = cardThumb(src);
  return (
    <img
      {...rest}
      src={thumb}
      onError={(e) => fallBack(e.currentTarget, full)}
      ref={(el) => {
        if (el && thumb !== full && el.complete && el.naturalWidth === 0) fallBack(el, full);
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
    />
  );
}
