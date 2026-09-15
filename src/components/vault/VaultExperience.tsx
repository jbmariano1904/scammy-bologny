import { useCallback, useMemo, useRef, useState } from "react";
import { VaultBackdrop } from "./VaultBackdrop";
import { VaultCardOverlay } from "./VaultCardOverlay";
import { VaultDetailsPanel } from "./VaultDetailsPanel";
import { VaultEmptyState } from "./VaultEmptyState";
import { VaultIntro } from "./VaultIntro";
import { VaultNav } from "./VaultNav";
import VaultScene, { type VaultSceneHandle, type VaultSceneState } from "./VaultScene";
import type { VaultCard } from "./vaultCards";
import { VAULT_EMBLEM_DEFAULT } from "./vaultEmblems";
import { SEG_VH, introVhFor } from "./vaultMotion";

const INITIAL_STATE: VaultSceneState = {
  phase: "showcase",
  activeIndex: -1,
  revealStep: 0,
  isOpen: false,
  showArrows: false,
  activeCard: null,
};

export function VaultExperience({ cards }: { cards: VaultCard[] }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<VaultSceneHandle>(null);
  const [introDone, setIntroDone] = useState(false);
  const [sceneState, setSceneState] = useState<VaultSceneState>(INITIAL_STATE);

  const handleStateChange = useCallback((next: VaultSceneState) => setSceneState(next), []);
  const closeDetails = useCallback(() => sceneRef.current?.closeDetails(), []);

  const pieceCount = cards.length;
  const introVh = useMemo(() => introVhFor(pieceCount), [pieceCount]);

  const playerName = sceneState.activeCard?.player ?? cards[0]?.player ?? null;
  const activeEmblemUrl =
    sceneState.activeCard?.emblemUrl ?? cards[0]?.emblemUrl ?? VAULT_EMBLEM_DEFAULT;
  const overlayCard = sceneState.phase === "chapter" ? sceneState.activeCard : null;

  if (pieceCount === 0) {
    return <VaultEmptyState />;
  }

  return (
    <div className="relative">
      {!introDone && <VaultIntro dataReady={cards.length > 0} onDone={() => setIntroDone(true)} />}

      <div
        ref={wrapperRef}
        className="relative"
        style={{ height: `${(introVh + pieceCount * SEG_VH) * 100}vh` }}
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          <VaultBackdrop playerName={playerName} emblemUrl={activeEmblemUrl} />
          <VaultScene
            ref={sceneRef}
            cards={cards}
            wrapperRef={wrapperRef}
            introVh={introVh}
            onStateChange={handleStateChange}
          />
          <VaultCardOverlay card={overlayCard} revealStep={sceneState.revealStep} />
          <VaultNav
            wrapperRef={wrapperRef}
            activeIndex={sceneState.activeIndex}
            showArrows={sceneState.showArrows && pieceCount > 1}
            pieceCount={pieceCount}
            introVh={introVh}
          />
          {/* Inside the sticky stage, not fixed to the viewport: the stage clips it, so it can
              never end up drawn over the footer or whatever follows the vault. */}
          <VaultDetailsPanel
            card={sceneState.activeCard}
            open={sceneState.isOpen}
            onClose={closeDetails}
          />
        </div>
      </div>
    </div>
  );
}
