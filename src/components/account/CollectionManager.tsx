import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { badgeToneClasses } from "@/lib/cards";
import { CardCropper } from "@/components/account/CardCropper";
import { OriginBadge } from "@/components/vault/OriginBadge";
import {
  COLLECTION_MAX,
  STATUS_LABEL,
  addCollectionCard,
  deleteCollectionCard,
  dismissRejection,
  myRejectionsQueryOptions,
  fieldsProblem,
  moveCollectionCard,
  photoProblem,
  updateCollectionCard,
  type CardFields,
  type CollectionCardView,
  type RejectionNotice,
} from "@/lib/collection";

/**
 * "From my collection" in /account/vault: add, edit, delete and reorder the cards a collector
 * owns but didn't buy from us. They're never certified by the shop.
 */
export function CollectionManager({
  userId,
  cards,
  vaultPublic,
}: {
  userId: string;
  cards: CollectionCardView[];
  vaultPublic: boolean;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<CollectionCardView | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["collection"] });
  const full = cards.length >= COLLECTION_MAX;

  const run = async (what: () => Promise<void>) => {
    setError(null);
    try {
      await what();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  return (
    <section className="card-fiche collection-manager">
      <div className="sec">
        <div className="eyeb">
          <i />
          <span>From my collection</span>
        </div>
        <h2>Cards from your own collection</h2>
        <p className="note">
          Cards you own but didn&apos;t buy from us. They sit in your vault next to your shop cards,
          always marked &quot;From my collection&quot; — we haven&apos;t seen them, so they never
          get a certificate.{" "}
          {vaultPublic
            ? "Your vault is public: each card shows there once we've reviewed it."
            : "Your vault is private, so only you see them."}
        </p>
        <div className="collection-head">
          <span className="font-mono collection-count">
            {cards.length} of {COLLECTION_MAX}
          </span>
          {editing === null && (
            <button type="button" className="buy" disabled={full} onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" /> Add a card from my collection
            </button>
          )}
        </div>
        <RejectionNotices userId={userId} />

        {full && editing === null && (
          <p className="note">
            That&apos;s 50 — the most a vault holds. Delete one to add another.
          </p>
        )}
        {error && (
          <p role="alert" className="offer-error">
            {error}
          </p>
        )}

        {editing !== null && (
          <CardForm
            userId={userId}
            existing={editing === "new" ? null : editing}
            nextSort={cards.length ? Math.max(...cards.map((c) => c.sort)) + 1 : 0}
            onDone={async () => {
              setEditing(null);
              await refresh();
            }}
            onCancel={() => setEditing(null)}
          />
        )}

        {cards.length > 0 && (
          <ul className="collection-list">
            {cards.map((c, i) => (
              <CollectionRow
                key={c.id}
                card={c}
                first={i === 0}
                last={i === cards.length - 1}
                onMove={(by) => run(() => moveCollectionCard(cards, c.id, by))}
                onEdit={() => setEditing(c)}
                onDelete={() => run(() => deleteCollectionCard(c))}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function CollectionRow({
  card,
  first,
  last,
  onMove,
  onEdit,
  onDelete,
}: {
  card: CollectionCardView;
  first: boolean;
  last: boolean;
  onMove: (by: -1 | 1) => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <li className="collection-row">
      <span className="collection-thumb">
        {card.frontUrl ? <img src={card.frontUrl} alt="" loading="lazy" /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <p className="collection-name">{card.name}</p>
        <p className="font-mono collection-meta">
          {[card.card_number, card.collection].filter(Boolean).join(" · ") || "—"}
        </p>
        <p className={`collection-status ${card.status}`}>
          <OriginBadge kind="collection" />
          <span>{STATUS_LABEL[card.status]}</span>
        </p>
      </div>
      <div className="collection-acts">
        {confirming ? (
          <>
            <span className="note">Delete it and its photos?</span>
            <button
              type="button"
              className="act danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onDelete();
                setBusy(false);
                setConfirming(false);
              }}
            >
              {busy ? "Deleting…" : "Yes, delete"}
            </button>
            <button type="button" className="act" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="icon-act"
              aria-label={`Move ${card.name} up`}
              disabled={first}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="icon-act"
              aria-label={`Move ${card.name} down`}
              disabled={last}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button type="button" className="act" onClick={onEdit}>
              Edit
            </button>
            <button type="button" className="act" onClick={() => setConfirming(true)}>
              Delete
            </button>
          </>
        )}
      </div>
    </li>
  );
}

type Slot = { file: File | null; blob: Blob | null; preview: string | null };
const empty: Slot = { file: null, blob: null, preview: null };

function CardForm({
  userId,
  existing,
  nextSort,
  onDone,
  onCancel,
}: {
  userId: string;
  existing: CollectionCardView | null;
  nextSort: number;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [fields, setFields] = useState<CardFields>({
    name: existing?.name ?? "",
    card_number: existing?.card_number ?? "",
    collection: existing?.collection ?? "",
  });
  const [front, setFront] = useState<Slot>(empty);
  const [back, setBack] = useState<Slot>(empty);
  const [removeBack, setRemoveBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const problem = fieldsProblem(fields);
    if (problem) return setError(problem);
    if (!existing && !front.blob) return setError("Add the photo of the front and crop it.");
    if (front.file && !front.blob) return setError("Finish cropping the front first.");
    if (back.file && !back.blob) return setError("Finish cropping the back first.");
    setBusy(true);
    try {
      if (existing)
        await updateCollectionCard(existing, fields, front.blob, removeBack ? "remove" : back.blob);
      else await addCollectionCard(userId, fields, front.blob!, back.blob, nextSort);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the card.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="offer-form collection-form" noValidate>
      <p className="display-font collection-form-title">
        {existing ? "Edit this card" : "Add a card from your collection"}
      </p>
      <PhotoSlot
        label="Front photo"
        required
        slot={front}
        setSlot={setFront}
        current={existing?.frontUrl ?? null}
      />
      <PhotoSlot
        label="Back photo (optional)"
        slot={back}
        setSlot={(s) => {
          setBack(s);
          if (s.blob) setRemoveBack(false);
        }}
        current={removeBack ? null : (existing?.backUrl ?? null)}
        onRemoveCurrent={existing?.back_path ? () => setRemoveBack(true) : undefined}
      />
      <label className="field">
        <span className="micro font-mono">Card name</span>
        <input
          value={fields.name}
          maxLength={120}
          required
          placeholder="Player, set, parallel"
          onChange={(e) => setFields({ ...fields, name: e.target.value })}
        />
      </label>
      <label className="field">
        <span className="micro font-mono">Numbering (optional)</span>
        <input
          value={fields.card_number}
          maxLength={30}
          placeholder="e.g. 07/25"
          onChange={(e) => setFields({ ...fields, card_number: e.target.value })}
        />
      </label>
      <label className="field">
        <span className="micro font-mono">Collection or set (optional)</span>
        <input
          value={fields.collection}
          maxLength={120}
          placeholder="e.g. 24/25 Topps Chrome"
          onChange={(e) => setFields({ ...fields, collection: e.target.value })}
        />
      </label>
      <p className="note">
        Your photos stay private. They only go on your public vault if your vault is public and we
        approve the card. You can delete them any time.
      </p>
      {error && (
        <p role="alert" className="offer-error">
          {error}
        </p>
      )}
      <div className="acts">
        <button type="submit" className="buy" disabled={busy}>
          {busy ? "Saving…" : existing ? "Save changes" : "Add to my vault"}
        </button>
        <button type="button" className="act" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function PhotoSlot({
  label,
  required,
  slot,
  setSlot,
  current,
  onRemoveCurrent,
}: {
  label: string;
  required?: boolean;
  slot: Slot;
  setSlot: (s: Slot) => void;
  current: string | null;
  onRemoveCurrent?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const shown = slot.preview ?? current;
  return (
    <div className="field">
      <span className="micro font-mono">{label}</span>
      {slot.file && !slot.blob ? (
        <CardCropper
          file={slot.file}
          onDone={(blob) => setSlot({ file: slot.file, blob, preview: URL.createObjectURL(blob) })}
          onCancel={() => setSlot(empty)}
        />
      ) : (
        <div className="photo-slot">
          {shown && <img src={shown} alt="" className="photo-slot-preview" />}
          <div className="photo-slot-acts">
            <label className="act">
              {shown ? "Replace photo" : "Choose a photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-required={required}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const problem = photoProblem(file);
                  setError(problem);
                  if (!problem) setSlot({ file, blob: null, preview: null });
                }}
              />
            </label>
            {!slot.blob && current && onRemoveCurrent && (
              <button type="button" className="act" onClick={onRemoveCurrent}>
                Remove the back
              </button>
            )}
            {slot.blob && (
              <button type="button" className="act" onClick={() => setSlot(empty)}>
                Undo
              </button>
            )}
          </div>
          <span className="note">JPG, PNG or WebP, 8 MB at most. You&apos;ll crop it next.</span>
          {error && <span className="note bad">{error}</span>}
        </div>
      )}
    </div>
  );
}

/**
 * A light notice for each card we didn't accept (it's already gone, photos and all): the card's
 * name and our note, until the collector closes it. No photos.
 */
function RejectionNotices({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const { data: notices = [] } = useQuery(myRejectionsQueryOptions(userId));
  const [closing, setClosing] = useState<string | null>(null);
  if (notices.length === 0) return null;
  const close = async (n: RejectionNotice) => {
    setClosing(n.id);
    try {
      await dismissRejection(n.id);
      await qc.invalidateQueries({ queryKey: ["collection", "rejections"] });
    } finally {
      setClosing(null);
    }
  };
  return (
    <ul className="rejection-notices" aria-label="Cards we didn't accept">
      {notices.map((n) => (
        <li key={n.id} className={`surface-glass rejection-notice ${badgeToneClasses.common}`}>
          <p>
            <strong>{n.card_name}</strong> wasn&apos;t accepted on your public vault and was
            removed.{n.note ? ` ${n.note}` : ""}
          </p>
          <button
            type="button"
            className="rejection-close"
            aria-label={`Close the notice about ${n.card_name}`}
            disabled={closing === n.id}
            onClick={() => close(n)}
          >
            <X className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
