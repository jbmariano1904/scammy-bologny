import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VaultBackdrop } from "./VaultBackdrop";
import { VaultCardOverlay } from "./VaultCardOverlay";
import { VaultDetailsPanel } from "./VaultDetailsPanel";
import { VaultEmptyState } from "./VaultEmptyState";
import { VaultIntro } from "./VaultIntro";
import { VaultNav } from "./VaultNav";
import VaultScene, { type VaultSceneHandle, type VaultSceneState } from "./VaultScene";
import type { VaultCard } from "./vaultCards";
import { VAULT_EMBLEM_DEFAULT } from "./vaultEmblems";
import { DESKTOP_PACE, PHONE_PACE, PHONE_QUERY, introVhFor } from "./vaultMotion";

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
  // O vídeo de entrada é um momento, não um pedágio: toca uma vez por sessão. Quem volta ao
  // vault na mesma sessão entra direto.
  //
  // O estado começa em "a verificar" e não em "mostrar": o sessionStorage não existe no
  // servidor, e ler-lo no inicializador do useState dava markup diferente entre o SSR e a
  // hidratação. Um frame sem o overlay não se vê, porque a cena por trás já está desenhada.
  const [introState, setIntroState] = useState<"checking" | "show" | "done">("checking");
  useEffect(() => {
    setIntroState(introAlreadyPlayedThisSession() ? "done" : "show");
  }, []);
  const introDone = introState === "done";
  // Começa no ritmo do PC (é o que o servidor desenha) e passa ao do telemóvel no cliente.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY);
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const pace = phone ? PHONE_PACE : DESKTOP_PACE;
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
      {introState === "show" && (
        <VaultIntro
          dataReady={cards.length > 0}
          onDone={() => {
            markIntroPlayedThisSession();
            setIntroState("done");
          }}
        />
      )}

      <div
        ref={wrapperRef}
        className="relative"
        style={{ height: `${(introVh + pieceCount * pace.segVh) * 100}vh` }}
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          <VaultBackdrop playerName={playerName} emblemUrl={activeEmblemUrl} />
          <VaultScene
            ref={sceneRef}
            cards={cards}
            wrapperRef={wrapperRef}
            introVh={introVh}
            pace={pace}
            onStateChange={handleStateChange}
          />
          <VaultCardOverlay card={overlayCard} revealStep={sceneState.revealStep} />
          <VaultNav
            wrapperRef={wrapperRef}
            activeIndex={sceneState.activeIndex}
            showArrows={sceneState.showArrows && pieceCount > 1}
            pieceCount={pieceCount}
            introVh={introVh}
            pace={pace}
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

const INTRO_SESSION_KEY = "scammy:vault-intro-played";

/**
 * sessionStorage pode rebentar (janela privada, cookies bloqueados) e pode vir vazio. Se não der
 * para ler, o pior que acontece é o vídeo tocar outra vez — nunca ficamos sem vault por causa
 * disto. Do lado do servidor não existe, e aí a resposta é sempre "ainda não tocou".
 */
function introAlreadyPlayedThisSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroPlayedThisSession(): void {
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
  } catch {
    /* sem sessionStorage, o vídeo volta a tocar na próxima visita. Aceitável. */
  }
}
