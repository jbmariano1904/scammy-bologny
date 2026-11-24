import { useQuery } from "@tanstack/react-query";
import { QrCode } from "@/components/QrCode";
import { useSiteSettings } from "@/lib/siteSettings";
import { myWelcomeQueryOptions, shortDate } from "@/lib/welcome";

/**
 * Top of /account: the 10% welcome code, big enough to show across a card-show table. The QR
 * holds just the code. Used: dimmed, with the date. Switched off in Site content: nothing.
 */
export function WelcomeDiscount({ userId }: { userId: string }) {
  const { shop } = useSiteSettings();
  const { data } = useQuery(myWelcomeQueryOptions(userId));
  if (!shop.welcome_discount_enabled || !data) return null;
  const used = !!data.used_at;
  const exclusions = shop.welcome_discount_exclusions.trim();

  return (
    <section className="sec" aria-label="Welcome discount">
      <div
        className={`surface-glass rounded-xl p-5 md:p-7 transition-opacity duration-500 ${used ? "opacity-50" : ""}`}
      >
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
          <div className="min-w-0 flex-1">
            <p className="display-font text-xs uppercase tracking-[0.4em] text-neon">
              Welcome discount
            </p>
            <p className="display-font mt-2 text-6xl font-extrabold leading-[0.9] tracking-[-0.03em] text-foreground md:text-7xl">
              10% OFF
            </p>
            <p className="font-mono mt-4 text-2xl font-semibold tracking-[0.08em] text-foreground md:text-3xl">
              {data.code}
            </p>
            {used ? (
              <p className="display-font mt-3 text-sm uppercase tracking-[0.2em] text-muted-foreground">
                Used on {shortDate(data.used_at!)}
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Show this at our table to get 10% off during the card show. One use per account.
              </p>
            )}
            {exclusions && !used && (
              <p className="mt-2 text-sm font-semibold text-foreground">
                Not included: {exclusions}.
              </p>
            )}
          </div>
          <div className="w-44 shrink-0 overflow-hidden rounded-lg md:w-52">
            <QrCode value={data.code} label={`Welcome discount code ${data.code}`} />
          </div>
        </div>
      </div>
    </section>
  );
}
