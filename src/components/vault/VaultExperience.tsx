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

export function VaultExperience({
  cards,
  intro = true,
  personal = false,
}: {
  cards: VaultCard[];
  /** The entrance video. Off for a collector's own vault (Pedido 16). */
  intro?: boolean;
  /**
   * A collector's vault, not the shop's: the Scammy monogram never sits behind their cards.
   * A club or collection emblem still shows.
   */
  personal?: boolean;
}) {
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
    setIntroState(!intro || introAlreadyPlayedThisSession() ? "done" : "show");
  }, [intro]);
  const introDone = introState === "done";
  // Começa no ritmo do PC (é o que o servidor desenha) e passa ao do telemóvel no cliente.
  //
  // No telemóvel, a altura do palco (100lvh, que não muda com a barra de endereço) é medida
  // uma vez e só volta a ser medida quando a largura muda (rodar o telemóvel). A barra a
  // aparecer e a desaparecer muda o innerHeight a meio do scroll; se a cena o usasse, a peça
  // saltava e podia até mudar de capítulo sem o utilizador mexer. `null` = PC, como sempre.
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageH, setStageH] = useState<number | null>(null);
  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY);
    let lastWidth = -1;
    const update = () => {
      if (!query.matches) {
        lastWidth = -1;
        setStageH(null);
        return;
      }
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      setStageH(stageRef.current?.getBoundingClientRect().height || window.innerHeight);
    };
    update();
    query.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  const pace = stageH === null ? DESKTOP_PACE : PHONE_PACE;
  const [sceneState, setSceneState] = useState<VaultSceneState>(INITIAL_STATE);

  const handleStateChange = useCallback((next: VaultSceneState) => setSceneState(next), []);
  const closeDetails = useCallback(() => sceneRef.current?.closeDetails(), []);

  const pieceCount = cards.length;
  const introVh = useMemo(() => introVhFor(pieceCount), [pieceCount]);
  const wrapperVh = introVh + pieceCount * pace.segVh;

  const playerName = sceneState.activeCard?.player ?? cards[0]?.player ?? null;
  const emblem = sceneState.activeCard?.emblemUrl ?? cards[0]?.emblemUrl ?? VAULT_EMBLEM_DEFAULT;
  const activeEmblemUrl = personal && emblem === VAULT_EMBLEM_DEFAULT ? null : emblem;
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
        style={{ height: stageH === null ? `${wrapperVh * 100}vh` : `${wrapperVh * stageH}px` }}
      >
        <div ref={stageRef} className="sticky top-0 h-screen w-full overflow-hidden phone:h-lvh">
          <VaultBackdrop playerName={playerName} emblemUrl={activeEmblemUrl} />
          <VaultScene
            ref={sceneRef}
            cards={cards}
            wrapperRef={wrapperRef}
            introVh={introVh}
            pace={pace}
            stageH={stageH}
            onStateChange={handleStateChange}
          />
          {/* No telemóvel, com a ficha aberta, a cascata repetia o que a folha já diz e tapava a
              peça (que sobe para caber por cima da folha). */}
          <VaultCardOverlay
            card={overlayCard}
            revealStep={stageH !== null && sceneState.isOpen ? 0 : sceneState.revealStep}
          />
          {/* A single card is shown on its own, with nothing to navigate between. */}
          {pieceCount > 1 && (
            <VaultNav
              wrapperRef={wrapperRef}
              activeIndex={sceneState.activeIndex}
              showArrows={sceneState.showArrows && pieceCount > 1}
              pieceCount={pieceCount}
              introVh={introVh}
              pace={pace}
              stageH={stageH}
            />
          )}
          {/* Inside the sticky stage, not fixed to the viewport: the stage clips it, so it can
              never end up drawn over the footer or whatever follows the vault. */}
          <VaultDetailsPanel
            card={sceneState.activeCard}
            open={sceneState.isOpen}
            onClose={closeDetails}
            phone={stageH !== null}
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
