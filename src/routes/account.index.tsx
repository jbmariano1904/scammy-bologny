import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, LogOut } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { supabase } from "@/integrations/supabase/client";
import {
  deleteMyAccount,
  signOutAndClear,
  useAccount,
  type Profile,
  PhotoCleanupError,
} from "@/lib/account";
import { BadgeSeal, CollectorCard } from "@/components/account/CollectorCard";
import { MakeCollectorCard } from "@/components/account/MakeCollectorCard";
import { clubsFromCards } from "@/lib/myClub";
import { downloadCollectorCard } from "@/lib/collectorCard";
import { useQuery } from "@tanstack/react-query";
import { PurchasePass } from "@/components/account/PurchasePass";
import { PackingVideo } from "@/components/PackingVideo";
import { GoogleWalletButton, useWalletAvailable } from "@/components/account/GoogleWalletButton";
import { collectorImageKey, syncCollectorWalletImage } from "@/lib/collectorWallet";
import type { CardFace } from "@/lib/collectorCard";
import { WelcomeDiscount } from "@/components/account/WelcomeDiscount";
import { myBadgesQueryOptions, offerState, toBadgeFace } from "@/lib/badges";
import { shortDate } from "@/lib/welcome";
import { communityPhotoUrl } from "@/lib/appraisals";
import { cardsQueryOptions } from "@/lib/cards";
import { myPurchasesQueryOptions } from "@/lib/purchases";
import { setVaultPublic, vaultUrl } from "@/lib/vaults";
import { collectorLevel, levelFor, type Level } from "@/lib/levels";
import { useSiteSettings } from "@/lib/siteSettings";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/account/")({
  head: () => ({
    meta: [{ title: "Your Account | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: AccountPage,
});

/**
 * The collector's own page. Anyone signed in here is treated as a customer — the admin's tools
 * live at /admin only.
 */
function AccountPage() {
  const navigate = useNavigate();
  const { user, loading, profile, profileLoading } = useAccount();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/account/sign-in" });
  }, [loading, user, navigate]);

  if (loading || !user || profileLoading) {
    return (
      <PageShell>
        <div className="py-32 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-neon" />
        </div>
      </PageShell>
    );
  }

  // First visit after signing up: the collector card comes before anything else.
  if (!profile) {
    return (
      <PageShell>
        <ProtoWrap className="pb-24">
          <CategoryHead
            eyebrow="Welcome in"
            title="Make your collector card"
            description="Pick a handle, your club and what you chase. You get a collector number, and a card made for your stories."
          />
          <div className="card-fiche account-page">
            <WelcomeTeaser />
            <MakeCollectorCard
              userId={user.id}
              existing={null}
              // The page turns into the account, with the 10% code on top: start there.
              onDone={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            />
          </div>
        </ProtoWrap>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead
          eyebrow="Your account"
          title={`@${profile.handle}`}
          description={user.email ?? ""}
        />
        <div className="card-fiche account-page">
          <WelcomeDiscount userId={user.id} />
          <CardSection profile={profile} userId={user.id} />
          <UnlockedOffers userId={user.id} />
          <Levels userId={user.id} override={profile.level_override} />
          <MyCards userId={user.id} />
          <MyVault profile={profile} />
          <section className="sec">
            <div className="eyeb">
              <i />
              <span>Account</span>
            </div>
            <div className="acts">
              <button
                type="button"
                className="act"
                onClick={async () => {
                  await signOutAndClear();
                  navigate({ to: "/" });
                }}
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
              <Link to="/account/forgot-password" className="act">
                Change password
              </Link>
            </div>
          </section>
          <DeleteAccount />
        </div>
      </ProtoWrap>
    </PageShell>
  );
}

/** Before the card exists there's no code yet: the card is what unlocks the 10%. */
function WelcomeTeaser() {
  const { shop } = useSiteSettings();
  if (!shop.welcome_discount_enabled) return null;
  const exclusions = shop.welcome_discount_exclusions.trim();
  return (
    <section className="sec" aria-label="Unlock your welcome discount">
      <div className="surface-glass rounded-xl p-5 md:p-7">
        <p className="display-font text-xs uppercase tracking-[0.4em] text-neon">
          Welcome discount
        </p>
        <p className="display-font mt-2 text-2xl font-extrabold leading-[1.05] tracking-[-0.03em] text-foreground md:text-3xl">
          Make your collector card to unlock <span className="text-neon">10% off</span> at our card
          show table
        </p>
        {exclusions && (
          <p className="mt-3 text-sm text-muted-foreground">Not included: {exclusions}.</p>
        )}
        <button
          type="button"
          className="btn-neon mt-5 w-full rounded-md px-6 py-4 text-base font-semibold sm:w-auto"
          onClick={() => {
            const form = document.querySelector<HTMLFormElement>(".make-card-form");
            form?.scrollIntoView({ behavior: "smooth", block: "start" });
            form?.querySelector("input")?.focus({ preventScroll: true });
          }}
        >
          Make my card
        </button>
      </div>
    </section>
  );
}

/**
 * Pedido 25: keeps the Wallet pass picture in step with the card — after making or editing it,
 * changing the club, a new level or badge. Only for whoever gets the Wallet button. Once per
 * change: a failure warns and isn't retried until the card changes again.
 */
function useCollectorWalletImage(userId: string, profile: Profile, face: CardFace, ready: boolean) {
  const qc = useQueryClient();
  const available = useWalletAvailable(userId);
  const key = collectorImageKey(face);
  const tried = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !available || tried.current === key) return;
    if (profile.wallet_image_url && profile.wallet_image_key === key) return;
    tried.current = key;
    syncCollectorWalletImage(userId, face, {
      wallet_image_url: profile.wallet_image_url ?? null,
      wallet_image_key: profile.wallet_image_key ?? null,
    })
      .then((changed) => {
        if (changed) void qc.invalidateQueries({ queryKey: ["profile"] });
      })
      .catch(() =>
        toast.warning(
          "Your card is saved, but its picture for Google Wallet didn't go through. The pass stays as it was.",
        ),
      );
    // face is described by key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, available, key, userId, profile.wallet_image_url, profile.wallet_image_key, qc]);
}

/** The collector card at the top of the account, with "Save image" and editing in place. */
function CardSection({ profile, userId }: { profile: Profile; userId: string }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { levels } = useSiteSettings();
  const { data: purchases = [], isSuccess: purchasesReady } = useQuery(
    myPurchasesQueryOptions(userId),
  );
  const { data: badges = [], isSuccess: badgesReady } = useQuery(myBadgesQueryOptions(userId));
  const face = {
    level: collectorLevel(levels, purchases.length, profile.level_override).level.name,
    handle: profile.handle,
    display_name: profile.display_name,
    logoUrl: profile.center_logo ? communityPhotoUrl(profile.center_logo) : null,
    club: profile.club,
    collects: profile.collects,
    looking_for: profile.looking_for,
    collector_number: profile.collector_number,
    badges: badges.map((b) => toBadgeFace(b.event)),
  };
  useCollectorWalletImage(userId, profile, face, purchasesReady && badgesReady && !editing);

  if (editing) {
    return (
      <section className="sec">
        <MakeCollectorCard userId={userId} existing={profile} onDone={() => setEditing(false)} />
      </section>
    );
  }
  return (
    <section className="sec account-card">
      <CollectorCard face={face} />
      <div className="account-card-side">
        <div className="eyeb">
          <i />
          <span>Collector card</span>
        </div>
        <p className="note">
          Collector No.{" "}
          <span className="font-mono text-foreground">
            {String(profile.collector_number).padStart(4, "0")}
          </span>
          . Save it as an image for your stories — it&apos;s made on your device, nothing is
          uploaded.
        </p>
        <div className="acts">
          <button
            type="button"
            className="buy"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await downloadCollectorCard(face);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Couldn't make the image.");
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? "Making…" : "Save image"}
          </button>
          <button type="button" className="act" onClick={() => setEditing(true)}>
            Edit card
          </button>
        </div>
        <ClubField profile={profile} userId={userId} />
        <GoogleWalletButton
          userId={userId}
          pass={{ kind: "collector" }}
          label="your collector card"
          note="Updated your level or club? Tap again to refresh the pass."
        />
      </div>
    </section>
  );
}

