import { useCallback, useEffect, useMemo } from "react";
import { chapterCenterScrollPx, type VaultPace } from "./vaultMotion";

/** Acima disto, os traços mostram só as peças vizinhas mais a contagem. */
const MANY_PIECES_THRESHOLD = 10;
/** No telemóvel os traços são uma linha de alvos de 44 px: mais do que isto não cabe em 360 px. */
const PHONE_MANY_PIECES_THRESHOLD = 7;
const NEIGHBOR_WINDOW = 2;

function ThinChevron({ direction }: { direction: "left" | "right" }) {
  const d = direction === "left" ? "M14 5 L7 12 L14 19" : "M10 5 L17 12 L10 19";
  return (
    <svg width="18" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VaultNav({
  wrapperRef,
  activeIndex,
  showArrows,
  pieceCount,
  introVh,
  pace,
  stageH,
}: {
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  activeIndex: number;
  showArrows: boolean;
  pieceCount: number;
  introVh: number;
  pace: VaultPace;
  stageH: number | null;
}) {
  const scrollToChapter = useCallback(
    (index: number) => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const clamped = Math.min(pieceCount - 1, Math.max(0, index));
      const targetPx = chapterCenterScrollPx(
        clamped,
        stageH ?? window.innerHeight,
        introVh,
        pace.segVh,
      );
      const top = wrapper.offsetTop + targetPx;
      window.scrollTo({ top, behavior: "smooth" });
    },
    [wrapperRef, pieceCount, introVh, pace, stageH],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (activeIndex < 0) return;
      if (event.key === "ArrowRight") scrollToChapter(activeIndex + 1);
      else if (event.key === "ArrowLeft") scrollToChapter(activeIndex - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, scrollToChapter]);

  const manyThreshold = stageH === null ? MANY_PIECES_THRESHOLD : PHONE_MANY_PIECES_THRESHOLD;
  const dashIndexes = useMemo(() => {
    if (pieceCount <= manyThreshold) {
      return Array.from({ length: pieceCount }, (_, i) => i);
    }
    const center = Math.max(0, activeIndex);
    const start = Math.max(0, center - NEIGHBOR_WINDOW);
    const end = Math.min(pieceCount - 1, center + NEIGHBOR_WINDOW);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [pieceCount, activeIndex, manyThreshold]);

  const isDense = pieceCount > manyThreshold;
  const visibility = showArrows ? "opacity-100" : "pointer-events-none opacity-0";

  return (
    <>
      <button
        type="button"
        aria-label="Peça anterior"
        onClick={() => scrollToChapter(activeIndex - 1)}
        className={`group fixed left-3 top-1/2 z-30 -translate-y-1/2 text-muted-foreground transition-all duration-500 hover:text-neon md:left-8 phone:left-0 phone:flex phone:h-11 phone:w-11 phone:flex-col phone:items-center phone:justify-center ${visibility}`}
      >
        <ThinChevron direction="left" />
        <span className="mx-auto mt-1 block h-px w-0 bg-[var(--neon-bright)] transition-all duration-300 group-hover:w-6" />
      </button>

      <button
        type="button"
        aria-label="Peça seguinte"
        onClick={() => scrollToChapter(activeIndex + 1)}
        className={`group fixed right-3 top-1/2 z-30 -translate-y-1/2 text-muted-foreground transition-all duration-500 hover:text-neon md:right-24 phone:right-0 phone:flex phone:h-11 phone:w-11 phone:flex-col phone:items-center phone:justify-center ${visibility}`}
      >
        <ThinChevron direction="right" />
        <span className="mx-auto mt-1 block h-px w-0 bg-[var(--neon-bright)] transition-all duration-300 group-hover:w-6" />
      </button>

      <div
        className={`fixed right-4 top-1/2 z-30 flex -translate-y-1/2 flex-col items-end gap-3 transition-opacity duration-500 md:right-8 phone:bottom-[calc(env(safe-area-inset-bottom)+4px)] phone:left-1/2 phone:right-auto phone:top-auto phone:-translate-x-1/2 phone:translate-y-0 phone:flex-row phone:items-center phone:gap-0 ${visibility}`}
      >
        {dashIndexes.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={`Ir para a peça ${i + 1}`}
            aria-current={i === activeIndex ? "true" : undefined}
            onClick={() => scrollToChapter(i)}
            // O botão é o alvo de toque; o traço fino é o span. No PC têm o mesmo tamanho.
            className="group flex h-6 w-px items-center justify-center phone:h-11 phone:w-11"
          >
            <span
              className={`block h-full w-full transition-all duration-300 phone:h-px phone:w-6 ${
                i === activeIndex
                  ? "bg-[var(--neon-bright)] shadow-[0_0_8px_var(--neon-bright)]"
                  : "bg-border group-hover:bg-muted-foreground"
              }`}
            />
          </button>
        ))}
        {isDense && (
          <span className="font-vault-label mt-1 text-[10px] tracking-[0.2em] text-muted-foreground phone:ml-1 phone:mt-0">
            {Math.max(1, activeIndex + 1)}/{pieceCount}
          </span>
        )}
      </div>
    </>
  );
}
