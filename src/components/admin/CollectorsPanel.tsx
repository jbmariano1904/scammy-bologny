import { useState } from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/account";
import { useSiteSettings } from "@/lib/siteSettings";
import { collectorLevel, levelFor } from "@/lib/levels";
import { COMMUNITY_BUCKET, communityPhotoUrl } from "@/lib/appraisals";

const LOGO_MAX = 2 * 1024 * 1024;

const collectorsQueryOptions = () =>
  queryOptions({
    queryKey: ["collectors"],
    queryFn: async () => {
      const [p, b] = await Promise.all([
        supabase.from("profiles").select("*").order("collector_number"),
        supabase.from("purchases").select("user_id").not("user_id", "is", null),
      ]);
      if (p.error) throw p.error;
      const owned = new Map<string, number>();
      for (const r of b.data ?? [])
        if (r.user_id) owned.set(r.user_id, (owned.get(r.user_id) ?? 0) + 1);
      return (p.data as Profile[]).map((profile) => ({
        profile,
        cards: owned.get(profile.user_id) ?? 0,
      }));
    },
  });

/**
 * Every collector card, for the shop: the level (automatic from purchases, or one given by hand).
 * Only admins see this tab; the database only lets admins change these fields.
 */
export function CollectorsPanel() {
  const { data: rows } = useSuspenseQuery(collectorsQueryOptions());
  if (rows.length === 0)
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">No collector cards yet.</p>
    );
  return (
    <ul className="space-y-3">
      {rows.map(({ profile, cards }) => (
        <CollectorRow key={profile.user_id} profile={profile} cards={cards} />
      ))}
    </ul>
  );
}

function CollectorRow({ profile, cards }: { profile: Profile; cards: number }) {
  const qc = useQueryClient();
  const { levels } = useSiteSettings();
  const [busy, setBusy] = useState(false);
  const auto = levelFor(levels, cards).current.name;
  const shown = collectorLevel(levels, cards, profile.level_override);
  const missing = profile.level_override && !shown.byHand;

  const setLevel = async (value: string) => {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("set_profile_level", {
        p_user: profile.user_id,
        p_level: value,
      });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["collectors"] });
      await qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success(value ? `Level set to ${value}` : "Back to automatic");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the level.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="surface-glass flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg p-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-all">@{profile.handle}</p>
        <p className="font-mono text-[11px] text-muted-foreground">
          No. {String(profile.collector_number).padStart(4, "0")} · {cards} card
          {cards === 1 ? "" : "s"} bought · vault {profile.vault_public ? "public" : "private"}
        </p>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        Level
        <select
          aria-label={`Level of @${profile.handle}`}
          className="admin-input py-1"
          disabled={busy}
          value={shown.byHand ? (profile.level_override ?? "") : ""}
          onChange={(e) => setLevel(e.target.value)}
        >
          <option value="">Automatic ({auto})</option>
          {levels.map((l) => (
            <option key={l.name} value={l.name}>
              {l.name}
              {l.manual ? " · by hand only" : ""}
            </option>
          ))}
        </select>
      </label>
      <LogoField profile={profile} />
      {missing && (
        <p className="w-full font-mono text-[11px] text-neon">
          The level &quot;{profile.level_override}&quot; no longer exists, so the automatic one
          shows.
        </p>
      )}
    </li>
  );
}

/** The logo in the middle of the card: PNG, 2 MB at most. Admins only (as is this whole tab). */
function LogoField({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const save = async (path: string | null) => {
    const { error } = await supabase.rpc("set_profile_logo", {
      p_user: profile.user_id,
      p_path: path as string,
    });
    if (error) throw error;
    if (profile.center_logo)
      await supabase.storage.from(COMMUNITY_BUCKET).remove([profile.center_logo]);
    await qc.invalidateQueries({ queryKey: ["collectors"] });
    await qc.invalidateQueries({ queryKey: ["profile"] });
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "image/png") return toast.error("PNG only.");
    if (file.size > LOGO_MAX) return toast.error("2 MB at most.");
    setBusy(true);
    const path = `collector-logos/${profile.user_id}-${crypto.randomUUID().slice(0, 8)}.png`;
    try {
      const { error } = await supabase.storage
        .from(COMMUNITY_BUCKET)
        .upload(path, file, { contentType: "image/png", upsert: false });
      if (error) throw error;
      await save(path);
      toast.success("Logo on the card");
    } catch (e) {
      await supabase.storage.from(COMMUNITY_BUCKET).remove([path]);
      toast.error(e instanceof Error ? e.message : "Couldn't upload the logo.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded border border-border bg-black">
        <img
          src={
            profile.center_logo
              ? communityPhotoUrl(profile.center_logo)
              : "/brand/scammy-mark-outline.png"
          }
          alt=""
          className="h-full w-full object-contain"
        />
      </span>
      <label className="cursor-pointer rounded border border-border px-2 py-1 hover:border-[var(--neon)] hover:text-neon">
        {busy ? "Uploading…" : profile.center_logo ? "Replace logo" : "Logo (PNG, 2 MB)"}
        <input
          type="file"
          accept="image/png"
          className="sr-only"
          disabled={busy}
          aria-label={`Logo for @${profile.handle}`}
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {profile.center_logo && (
        <button
          type="button"
          disabled={busy}
          className="rounded border border-border px-2 py-1 hover:border-destructive hover:text-destructive"
          onClick={async () => {
            setBusy(true);
            try {
              await save(null);
              toast.success("Back to the emblem");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Couldn't remove it.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Remove logo
        </button>
      )}
    </div>
  );
}