/**
 * "Your club" on its own, without remaking the card: it orders the shop (homepage row, /football)
 * and goes on the collector card and its Wallet pass.
 */
function ClubField({ profile, userId }: { profile: Profile; userId: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data: cards = [] } = useQuery(cardsQueryOptions());
  const list = clubsFromCards(cards);
  const clubs = profile.club && !list.includes(profile.club) ? [profile.club, ...list] : list;
  return (
    <label className="field account-club">
      <span className="micro font-mono">Your club</span>
      <select
        value={profile.club ?? ""}
        disabled={busy}
        onChange={async (e) => {
          setBusy(true);
          const { error } = await supabase
            .from("profiles")
            .update({ club: e.target.value || null })
            .eq("user_id", userId);
          await qc.invalidateQueries({ queryKey: ["profile"] });
          setBusy(false);
          if (error) toast.error(error.message);
          else toast.success("Club updated");
        }}
      >
        <option value="">No club, just cards</option>
        {clubs.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <span className="note">Its cards show first in the shop while you&apos;re signed in.</span>
    </label>
  );
}

/** "My cards": each purchase as a pass. Nothing bought yet: a way to the shop. */
function MyCards({ userId }: { userId: string }) {
  const { data: purchases = [], isLoading } = useQuery(myPurchasesQueryOptions(userId));
  const { data: cards = [] } = useQuery(cardsQueryOptions());
  const byId = new Map(cards.map((c) => [c.id, c]));
  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>My cards</span>
      </div>
      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-neon" />
      ) : purchases.length === 0 ? (
        <>
          <h2 className="display-font">Nothing here yet</h2>
          <p className="note">
            Cards you buy from us land here as passes, each with its own certificate. Your first one
            is out there somewhere.
          </p>
          <Link to="/" className="act">
            Browse the shop
          </Link>
        </>
      ) : (
        <>
          <p className="note">Tap a pass to flip it and show the certificate&apos;s QR code.</p>
          <div className="pass-grid">
            {purchases.map((p) => (
              <PurchasePass
                key={p.id}
                purchase={p}
                card={byId.get(p.card_id)}
                extra={
                  <>
                    {p.packing_video_path && <PackingVideo path={p.packing_video_path} />}
                    <GoogleWalletButton
                      userId={userId}
                      pass={{ kind: "card", purchaseId: p.id }}
                      label="this card"
                    />
                  </>
                }
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** Pedido 25: what each card-show badge unlocked, and whether it's still there to use. */
function UnlockedOffers({ userId }: { userId: string }) {
  const { data: badges = [] } = useQuery(myBadgesQueryOptions(userId));
  const offers = badges.filter((b) => b.event.offer_text?.trim());
  if (!offers.length) return null;
  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>Unlocked offers</span>
      </div>
      <ul className="grid gap-3">
        {offers.map((b) => {
          const state = offerState(b, b.event);
          return (
            <li
              key={b.event.id}
              className={`surface-glass flex items-center gap-4 rounded-lg p-4 ${state === "ready" ? "" : "opacity-60"}`}
            >
              <span className="h-12 w-12 shrink-0">
                <BadgeSeal badge={toBadgeFace(b.event)} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground">{b.event.offer_text}</span>
                <span className="block text-sm text-muted-foreground">{b.event.name}</span>
              </span>
              <span
                className={`display-font shrink-0 text-[10px] uppercase tracking-[0.2em] ${state === "ready" ? "text-neon" : "text-muted-foreground"}`}
              >
                {state === "ready"
                  ? "Ready to use"
                  : state === "used"
                    ? `Used on ${shortDate(b.offer_used_at!)}`
                    : "Expired"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The collector's 3D vault: open it, make it public, share the link. */
function MyVault({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const [working, setWorking] = useState(false);
  const url = vaultUrl(profile.handle);
  const toggle = async (value: boolean) => {
    setWorking(true);
    try {
      await setVaultPublic(profile.user_id, value);
      await qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success(value ? "Your vault is public" : "Your vault is private again");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't change it.");
    } finally {
      setWorking(false);
    }
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error(`Couldn't copy — it's ${url}`);
    }
  };
  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>My vault</span>
      </div>
      <p className="note">
        Your cards in 3D, the same vault as ours. Private unless you say otherwise — public, it
        shows your collector card and your cards at {url.replace("https://", "")}, never what you
        paid or your email.
      </p>
      <div className="acts">
        <Link to="/account/vault" className="buy">
          Open my vault
        </Link>
        {profile.vault_public && (
          <button type="button" className="act" onClick={share}>
            Share my vault
          </button>
        )}
      </div>
      <label className="consent vault-toggle">
        <input
          type="checkbox"
          checked={profile.vault_public}
          disabled={working}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span>Make my vault public</span>
      </label>
      <label className="consent vault-toggle">
        <input
          type="checkbox"
          checked={profile.badges_public ?? false}
          disabled={working}
          onChange={async (e) => {
            const value = e.target.checked;
            setWorking(true);
            const { error } = await supabase
              .from("profiles")
              .update({ badges_public: value })
              .eq("user_id", profile.user_id);
            await qc.invalidateQueries({ queryKey: ["profile"] });
            setWorking(false);
            if (error) toast.error(error.message);
          }}
        />
        <span>Show my badges on my public card</span>
      </label>
    </section>
  );
}

/** The collector's level, the way to the next one and every level with its perk (if any). */
function Levels({ userId, override }: { userId: string; override: string | null }) {
  const { levels } = useSiteSettings();
  const { data: purchases = [] } = useQuery(myPurchasesQueryOptions(userId));
  const count = purchases.length;
  const { index, next, toNext, progress } = levelFor(levels, count);
  const { level: current, byHand } = collectorLevel(levels, count, override);
  const ladder = levels.filter((l) => !l.manual);
  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>Collector level</span>
      </div>
      <h2 className="display-font">{current.name}</h2>
      <p className="note">
        {count} card{count === 1 ? "" : "s"} bought from us.
        {byHand
          ? " This level was given to you by Scammy Collectors, by hand."
          : next
            ? ` ${toNext} more to ${next.name}.`
            : " Top of the ladder."}
      </p>
      {!byHand && (
        <div
          className="level-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-label={next ? `Progress to ${next.name}` : "Top level reached"}
        >
          <i style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      <ol className="levels">
        {ladder.map((l: Level, i) => (
          <li
            key={`${l.name}-${i}`}
            className={`lvl${i <= index ? " on" : ""}${!byHand && i === index ? " cur" : ""}`}
          >
            <span className="name display-font">{l.name}</span>
            <span className="need font-mono">
              {l.cards === 0 ? "From the first card" : `${l.cards}+ cards`}
            </span>
            {l.perk && <span className="perk">{l.perk}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function DeleteAccount() {
  const navigate = useNavigate();
  const { contact } = useSiteSettings();
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setWorking(true);
    setError(null);
    try {
      await deleteMyAccount();
      toast.success("Account deleted.");
      navigate({ to: "/" });
    } catch (e) {
      setError(
        e instanceof PhotoCleanupError
          ? `Your account wasn't deleted. We couldn't remove the photos of the cards from your collection, so we stopped before deleting your account. Try again in a minute, or email us at ${contact.email} and we'll delete it for you.`
          : e instanceof Error
            ? e.message
            : "Couldn't delete the account.",
      );
      setWorking(false);
    }
  };

  return (
    <section className="sec">
      <div className="eyeb">
        <i />
        <span>Delete account</span>
      </div>
      <p className="note">
        Deletes your login, your collector card and the cards from your own collection with their
        photos, for good. Cards you bought stay in our sales records, no longer linked to you. This
        can&apos;t be undone.
      </p>
      {!confirming ? (
        <button type="button" className="act" onClick={() => setConfirming(true)}>
          Delete my account
        </button>
      ) : (
        <div
          className="delete-confirm"
          role="alertdialog"
          aria-label="Confirm deleting the account"
        >
          <p>Sure? Your account goes now, and there&apos;s no way back.</p>
          {error && (
            <p role="alert" className="offer-error">
              {error}
            </p>
          )}
          <div className="acts">
            <button type="button" className="buy" disabled={working} onClick={run}>
              {working ? "Deleting…" : "Yes, delete it"}
            </button>
            <button
              type="button"
              className="act"
              disabled={working}
              onClick={() => setConfirming(false)}
            >
              Keep my account
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
