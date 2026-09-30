import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useSiteSettings } from "@/lib/siteSettings";

export function StickyMobileCta() {
  const { vinted } = useSiteSettings();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`md:hidden fixed bottom-3 left-3 right-3 z-40 transition-all duration-300 ${
        show ? "translate-y-0 opacity-100" : "translate-y-24 opacity-0 pointer-events-none"
      }`}
    >
      <a
        href={vinted.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full px-5 py-3.5 rounded-full text-sm font-bold btn-neon shadow-[0_8px_30px_oklch(0.58_0.24_25/0.5)]"
      >
        Shop on Vinted
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}
