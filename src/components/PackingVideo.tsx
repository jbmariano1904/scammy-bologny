import { useState } from "react";
import { Loader2, Play } from "lucide-react";
import { packingVideoUrl } from "@/lib/packingVideos";

/**
 * "Packed on camera": the buyer's own video. Nothing loads until they ask; then a ten-minute
 * link and a plain player — no autoplay, so no sound out of nowhere.
 */
export function PackingVideo({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  if (url) {
    return (
      <div className="packing-video">
        <video src={url} controls playsInline preload="metadata" />
      </div>
    );
  }
  return (
    <button
      type="button"
      className="packing-video-btn"
      disabled={state === "loading"}
      onClick={async (e) => {
        e.stopPropagation();
        setState("loading");
        try {
          setUrl(await packingVideoUrl(path));
        } catch {
          setState("error");
        }
      }}
    >
      {state === "loading" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Play className="h-3.5 w-3.5" />
      )}
      {state === "error" ? "Couldn't load the video — try again" : "Watch it packed"}
    </button>
  );
}
