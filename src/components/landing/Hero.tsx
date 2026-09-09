import { Link } from "@tanstack/react-router";
import {
  availableCards,
  resolveImage,
  vaultEligibleCards,
  VINTED_URL,
  type Card,
} from "@/lib/cards";
import { Hero3DScene } from "./Hero3DScene";

export function Hero({ allCards }: { allCards: Card[] }) {
  const available = availableCards(allCards);
  const benficaCard =
    allCards.find((c) => c.category === "benfica" && c.status === "available") ??
    allCards.find((c) => c.category === "benfica");
  const vaultCard = vaultEligibleCards(allCards)[0] ?? available[0];

  return (
    <>
      <Hero3DScene className="fixed inset-0 z-0" />
      <div className="landing-veil z-[2]" aria-hidden="true" />
      <div className="landing-vignette z-[2]" aria-hidden="true" />

      <section className="relative z-[15] flex min-h-screen flex-col items-center px-6 pb-[8vh] pt-[13vh] pointer-events-none md:px-10">
        <div
          className="landing-rise flex items-center justify-center gap-3.5"
          style={{ animationDelay: "150ms" }}
        >
          <i className="h-px w-[30px] bg-[#ff2d1a] shadow-[0_0_10px_rgba(255,45,26,.55)]" />
          <span className="font-landing-body text-[10px] uppercase tracking-[0.42em] text-[#a89e9f]">
            Est. MMXXV · Lisboa
          </span>
          <i className="h-px w-[30px] bg-[#ff2d1a] shadow-[0_0_10px_rgba(255,45,26,.55)]" />
        </div>

        <h1
          className="font-landing-heading mt-8 text-center font-extrabold uppercase text-foreground"
          style={{
            fontSize: "clamp(40px,7vw,116px)",
            lineHeight: 0.9,
            letterSpacing: "-.045em",
          }}
        >
          <span className="landing-rise block" style={{ animationDelay: "250ms" }}>
            The only thing
          </span>
          <span className="landing-rise block" style={{ animationDelay: "400ms" }}>
            we&rsquo;re{" "}
            <span style={{ color: "transparent", WebkitTextStroke: "1.4px rgba(255,235,228,.85)" }}>
              ripping off
            </span>
          </span>
          <span className="landing-rise block" style={{ animationDelay: "550ms" }}>
            is card packs
          </span>
        </h1>

        <p
          className="landing-rise font-landing-body mx-auto mt-8 text-center text-[15px] leading-[1.85] text-[#efe7e7]"
          style={{
            maxWidth: "46ch",
            animationDelay: "700ms",
            textShadow:
              "0 1px 3px rgba(0,0,0,.95), 0 2px 20px rgba(0,0,0,.9), 0 0 60px rgba(0,0,0,.85)",
          }}
        >
          Authenticated one by one. Rookies, autos, numbered cards and case hits — shot front and
          back, shipped in 24 hours.
        </p>

        <div className="mt-[9vh] grid w-full max-w-[1380px] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(420px,1.5fr)_minmax(0,1fr)] lg:gap-12">
          {benficaCard && (
            <div
              className="landing-rise landing-panel pointer-events-auto flex min-h-[290px] flex-col justify-between rounded-[20px] border border-white/10 p-7"
              style={{ animationDelay: "900ms" }}
            >
              <div>
                <h3 className="font-landing-body text-[17.5px] font-semibold text-foreground drop-shadow-[0_1px_12px_rgba(0,0,0,.7)]">
                  Benfica
                </h3>
                <p className="font-landing-mono mt-1.5 text-[9.5px] uppercase tracking-[0.34em] text-[#9a9091]">
                  Collection
                </p>
              </div>
              <div className="flex flex-1 items-center justify-center py-6">
                <img
                  src={resolveImage(benficaCard.image_url)}
                  alt={benficaCard.title}
                  className="w-1/2 rounded-[5px] shadow-[0_26px_54px_-20px_rgba(0,0,0,.95),0_0_0_1px_rgba(255,255,255,.09)] transition-transform duration-[850ms] [transition-timing-function:cubic-bezier(.22,1,.36,1)]"
                />
              </div>
              <Link
                to="/benfica"
                className="font-landing-body self-center rounded-full border border-white/10 bg-white/[0.045] px-[19px] py-2.5 text-[11.5px] text-foreground no-underline transition-all duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:border-[rgba(255,45,26,.6)] hover:shadow-[0_0_22px_rgba(255,45,26,.26)]"
              >
                View collection
              </Link>
            </div>
          )}

          <div className="hidden min-h-[480px] lg:block" aria-hidden="true" />

          {vaultCard && (
            <div
              className="landing-rise landing-panel pointer-events-auto flex min-h-[290px] flex-col justify-between rounded-[20px] border border-white/10 p-7"
              style={{ animationDelay: "1050ms" }}
            >
              <div>
                <h3 className="font-landing-body text-[17.5px] font-semibold text-foreground drop-shadow-[0_1px_12px_rgba(0,0,0,.7)]">
                  The Vault
                </h3>
                <p className="font-landing-mono mt-1.5 text-[9.5px] uppercase tracking-[0.34em] text-[#9a9091]">
                  Private viewing
                </p>
              </div>
              <div className="flex flex-1 items-center justify-center py-6">
                <img
                  src={resolveImage(vaultCard.image_url)}
                  alt={vaultCard.title}
                  className="w-1/2 rounded-[5px] shadow-[0_26px_54px_-20px_rgba(0,0,0,.95),0_0_0_1px_rgba(255,255,255,.09)] transition-transform duration-[850ms] [transition-timing-function:cubic-bezier(.22,1,.36,1)]"
                />
              </div>
              <Link
                to="/vault"
                className="font-landing-body self-center rounded-full border border-white/10 bg-white/[0.045] px-[19px] py-2.5 text-[11.5px] text-foreground no-underline transition-all duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:border-[rgba(255,45,26,.6)] hover:shadow-[0_0_22px_rgba(255,45,26,.26)]"
              >
                Open the vault
              </Link>
            </div>
          )}
        </div>

        <div
          className="landing-rise pointer-events-auto mt-[8vh]"
          style={{ animationDelay: "1200ms" }}
        >
          <a
            href={VINTED_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-landing-body inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-[rgba(9,7,8,.92)] px-[30px] py-[15px] text-[12.5px] text-foreground no-underline shadow-[0_24px_56px_-22px_rgba(0,0,0,.95)] backdrop-blur-md transition-all duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:-translate-y-0.5 hover:border-[rgba(255,45,26,.6)] hover:shadow-[0_0_34px_rgba(255,45,26,.3)]"
          >
            Shop on Vinted <span className="text-neon">↗</span>
          </a>
        </div>

        <div
          className="font-landing-mono landing-rise mt-auto flex flex-wrap justify-center gap-11 pt-[9vh]"
          style={{ animationDelay: "1350ms" }}
        >
          {[`${available.length}+ authenticated`, "Front & back shot", "24h dispatch"].map(
            (stat) => (
              <span
                key={stat}
                className="flex items-center gap-2 text-[9px] uppercase tracking-[0.28em] text-[#6d6465]"
              >
                <i className="h-1 w-1 rounded-full bg-[#ff2d1a] shadow-[0_0_7px_#ff2d1a]" />
                {stat}
              </span>
            ),
          )}
        </div>
      </section>
    </>
  );
}
