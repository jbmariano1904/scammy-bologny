import { useState } from "react";
import { Loader2 } from "lucide-react";
import { displayTitle, type Card } from "@/lib/cards";
import { buyerProblem } from "@/lib/purchases";
import { AdminModal } from "./AdminModal";

/**
 * "Mark as sold", with the buyer optional. Leave the email empty for a Vinted sale and nothing
 * changes from before; fill it in and the sale gets a certificate the buyer sees in their
 * account.
 */
export function MarkSoldModal({
  card,
  onCancel,
  onConfirm,
}: {
  card: Card;
  onCancel: () => void;
  onConfirm: (buyer: { email: string; price: string }) => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [price, setPrice] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const problem = buyerProblem(email, price);
    if (problem) {
      setError(problem);
      return;
    }
    setWorking(true);
    setError(null);
    try {
      await onConfirm({ email, price });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
      setWorking(false);
    }
  };

  return (
    <AdminModal label="Mark as sold" onClose={() => !working && onCancel()}>
      <div className="admin-panel p-6">
        <h2 className="display-font text-xl font-extrabold uppercase tracking-[-0.03em]">
          Mark as sold
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{displayTitle(card.title)}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
          <label className="block">
            <span className="admin-label">Buyer email (optional)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="admin-input"
              autoComplete="off"
            />
          </label>
          <label className="block">
            <span className="admin-label">Price paid (optional)</span>
            <input
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="admin-input font-mono"
              placeholder="€"
            />
          </label>
        </div>
        <p className="mt-2 text-[11px] leading-[1.7] text-muted-foreground">
          With an email, the sale gets a certificate (SC-year-number) and shows in the buyer&apos;s
          account once they sign up with that email and confirm it. Empty, it&apos;s marked sold
          exactly as before. The price is only ever seen by you and the buyer.
        </p>
        {error && <p className="mt-3 text-sm text-neon">{error}</p>}
        <div className="mt-5 flex gap-3">
          <button type="button" className="admin-btn" disabled={working} onClick={submit}>
            {working && <Loader2 className="h-4 w-4 animate-spin" />}
            Mark as sold
          </button>
          <button type="button" className="admin-btn-ghost" disabled={working} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </AdminModal>
  );
}
