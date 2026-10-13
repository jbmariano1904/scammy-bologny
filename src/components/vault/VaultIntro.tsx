import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { VAULT_BASE_GRADIENT } from "./vaultBase";
import { PHONE_QUERY } from "./vaultMotion";

type Phase = "loading" | "blocked" | "playing" | "closing" | "done";

const CROSSFADE_MS = 700;
const CROSSFADE_LEAD_S = 0.6;
/** The video itself fades out first, so only the vault gradient is left when the layer fades. */
const VIDEO_FADE_MS = 500;
const SAFETY_TIMEOUT_MS = 16000;
/** Quanto esperamos pelo vídeo antes de assumir que o browser o bloqueou. */
const STALL_GRACE_MS = 1400;

export function VaultIntro({ dataReady, onDone }: { dataReady: boolean; onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const phaseRef = useRef<Phase>("loading");
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const dataReadyRef = useRef(dataReady);
  dataReadyRef.current = dataReady;
  const endedRef = useRef(false);
  const [videoFading, setVideoFading] = useState(false);

  const setPhaseBoth = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    document.body.style.overflow = "hidden";

    const video = videoRef.current;
    if (!video) return;

    // O atributo `muted` no JSX não chega: o React trata-o de forma pouco fiável na hidratação, e
    // a política de autoplay do Chrome decide pela propriedade, não pelo atributo. Pôr as duas à
    // mão antes do play() é a diferença entre arrancar sozinho e ser recusado.
    video.defaultMuted = true;
    video.muted = true;
    video.volume = 0;
    // O ficheiro escolhe-se aqui, antes de o vídeo começar a carregar, e nunca se troca a meio:
    // no telemóvel na vertical, o recorte vertical do mesmo vídeo enche o ecrã; no resto, o 16:9.
    video.src = window.matchMedia(PHONE_QUERY).matches ? "/vault-mobile.mp4" : "/vault.mp4";

    // O atributo `autoplay` pode arrancar o vídeo sem passar pelo nosso play(). Se isso acontecer
    // depois de já termos desistido, tiramos o convite do ecrã — o vídeo está mesmo a tocar.
    video.addEventListener("playing", () => {
      if (phaseRef.current === "blocked" || phaseRef.current === "loading") {
        setPhaseBoth("playing");
      }
    });

    // Wall-clock deadline instead of a bare setTimeout: background tabs can throttle or delay
    // timers (and video timeupdate/decoding, which rides the same compositor clock as rAF), so a
    // single setTimeout(..., SAFETY_TIMEOUT_MS) can sit unfired for a long time if the tab loses
    // focus while the vault is loading. Re-checking this deadline on visibilitychange guarantees
    // we still close out promptly the moment the tab comes back, even if timers were starved.
    const deadline = Date.now() + SAFETY_TIMEOUT_MS;

    const closeAndUnmount = () => {
      // "closing" também conta como já-fechado: sem isto, o `timeupdate` que dispara depois do
      // primeiro pedido agendava um segundo `onDone`, e o palco recebia o fecho duas vezes.
      if (phaseRef.current === "done" || phaseRef.current === "closing") return;
      setPhaseBoth("closing");
      document.body.style.overflow = "";
      window.setTimeout(() => {
        setPhaseBoth("done");
        onDone();
      }, CROSSFADE_MS);
    };

    const finishWhenReady = () => {
      endedRef.current = true;
      if (dataReadyRef.current) closeAndUnmount();
    };

    const tryPlay = () => {
      video
        .play()
        .then(() => setPhaseBoth("playing"))
        .catch(() => setPhaseBoth("blocked"));
    };

    if (video.readyState >= 2) {
      tryPlay();
    } else {
      video.addEventListener("loadeddata", tryPlay, { once: true });
    }

    // Um play() que fica pendurado sem rejeitar é tão mau como um recusado, e o utilizador vê a
    // mesma coisa: preto. Passado o tempo de cortesia, se o vídeo não avançou, assumimos que está
    // bloqueado e mostramos o convite a clicar em vez de continuar a olhar para nada.
    const stallCheck = window.setTimeout(() => {
      if (phaseRef.current !== "loading" && phaseRef.current !== "playing") return;
      if (video.paused || video.currentTime === 0) {
        setPhaseBoth("blocked");
      }
    }, STALL_GRACE_MS);

    // Fim: primeiro o vídeo desvanece sozinho (sobre o gradiente do vault, que é o fundo da
    // camada), e só depois a camada. O vídeo comprime o gradiente na sua faixa 16:9 e a camada
    // estica-o ao ecrã inteiro; num ecrã estreito os dois não coincidem nas bordas da faixa, e
    // sem isto via-se uma banda durante o crossfade. Começa VIDEO_FADE_MS antes do ponto onde a
    // camada sempre começou a fechar, para a duração total da intro não mudar.
    let videoFadeTimer = 0;
    const onTimeUpdate = () => {
      const duration = video.duration || 0;
      if (duration > 0) setProgress(Math.min(1, video.currentTime / duration));
      if (
        phaseRef.current === "playing" &&
        duration > 0 &&
        !videoFadeTimer &&
        video.currentTime > duration - CROSSFADE_LEAD_S - VIDEO_FADE_MS / 1000
      ) {
        setVideoFading(true);
        videoFadeTimer = window.setTimeout(closeAndUnmount, VIDEO_FADE_MS);
      }
    };
    const onEnded = finishWhenReady;

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("ended", onEnded);

    const safety = window.setTimeout(() => {
      if (phaseRef.current !== "closing" && phaseRef.current !== "done") {
        closeAndUnmount();
      }
    }, SAFETY_TIMEOUT_MS);

    // If the tab was backgrounded while the video was still loading/playing, resync progress
    // immediately on return, retry play if it never actually started, and honor the deadline
    // even if the setTimeout above got starved while hidden.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (phaseRef.current === "done" || phaseRef.current === "closing") return;

      const duration = video.duration || 0;
      if (duration > 0) setProgress(Math.min(1, video.currentTime / duration));

      if (Date.now() >= deadline) {
        closeAndUnmount();
        return;
      }
      if (video.paused && phaseRef.current === "loading") tryPlay();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      video.removeEventListener("loadeddata", tryPlay);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("ended", onEnded);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(safety);
      window.clearTimeout(stallCheck);
      window.clearTimeout(videoFadeTimer);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // se os dados só ficarem prontos depois do vídeo já ter terminado, fecha assim que chegarem
  useEffect(() => {
    if (
      dataReady &&
      endedRef.current &&
      phaseRef.current !== "closing" &&
      phaseRef.current !== "done"
    ) {
      setPhaseBoth("closing");
      document.body.style.overflow = "";
      window.setTimeout(() => {
        setPhaseBoth("done");
        onDone();
      }, CROSSFADE_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataReady]);

  const skipNow = () => {
    if (phaseRef.current === "closing" || phaseRef.current === "done") return;
    videoRef.current?.pause();
    setPhaseBoth("closing");
    document.body.style.overflow = "";
    window.setTimeout(() => {
      setPhaseBoth("done");
      onDone();
    }, CROSSFADE_MS);
  };

  const handleClick = () => {
    // Bloqueado: o clique é a interação que o browser exigia, portanto serve para arrancar o
    // vídeo. Em qualquer outra fase, um clique no ecrã é um pedido para entrar já.
    if (phase === "blocked") {
      const video = videoRef.current;
      if (!video) return;
      video.muted = true;
      video
        .play()
        .then(() => setPhaseBoth("playing"))
        .catch(() => {
          /* Recusado mesmo depois do clique: o Skip continua lá para entrar à mesma. */
        });
      return;
    }
    skipNow();
  };

  if (phase === "done") return null;

  // Portal para o <body>: o `main` do PageShell tem `transform: translateZ(0)`, e um ancestral
  // com transform passa a ser o bloco que contém os descendentes `position: fixed`. Dentro dele o
  // "inset-0" deste overlay resolvia para a altura inteira do documento do vault (4496px num
  // ecrã de 1249px), o que atirava o vídeo e o texto para baixo da dobra e deixava só o preto do
  // fundo à vista. Fora do `main`, o fixed volta a ser relativo à janela — e o z-60 volta a
  // ganhar à navbar, que também estava a desenhar-se por cima.
  const overlay = (
    <div
      className="fixed inset-0 z-[60] cursor-pointer overflow-hidden"
      onClick={handleClick}
      style={{
        // The vault's own base gradient, not black: the bars around the video and the final
        // crossfade then sit on the same red as the page underneath.
        background: VAULT_BASE_GRADIENT,
        opacity: phase === "closing" ? 0 : 1,
        transition: `opacity ${CROSSFADE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        // `contain`, not `cover`: the door is framed tight in the source, and cropping it to
        // fill a wide viewport left only the bolts on screen. The container carries the vault red.
        // On a phone in portrait the vertical cut (vault-mobile.mp4) is made to fill the screen.
        className="absolute inset-0 h-full w-full object-contain phone:object-cover"
        style={{
          opacity: videoFading ? 0 : 1,
          transition: `opacity ${VIDEO_FADE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
        }}
      />

      {/* Nada de preto sem explicação: quando o browser recusa o autoplay, o ecrã diz o que é e
          o que fazer, em vez de ser indistinguível de uma página partida. */}
      {phase === "blocked" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-black/70 px-6 text-center">
          <img
            src="/brand/scammy-text.webp"
            alt="Scammy Collectors"
            className="h-auto w-44 md:w-56"
          />
          <div className="flex items-center gap-[11px]">
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
            <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">
              Private viewing
            </span>
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
          </div>
          <p className="display-font text-2xl font-extrabold uppercase tracking-[-0.03em] text-foreground md:text-4xl">
            Click anywhere to open the vault
          </p>
          <p className="max-w-[46ch] text-[12.5px] leading-[1.8] text-[#968c8d]">
            Your browser is holding the intro until you interact with the page. Click to play it —
            or use Skip to go straight in.
          </p>
        </div>
      )}

      {/* Visível desde o primeiro instante: quem já viu isto dez vezes não fica refém do vídeo. */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          skipNow();
        }}
        className="absolute right-5 top-5 rounded-full phone:right-[calc(1.25rem+env(safe-area-inset-right))] phone:top-[calc(1.25rem+env(safe-area-inset-top))] phone:py-3.5 border border-[rgba(255,255,255,0.18)] bg-black/50 px-5 py-2.5 text-[10px] uppercase tracking-[0.2em] text-[#968c8d] backdrop-blur transition-colors duration-500 hover:border-[#ff2d1a] hover:text-white md:right-8 md:top-8"
      >
        Skip intro ↦
      </button>

      <div className="absolute bottom-10 left-1/2 flex phone:bottom-[calc(2.5rem+env(safe-area-inset-bottom))] w-64 -translate-x-1/2 flex-col items-center gap-4 md:w-80">
        <img
          src="/brand/scammy-text.webp"
          alt="Scammy Collectors"
          className="h-auto w-40 md:w-52"
        />
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[var(--neon-bright)]"
            style={{ width: `${progress * 100}%`, boxShadow: "var(--glow-neon)" }}
          />
        </div>
        <p className="display-font text-xs tracking-[0.4em] text-neon">
          {Math.round(progress * 100)}%
        </p>
      </div>
    </div>
  );

  return typeof document === "undefined" ? overlay : createPortal(overlay, document.body);
}
