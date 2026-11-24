import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { walletLink, walletStatus } from "@/lib/googleWallet.functions";

type Pass = { kind: "collector" } | { kind: "card"; purchaseId: string };

/** iPhone and iPad (iPadOS reports itself as a Mac with touch): no Google Wallet there. */
function isApple() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Whether this customer gets the button: the server says so only when the secrets are set and
 * Google Wallet is switched on (or the customer is an admin). Never on Apple phones and tablets.
 * Read after mount — the server render never shows the button.
 */
export function useWalletAvailable(userId: string) {
  const [device, setDevice] = useState(false);
  useEffect(() => setDevice(!isApple()), []);
  const { data } = useQuery({
    queryKey: ["google-wallet", "status", userId],
    queryFn: () => walletStatus(),
    enabled: device,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return device && data?.available === true;
}

/**
 * The official "Add to Google Wallet" button (Google's asset, untouched: public/brand/google-wallet).
 * Asks the server for a signed link and opens it. Renders nothing when it isn't available.
 */
export function GoogleWalletButton({
  userId,
  pass,
  label,
  note,
}: {
  userId: string;
  pass: Pass;
  label: string;
  note?: string;
}) {
  const available = useWalletAvailable(userId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    setBusy(true);
    setError(null);
    // Opened before the await so the browser doesn't block it as a pop-up.
    const tab = window.open("", "_blank");
    try {
      const { url } = await walletLink({ data: pass });
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      tab?.close();
      setError(e instanceof Error && e.message ? e.message : "Couldn't reach Google Wallet.");
    } finally {
      setBusy(false);
    }
  };

  if (!available) return null;
  return (
    <div className="gwallet">
      <button
        type="button"
        className="gwallet-btn"
        onClick={add}
        disabled={busy}
        aria-label={`Add ${label} to Google Wallet`}
        aria-busy={busy}
      >
        <img src="/brand/google-wallet/add-to-google-wallet.svg" alt="Add to Google Wallet" />
      </button>
      {note && <p className="note gwallet-note">{note}</p>}
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
    </div>
  );
}
