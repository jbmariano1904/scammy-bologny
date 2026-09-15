import { useEffect, useRef, useState } from "react";

type Phase = "loading" | "blocked" | "playing" | "closing" | "done";

const CROSSFADE_MS = 700;
const CROSSFADE_LEAD_S = 0.6;
const SAFETY_TIMEOUT_MS = 16000;

export function VaultIntro({ dataReady, onDone }: { dataReady: boolean; onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const phaseRef = useRef<Phase>("loading");
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const dataReadyRef = useRef(dataReady);
  dataReadyRef.current = dataReady;
  const endedRef = useRef(false);

  const setPhaseBoth = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    document.body.style.overflow = "hidden";

    const video = videoRef.current;
    if (!video) return;

    // Wall-clock deadline instead of a bare setTimeout: background tabs can throttle or delay
    // timers (and video timeupdate/decoding, which rides the same compositor clock as rAF), so a
    // single setTimeout(..., SAFETY_TIMEOUT_MS) can sit unfired for a long time if the tab loses
    // focus while the vault is loading. Re-checking this deadline on visibilitychange guarantees
    // we still close out promptly the moment the tab comes back, even if timers were starved.
    const deadline = Date.now() + SAFETY_TIMEOUT_MS;

    const closeAndUnmount = () => {
      if (phaseRef.current === "done") return;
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

    const onTimeUpdate = () => {
      const duration = video.duration || 0;
      if (duration > 0) setProgress(Math.min(1, video.currentTime / duration));
      if (
        phaseRef.current === "playing" &&
        duration > 0 &&
        video.currentTime > duration - CROSSFADE_LEAD_S
      ) {
        closeAndUnmount();
      }
    };
    const onEnded = finishWhenReady;

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("ended", onEnded);

    const safety = window.setTimeout(() => {
      if (phaseRef.current !== "closing" && phaseRef.current !== "done") closeAndUnmount();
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

  const handleClick = () => {
    if (phase === "blocked") {
      videoRef.current
        ?.play()
        .then(() => setPhaseBoth("playing"))
        .catch(() => {});
      return;
    }
    if (phase === "playing" || phase === "loading") {
      videoRef.current?.pause();
      setPhaseBoth("closing");
      document.body.style.overflow = "";
      window.setTimeout(() => {
        setPhaseBoth("done");
        onDone();
      }, CROSSFADE_MS);
    }
  };

  if (phase === "done") return null;

  return (
    <div
      className="fixed inset-0 z-[60] cursor-pointer overflow-hidden bg-black"
      onClick={handleClick}
      style={{
        opacity: phase === "closing" ? 0 : 1,
        transition: `opacity ${CROSSFADE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
      }}
    >
      <video
        ref={videoRef}
        src="/vault.mp4"
        autoPlay
        muted
        playsInline
        // `contain`, not `cover`: the door is framed tight in the source, and cropping it to
        // fill a wide viewport left only the bolts on screen. The container is already black.
        className="absolute inset-0 h-full w-full object-contain"
      />

      {phase === "blocked" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
          <p className="display-font text-center text-lg uppercase tracking-[0.4em] text-neon">
            Click to enter the vault
          </p>
        </div>
      )}

      <div className="absolute bottom-10 left-1/2 flex w-64 -translate-x-1/2 flex-col items-center gap-4 md:w-80">
        <img src="/brand/scammy-text.png" alt="Scammy Collectors" className="h-auto w-40 md:w-52" />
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
}
