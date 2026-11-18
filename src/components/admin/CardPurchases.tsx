import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { addPurchase, buyerProblem, cardPurchasesQueryOptions } from "@/lib/purchases";

/**
 * In the card editor: the buyers tied to this card (one per certificate) and a way to tie one
 * to a card that's already sold. Shown only for cards that exist.
 */
export function CardPurchases({ cardId, soldAt }: { cardId: string; soldAt: string | null }) {
  const qc = useQueryClient();
  const { data: purchases = [], isLoading } = useQuery(cardPurchasesQueryOptions(cardId));
  const [email, setEmail] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    const problem = buyerProblem(email, price) ?? (email.trim() ? null : "Add the buyer's email.");
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      await addPurchase({ cardId, email, price, purchasedAt: soldAt ?? undefined });
      await qc.invalidateQueries({ queryKey: ["purchases"] });
      setEmail("");
      setPrice("");
      toast.success("Buyer added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the buyer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div>
        <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
          Buyer &amp; certificate
        </span>
        <span className="block text-[11px] text-muted-foreground">
          Only you and the buyer see these. The buyer gets the card in their account once they sign
          up with this email and confirm it.
        </span>
      </div>
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin text-neon" />
      ) : (
        purchases.length > 0 && (
          <ul className="space-y-1 text-sm">
            {purchases.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-neon">{p.cert_code}</span>
                <span className="break-all">{p.buyer_email}</span>
                {p.price_paid != null && <span className="font-mono">€{p.price_paid}</span>}
                <span className="font-mono text-[11px] text-muted-foreground">
                  {new Date(p.purchased_at).toLocaleDateString("en-GB")} ·{" "}
                  {p.user_id ? "in their account" : "no account yet"}
                </span>
              </li>
            ))}
          </ul>
        )
      )}
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
        <input
          type="email"
          aria-label="Buyer email"
          placeholder="buyer@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="admin-input"
          autoComplete="off"
        />
        <input
          inputMode="decimal"
          aria-label="Price paid"
          placeholder="€ paid (optional)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="admin-input font-mono"
        />
        <button type="button" className="admin-btn" disabled={saving} onClick={add}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Add buyer
        </button>
      </div>
    </div>
  );
}
