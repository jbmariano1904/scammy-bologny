import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { StickyMobileCta } from "./StickyMobileCta";
import { BundleDock } from "./BundleDock";

export function PageShell({
  children,
  fullBleed = false,
  hideStickyCta = false,
}: {
  children: ReactNode;
  /** Remove o padding-top do Navbar fixo — para páginas que controlam o seu próprio topo. */
  fullBleed?: boolean;
  /** Não renderiza o CTA fixo mobile — para páginas com o seu próprio CTA de compra. */
  hideStickyCta?: boolean;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      {/* `relative` alone keeps the page above FluidBackground (fixed, z-0, earlier in the DOM):
          positioned elements paint in DOM order. No transform/filter/contain here — any of them
          would make <main> the containing block for every `position: fixed` inside it. */}
      <main className={`relative flex-1 ${fullBleed ? "" : "pt-20"}`}>{children}</main>
      <Footer />
      {!hideStickyCta && <StickyMobileCta />}
      <BundleDock />
    </div>
  );
}
