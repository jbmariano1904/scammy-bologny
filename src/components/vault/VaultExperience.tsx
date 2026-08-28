import { useCallback, useRef, useState } from "react";
import { VaultBackdrop } from "./VaultBackdrop";
import { VaultCardOverlay } from "./VaultCardOverlay";
import { VaultDetailsPanel } from "./VaultDetailsPanel";
import { VaultIntro } from "./VaultIntro";
import { VaultNav } from "./VaultNav";
import VaultScene, { type VaultSceneHandle, type VaultSceneState } from "./VaultScene";
import type { VaultCard } from "./vaultCards";
import { INTRO_VH, PIECE_COUNT, SEG_VH } from "./vaultMotion";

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

  const playerName = sceneState.activeCard?.player ?? cards[0]?.player ?? null;
  const overlayCard = sceneState.phase === "chapter" ? sceneState.activeCard : null;

  return (
    <div className="relative">
      {!introDone && <VaultIntro dataReady={cards.length > 0} onDone={() => setIntroDone(true)} />}

      <div
        ref={wrapperRef}
        className="relative"
        style={{ height: `${(INTRO_VH + PIECE_COUNT * SEG_VH) * 100}vh` }}
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          <VaultBackdrop playerName={playerName} />
          <VaultScene
            ref={sceneRef}
            cards={cards}
            wrapperRef={wrapperRef}
            onStateChange={handleStateChange}
          />
          <VaultCardOverlay card={overlayCard} revealStep={sceneState.revealStep} />
          <VaultNav
            wrapperRef={wrapperRef}
            activeIndex={sceneState.activeIndex}
            showArrows={sceneState.showArrows}
          />
        </div>
      </div>

      <VaultDetailsPanel
        card={sceneState.activeCard}
        open={sceneState.isOpen}
        onClose={closeDetails}
      />
    </div>
  );
}
