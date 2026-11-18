import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, LogOut } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProtoWrap, CategoryHead } from "@/components/CategoryHeader";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount, useAccount } from "@/lib/account";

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

  return (
    <PageShell>
      <ProtoWrap className="pb-24">
        <CategoryHead
          eyebrow="Your account"
          title={profile ? `@${profile.handle}` : "You're in"}
          description={user.email ?? ""}
        />
        <div className="card-fiche account-page">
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
                  await supabase.auth.signOut();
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

function DeleteAccount() {
  const navigate = useNavigate();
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
      setError(e instanceof Error ? e.message : "Couldn't delete the account.");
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
        Deletes your login and your collector card for good. Cards you bought stay in our sales
        records, no longer linked to you. This can&apos;t be undone.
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
