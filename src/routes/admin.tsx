import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  LogOut,
  ExternalLink,
  X,
  GripVertical,
  Search,
  Check,
  CheckCircle2,
  EyeOff,
  RotateCcw,
  BarChart3,
  MessageSquare,
  LayoutGrid,
  Vault,
  Lock,
  FileText,
  Inbox,
  ScanLine,
  Send,
  Gem,
  Trophy,
  Ticket,
  IdCard,
  Layers,
  Timer,
  Users,
} from "lucide-react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { PageShell } from "@/components/PageShell";
import { ImageUploader } from "@/components/ImageUploader";
import { adminHaystack, matchesAll, queryWords } from "@/lib/cardSearch";
import { reorderUpdates, siteOrder } from "@/lib/reorder";
import { vaultCardNeedsScan } from "@/components/vault/vaultCards";
import { FocalPointEditor } from "@/components/admin/FocalPointEditor";
import { PriceCompsEditor } from "@/components/admin/PriceCompsEditor";
import { MarkSoldModal } from "@/components/admin/MarkSoldModal";
import { CardPurchases } from "@/components/admin/CardPurchases";
import { addPurchase } from "@/lib/purchases";
import { PlayersPanel } from "@/components/admin/PlayersPanel";
import { fromLocalInput, isLocked, toLocalInput } from "@/lib/drops";
import { alertKeyLabel, alertMatches, fetchCardAlerts, type CardAlertRow } from "@/lib/alerts";
import { AdminModal } from "@/components/admin/AdminModal";
import { SITE_URL } from "@/lib/site";
import { extractAccentColor } from "@/lib/extractAccentColor";
import { CARD_FORMATS, cardFormatSpec, type CardFormat } from "@/lib/cardFormats";
import { BoxPreview } from "@/components/card/BoxArt";
import { generateWalletImage, refreshSavedPasses, walletSources } from "@/lib/walletImage";
import { canHaveModel, generateCardModel, modelSources } from "@/lib/cardModel";
import { boxChase, boxMark } from "@/lib/boxArt";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndClear } from "@/lib/account";
import { useAuth } from "@/hooks/useAuth";
import {
  displayTitle,
  type Card,
  type CardCategory,
  type CardStatus,
  cardsQueryOptions,
  cleanPriceComps,
  resolveImage,
} from "@/lib/cards";
import {
  BOX_CONDITIONS,
  BOX_TAGS,
  CARD_TAGS,
  CARD_TYPES,
  CATEGORIES,
  COLLECTIONS,
  GRADING_COMPANIES,
  MANUAL_CONDITIONS,
  MYSTERY_PACK_TAGS,
  PATCH_TYPES,
  SUBCATEGORIES,
  categoryKind,
  categoryLabel,
} from "@/lib/card-options";

import { AnalyticsPanel } from "@/components/admin/AnalyticsPanel";
import { TestimonialsPanel } from "@/components/admin/TestimonialsPanel";
import { SiteContentPanel } from "@/components/admin/SiteContentPanel";
import { ThumbnailsTool } from "@/components/admin/ThumbnailsTool";
import { MessagesPanel } from "@/components/admin/MessagesPanel";
import { unreadContactCountQueryOptions } from "@/lib/contactMessages";
import { RequestsPanel } from "@/components/admin/RequestsPanel";
import { AppraisalsPanel } from "@/components/admin/AppraisalsPanel";
import { PullPanel } from "@/components/admin/PullPanel";
import { BreaksPanel } from "@/components/admin/BreaksPanel";
import { CollectorsPanel } from "@/components/admin/CollectorsPanel";
import { CollectionsPanel } from "@/components/admin/CollectionsPanel";
import { pendingCollectionCountQueryOptions } from "@/lib/collection";
import { unreadRequestsCountQueryOptions } from "@/lib/requests";
import { analyticsQueryOptions } from "@/lib/admin-stats";
import { testimonialsQueryOptions } from "@/lib/testimonials";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

// Pedido 32: the card list's search, in the URL so it survives a refresh.
const adminSearch = z.object({ q: fallback(z.string().optional(), undefined) });

export const Route = createFileRoute("/admin")({
  validateSearch: zodValidator(adminSearch),
  loader: ({ context: { queryClient } }) => {
    void queryClient.ensureQueryData(testimonialsQueryOptions());
    void queryClient.ensureQueryData(analyticsQueryOptions());
    void queryClient.ensureQueryData(siteSettingsQueryOptions());
    return queryClient.ensureQueryData(cardsQueryOptions());
  },
  head: () => ({
    meta: [{ title: "Admin | Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <PageShell>
        <div className="px-6 py-32 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-neon" />
        </div>
      </PageShell>
    );
  }

  if (!user) return null;

  if (!isAdmin) {
    return (
      <PageShell>
        <div className="mx-auto max-w-xl px-6 py-32 text-center">
          <h1 className="display-font text-[clamp(22px,2.8vw,34px)] font-extrabold uppercase tracking-[-0.035em] text-foreground">
            Not authorized
          </h1>
          <p className="mt-3 text-muted-foreground">
            Your account doesn't have admin access. Looking for your cards?{" "}
            <Link to="/account" className="text-neon">
              Go to your account
            </Link>
            .
          </p>
          <button
            onClick={async () => {
              await signOutAndClear();
              navigate({ to: "/auth" });
            }}
            className="admin-btn-ghost mt-6"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </PageShell>
    );
  }

  return <AdminDashboard email={user.email ?? ""} />;
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type CardForm = Omit<Card, "id"> & { id?: string };

const emptyForm: CardForm = {
  slug: "",
  title: "",
  player: "",
  team: "",
  category: "benfica",
  subcategory: "",
  rarity: null,
  condition: null,
  tags: [],
  patch_type: null,
  is_graded: false,
  grading_company: null,
  grade_value: null,
  certification_number: null,
  is_hand_signed: false,
  is_numbered: false,
  players: [],
  teams: [],
  competitions: [],
  card_type: null,
  card_type_other: null,
  is_rookie: false,
  is_autograph_or_hit: false,
  is_case_hit: false,
  odds_auto: null,
  odds_numbered: null,
  odds_hits: null,
  box_lid_image: null,
  box_front_image: null,
  box_pack_image: null,
  wallet_image_url: null,
  model_url: null,
  guaranteed_value: null,
  price: 0,
  image_url: "",
  extra_images: [],
  card_number: "",
  collection: "",
  vinted_url: "",
  description: "",
  featured: false,
  is_new: false,
  sort_order: 0,
  recommendation_score: 0,
  status: "available",
  sold_at: null,
  available_quantity: null,
  in_vault: false,
  vault_order: null,
  scan_front_url: null,
  scan_back_url: null,
  vault_emblem_url: null,
  is_nfs: false,
  dive_enabled: false,
  focal_points: [],
  accent_mode: "auto",
  accent_color: null,
  accent_intensity: 100,
  orientation: "portrait",
  card_format: "raw",
  price_comps: [],
  offers_enabled: true,
  drop_at: null,
  drop_name: null,
};

function AdminDashboard({ email }: { email: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: cards } = useSuspenseQuery(cardsQueryOptions());
  const [editing, setEditing] = useState<CardForm | null>(null);
  const [filter, setFilter] = useState<"all" | CardCategory>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | CardStatus>("available");
  const [tab, setTab] = useState<
    | "cards"
    | "analytics"
    | "players"
    | "testimonials"
    | "messages"
    | "requests"
    | "appraisals"
    | "pull"
    | "breaks"
    | "collectors"
    | "collections"
    | "content"
  >("cards");
  // Not suspense: the dashboard shouldn't wait on the badge, and a failed count just hides it.
  const { data: unreadMessages = 0 } = useQuery(unreadContactCountQueryOptions());
  // The table may not exist yet (migration not applied): a failed count just hides the badge.
  const { data: unreadRequests = 0 } = useQuery(unreadRequestsCountQueryOptions());
  const { data: pendingCollection = 0 } = useQuery(pendingCollectionCountQueryOptions());

  // Pedido 32: the search, in the URL (?q=) so saving, closing the editor or a refresh keep it.
  const q = Route.useSearch().q ?? "";
  const setQ = (value: string) =>
    navigate({ to: "/admin", search: { q: value || undefined }, replace: true });
  const searchRef = useRef<HTMLInputElement>(null);
  const words = useMemo(() => queryWords(q), [q]);
  const searching = words.length > 0;
  const haystacks = useMemo(() => new Map(cards.map((c) => [c.id, adminHaystack(c)])), [cards]);
  const matches = (c: Card) => !searching || matchesAll(haystacks.get(c.id) ?? "", words);

  const inFilters = useMemo(() => {
    let list = cards;
    if (filter !== "all") list = list.filter((c) => c.category === filter);
    if (statusFilter !== "all") list = list.filter((c) => c.status === statusFilter);
    return list;
  }, [cards, filter, statusFilter]);
  const filtered = useMemo(
    () => (searching ? inFilters.filter(matches) : inFilters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inFilters, searching, words, haystacks],
  );
  /** Matches anywhere, whatever the category and status filters say. */
  const allMatches = useMemo(
    () => (searching ? cards.filter(matches).length : cards.length),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, searching, words, haystacks],
  );

  // "/" jumps to the search unless typing somewhere else; the editor and modals keep their keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || tab !== "cards" || editing) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, editing]);

  const counts = useMemo(
    () => ({
      available: cards.filter((c) => c.status === "available").length,
      sold: cards.filter((c) => c.status === "sold").length,
      hidden: cards.filter((c) => c.status === "hidden").length,
    }),
    [cards],
  );

  // Pedido 15: after a new card is saved, the people who asked to hear about cards like it.
  const [alertHits, setAlertHits] = useState<{ title: string; rows: CardAlertRow[] } | null>(null);

  const upsertMutation = useMutation({
    mutationFn: async (form: CardForm) => {
      // The ambient accent color for TCG cards is extracted here, on save, so the public card
      // page never writes to the database — cards stays admin-only. If extraction fails (bad
      // URL, CORS), we keep whatever was stored rather than wiping it.
      let accentColor = form.accent_color;
      let accentMode = form.accent_mode;
      if (form.category === "tcg" && form.accent_mode === "auto" && form.image_url.trim()) {
        // A slab samples only the card window (artRegion); without a usable one we don't guess,
        // the card goes to manual and keeps whatever color it had.
        const region = cardFormatSpec(form.card_format).artRegion;
        const extracted = await extractAccentColor(resolveImage(form.image_url), region);
        if (extracted) accentColor = extracted;
        else if (form.card_format === "slab") {
          accentMode = "manual";
          toast.warning("Couldn't read the color inside the slab — ambient color set to Manual.");
        }
      }

      const payload = {
        ...form,
        accent_color: accentColor,
        accent_mode: accentMode,
        slug: form.slug || slugify(form.title),
        tags: Array.from(new Set((form.tags ?? []).filter(Boolean))),
        patch_type: form.tags?.includes("Patch") ? form.patch_type || "Unknown" : null,
        grading_company: form.is_graded ? form.grading_company?.trim() || null : null,
        grade_value: form.is_graded ? form.grade_value?.trim() || null : null,
        certification_number: form.is_graded ? form.certification_number?.trim() || null : null,
        players: (form.players ?? []).map((v) => v.trim()).filter(Boolean),
        teams: (form.teams ?? []).map((v) => v.trim()).filter(Boolean),
        competitions: (form.competitions ?? []).map((v) => v.trim()).filter(Boolean),
        card_type: form.card_type?.trim() || null,
        card_type_other: form.card_type === "Other" ? form.card_type_other?.trim() || null : null,
        vinted_url: form.vinted_url?.trim() || null,
        card_number: form.card_number?.trim() || null,
        collection: form.collection?.trim() || null,
        extra_images: (form.extra_images ?? []).filter((u) => u && u.trim() !== ""),
        price: Number(form.price) || 0,
        sort_order: Number(form.sort_order) || 0,
        in_vault: !!form.in_vault,
        scan_front_url: form.scan_front_url?.trim() || null,
        scan_back_url: form.scan_back_url?.trim() || null,
        vault_order:
          form.in_vault && form.vault_order != null && String(form.vault_order) !== ""
            ? Number(form.vault_order)
            : null,
        vault_emblem_url: form.vault_emblem_url?.trim() || null,
        is_nfs: !!form.is_nfs,
        offers_enabled: form.offers_enabled !== false,
        available_quantity:
          form.available_quantity != null && Number(form.available_quantity) > 0
            ? Number(form.available_quantity)
            : null,
        price_comps: cleanPriceComps(form.price_comps),
        drop_at: form.drop_at || null,
        drop_name: form.drop_at ? form.drop_name?.trim() || null : null,
      };
      const droppedComps = (form.price_comps ?? []).length - payload.price_comps.length;
      if (droppedComps > 0) {
        toast.warning(
          `${droppedComps} comparable sale${droppedComps === 1 ? "" : "s"} left out: each needs a date, a description and a price.`,
        );
      }
      // Empty is the column default, so a card that never had comps doesn't send the field —
      // saves keep working before the price_comps migration is applied.
      const storedComps = cards.find((c) => c.id === form.id)?.price_comps ?? [];
      if (payload.price_comps.length === 0 && storedComps.length === 0) {
        delete (payload as Partial<typeof payload>).price_comps;
      }
      // Portrait is the column default, so a portrait card that was already portrait doesn't
      // send it — saves keep working before the orientation migration is applied.
      const storedOrientation = cards.find((c) => c.id === form.id)?.orientation ?? "portrait";
      if (form.orientation === "portrait" && storedOrientation === "portrait") {
        delete (payload as Partial<typeof payload>).orientation;
      }
      // Same for the format: raw is the column default, so saves work before that migration too.
      const storedFormat = cards.find((c) => c.id === form.id)?.card_format ?? "raw";
      if (form.card_format === "raw" && storedFormat === "raw") {
        delete (payload as Partial<typeof payload>).card_format;
      }
      // Wallet image (Pedido 23): made again when the photo or the back changes. The stored one
      // is cleared first, so if making the new one fails the pass never shows the old photo.
      const stored = cards.find((c) => c.id === form.id);
      const photosChanged = !stored || walletSources(stored) !== walletSources(payload);
      delete (payload as Partial<typeof payload>).wallet_image_url;
      if (stored && photosChanged && stored.wallet_image_url)
        (payload as Partial<Card>).wallet_image_url = null;
      // 3D model (Pedido 24): same rule, from the vault's photos, the format and the orientation.
      const modelChanged = !stored || modelSources(stored) !== modelSources(payload);
      delete (payload as Partial<typeof payload>).model_url;
      if (stored && modelChanged && stored.model_url) (payload as Partial<Card>).model_url = null;
      let savedId = form.id;
      if (form.id) {
        const { error } = await supabase
          .from("cards")
          .update(payload as never)
          .eq("id", form.id);
        if (error) throw error;
      } else {
        const { id: _ignore, ...insertPayload } = payload;
        void _ignore;
        const { data: inserted, error } = await supabase
          .from("cards")
          .insert(insertPayload as never)
          .select("id")
          .single();
        if (error) throw error;
        savedId = inserted.id;
      }
      if (savedId && photosChanged && payload.image_url)
        await walletImageOrWarn({ ...payload, id: savedId });
      if (savedId && modelChanged && canHaveModel(payload))
        await cardModelOrWarn({ ...payload, id: savedId });
    },
    onSuccess: (_data, form) => {
      qc.invalidateQueries({ queryKey: ["cards"] });
      toast.success(editing?.id ? "Card updated" : "Card created");
      setEditing(null);
      // Only for new cards for sale. Nothing is sent: the emails are shown to copy by hand.
      if (!form.id && form.status === "available" && !form.is_nfs) {
        fetchCardAlerts()
          .then((all) => {
            const rows = all.filter((a) => alertMatches(a, form as Card));
            if (rows.length) setAlertHits({ title: displayTitle(form.title), rows });
          })
          .catch(() => {});
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cards").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cards"] });
      toast.success("Card deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CardStatus }) => {
      const payload: { status: CardStatus; sold_at: string | null } = {
        status,
        sold_at: status === "sold" ? new Date().toISOString() : null,
      };
      const { error } = await supabase.from("cards").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["cards"] });
      const msg =
        vars.status === "sold"
          ? "Marked as sold 🎉"
          : vars.status === "hidden"
            ? "Hidden from site"
            : "Restored to available";
      toast.success(msg);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Drops: several cards marked for the same moment in one go (or cleared).
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDropAt, setBulkDropAt] = useState("");
  const [bulkDropName, setBulkDropName] = useState("");
  const dropMutation = useMutation({
    mutationFn: async (drop: { drop_at: string | null; drop_name: string | null }) => {
      const { error } = await supabase
        .from("cards")
        .update(drop)
        .in("id", [...selected]);
      if (error) throw error;
    },
    onSuccess: (_data, drop) => {
      qc.invalidateQueries({ queryKey: ["cards"] });
      toast.success(
        drop.drop_at
          ? `${selected.size} card${selected.size === 1 ? "" : "s"} locked until the drop`
          : "Drop cleared",
      );
      setSelected(new Set());
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Pedido 16: marking sold asks (optionally) who bought it.
  const [markingSold, setMarkingSold] = useState<Card | null>(null);

  const reorderMutation = useMutation({
    mutationFn: async (updates: { id: string; sort_order: number }[]) => {
      const results = await Promise.all(
        updates.map((u) =>
          supabase.from("cards").update({ sort_order: u.sort_order }).eq("id", u.id),
        ),
      );
      // Each update reports its own error: without this a failed reorder looked like a success.
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
    },
    // Whatever went through or not, show what the database really has.
    onSettled: () => qc.invalidateQueries({ queryKey: ["cards"] }),
    onError: (e: Error) => toast.error(`Reorder failed: ${e.message}`),
  });

  const priceMutation = useMutation({
    mutationFn: async ({ id, price }: { id: string; price: number }) => {
      const { error } = await supabase.from("cards").update({ price }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cards"] });
      toast.success("Price updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    // Rewriting sort_order over a search's few cards would scramble the catalogue's order.
    if (searching) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    // The cards on show swap the places they already hold in the whole catalogue; the ones the
    // category or status filter hides keep theirs.
    const updates = reorderUpdates(
      cards as (Card & { created_at?: string })[],
      filtered.map((c) => c.id),
      String(active.id),
      String(over.id),
    );
    if (!updates.length) return;
    // Optimistic update
    qc.setQueryData<Card[]>(["cards"], (prev) => {
      if (!prev) return prev;
      const map = new Map(updates.map((u) => [u.id, u.sort_order]));
      return siteOrder(
        (prev as (Card & { created_at?: string })[]).map((c) =>
          map.has(c.id) ? { ...c, sort_order: map.get(c.id)! } : c,
        ),
      );
    });
    reorderMutation.mutate(updates);
  };

  const handleSignOut = async () => {
    await signOutAndClear();
    navigate({ to: "/" });
  };

  return (
    <PageShell>
      <section className="px-4 md:px-6 py-12">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <div className="mb-[14px] flex items-center gap-[11px]">
                <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
                <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">Admin</span>
              </div>
              <h1 className="display-font text-[clamp(32px,5vw,64px)] font-extrabold uppercase leading-[0.95] tracking-[-0.045em] text-foreground">
                Mission Control
              </h1>
              <p className="font-mono mt-3 text-[10px] uppercase tracking-[0.2em] text-[#5f5657]">
                Signed in as <span className="text-[#968c8d]">{email}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {tab === "cards" && (
                <button onClick={() => setEditing({ ...emptyForm })} className="admin-btn">
                  <Plus className="h-4 w-4" /> New card
                </button>
              )}
              <Link to="/admin/table" className="admin-btn-ghost">
                <ScanLine className="h-4 w-4" /> Table mode
              </Link>
              <button onClick={handleSignOut} className="admin-btn-ghost">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>

          {alertHits && <AlertHits hits={alertHits} onClose={() => setAlertHits(null)} />}
          {markingSold && (
            <MarkSoldModal
              card={markingSold}
              onCancel={() => setMarkingSold(null)}
              onConfirm={async ({ email, price }) => {
                await statusMutation.mutateAsync({ id: markingSold.id, status: "sold" });
                if (email.trim()) {
                  await addPurchase({ cardId: markingSold.id, email, price });
                  qc.invalidateQueries({ queryKey: ["purchases"] });
                  toast.success("Buyer saved — certificate created");
                  if (markingSold.image_url) {
                    await walletImageOrWarn(markingSold);
                    qc.invalidateQueries({ queryKey: ["cards"] });
                  }
                }
                setMarkingSold(null);
              }}
            />
          )}

          {/* Tabs */}
          <div className="admin-tabs mb-8">
            <TabBtn active={tab === "cards"} onClick={() => setTab("cards")} icon={LayoutGrid}>
              Cards
            </TabBtn>
            <TabBtn
              active={tab === "analytics"}
              onClick={() => setTab("analytics")}
              icon={BarChart3}
            >
              Analytics
            </TabBtn>
            <TabBtn active={tab === "players"} onClick={() => setTab("players")} icon={Users}>
              Players
            </TabBtn>
            <TabBtn
              active={tab === "testimonials"}
              onClick={() => setTab("testimonials")}
              icon={MessageSquare}
            >
              Testimonials
            </TabBtn>
            <TabBtn active={tab === "messages"} onClick={() => setTab("messages")} icon={Inbox}>
              Messages
              {unreadMessages > 0 && (
                <span
                  className="font-mono ml-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--neon)] px-1.5 py-0.5 text-[9px] tracking-normal text-white shadow-[0_0_10px_rgba(255,45,26,0.6)]"
                  aria-label={`${unreadMessages} unread`}
                >
                  {unreadMessages}
                </span>
              )}
            </TabBtn>
            <TabBtn active={tab === "requests"} onClick={() => setTab("requests")} icon={Send}>
              Requests
              {unreadRequests > 0 && (
                <span
                  className="font-mono ml-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--neon)] px-1.5 py-0.5 text-[9px] tracking-normal text-white shadow-[0_0_10px_rgba(255,45,26,0.6)]"
                  aria-label={`${unreadRequests} unread`}
                >
                  {unreadRequests}
                </span>
              )}
            </TabBtn>
            <TabBtn active={tab === "appraisals"} onClick={() => setTab("appraisals")} icon={Gem}>
              Appraisals
            </TabBtn>
            <TabBtn active={tab === "pull"} onClick={() => setTab("pull")} icon={Trophy}>
              Pull of the week
            </TabBtn>
            <TabBtn active={tab === "breaks"} onClick={() => setTab("breaks")} icon={Ticket}>
              Breaks
            </TabBtn>
            <TabBtn
              active={tab === "collectors"}
              onClick={() => setTab("collectors")}
              icon={IdCard}
            >
              Collectors
            </TabBtn>
            <TabBtn
              active={tab === "collections"}
              onClick={() => setTab("collections")}
              icon={Layers}
            >
              Collections
              {pendingCollection > 0 && (
                <span
                  className="font-mono ml-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--neon)] px-1.5 py-0.5 text-[9px] tracking-normal text-white shadow-[0_0_10px_rgba(255,45,26,0.6)]"
                  aria-label={`${pendingCollection} pending`}
                >
                  {pendingCollection}
                </span>
              )}
            </TabBtn>
            <TabBtn active={tab === "content"} onClick={() => setTab("content")} icon={FileText}>
              Site content
            </TabBtn>
          </div>

          {tab === "content" && <ThumbnailsTool cards={cards} />}
          {tab === "content" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <SiteContentPanel />
            </Suspense>
          )}

          {tab === "analytics" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <AnalyticsPanel cards={cards} />
            </Suspense>
          )}

          {tab === "players" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <PlayersPanel cards={cards} />
            </Suspense>
          )}

          {tab === "testimonials" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <TestimonialsPanel />
            </Suspense>
          )}

          {tab === "messages" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <MessagesPanel />
            </Suspense>
          )}

          {tab === "requests" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <RequestsPanel cards={cards} />
            </Suspense>
          )}

          {tab === "appraisals" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <AppraisalsPanel />
            </Suspense>
          )}

          {tab === "pull" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <PullPanel />
            </Suspense>
          )}

          {tab === "breaks" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <BreaksPanel />
            </Suspense>
          )}

          {tab === "collectors" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <CollectorsPanel />
            </Suspense>
          )}

          {tab === "collections" && (
            <Suspense
              fallback={
                <div className="py-20 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-neon mx-auto" />
                </div>
              }
            >
              <CollectionsPanel />
            </Suspense>
          )}

          {tab === "cards" && (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="relative w-full md:max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && q) {
                        e.preventDefault();
                        setQ("");
                      }
                    }}
                    placeholder="Search title, player, set, number…"
                    aria-label="Search cards"
                    className="admin-input w-full !pl-9 !pr-9 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {q && (
                    <button
                      type="button"
                      onClick={() => {
                        setQ("");
                        searchRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-neon"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {searching && (
                  <p className="font-mono text-xs text-muted-foreground" data-testid="search-count">
                    {filtered.length} of {inFilters.length}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {(["all", ...CATEGORIES] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                      filter === f
                        ? "border-[#ff2d1a] bg-[rgba(255,45,26,0.12)] text-white"
                        : "border-border hover:border-[var(--neon)] hover:text-neon"
                    }`}
                  >
                    {f === "all" ? "ALL" : categoryLabel(f).toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 mb-6 text-xs">
                {(
                  [
                    { k: "available", label: `Available (${counts.available})` },
                    { k: "sold", label: `Sold (${counts.sold})` },
                    { k: "hidden", label: `Hidden (${counts.hidden})` },
                    { k: "all", label: `All (${cards.length})` },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.k}
                    onClick={() => setStatusFilter(s.k as "all" | CardStatus)}
                    className={`px-3 py-1.5 rounded-md border transition-colors uppercase tracking-wider display-font font-bold ${
                      statusFilter === s.k
                        ? "border-[var(--neon)] text-neon bg-[oklch(0.58_0.24_25/0.08)]"
                        : "border-border text-muted-foreground hover:text-neon hover:border-[var(--neon)]"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {selected.size > 0 && (
                <div className="admin-panel mb-4 flex flex-wrap items-end gap-3 p-4">
                  <p className="mr-2 self-center text-sm">
                    <span className="font-mono text-neon">{selected.size}</span> selected
                  </p>
                  <label className="block">
                    <span className="admin-label">Drop date &amp; time</span>
                    <input
                      type="datetime-local"
                      value={bulkDropAt}
                      onChange={(e) => setBulkDropAt(e.target.value)}
                      className="admin-input"
                    />
                  </label>
                  <label className="block">
                    <span className="admin-label">Drop name (optional)</span>
                    <input
                      value={bulkDropName}
                      onChange={(e) => setBulkDropName(e.target.value)}
                      maxLength={60}
                      placeholder="Drop 001"
                      className="admin-input"
                    />
                  </label>
                  <button
                    type="button"
                    className="admin-btn"
                    disabled={dropMutation.isPending || !fromLocalInput(bulkDropAt)}
                    onClick={() =>
                      dropMutation.mutate({
                        drop_at: fromLocalInput(bulkDropAt),
                        drop_name: bulkDropName.trim() || null,
                      })
                    }
                  >
                    Schedule drop
                  </button>
                  <button
                    type="button"
                    className="admin-btn-ghost"
                    disabled={dropMutation.isPending}
                    onClick={() => dropMutation.mutate({ drop_at: null, drop_name: null })}
                  >
                    Clear drop
                  </button>
                  <button
                    type="button"
                    className="admin-btn-ghost"
                    onClick={() => setSelected(new Set())}
                  >
                    Deselect
                  </button>
                </div>
              )}

              <div className="admin-panel overflow-hidden">
                <div className="overflow-x-auto">
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th className="w-8"></th>
                          <th>Card</th>
                          <th>Status</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Vinted</th>
                          <th className="text-right">Actions</th>
                        </tr>
                      </thead>
                      <SortableContext
                        items={filtered.map((c) => c.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <tbody>
                          {filtered.map((c) => (
                            <SortableRow
                              key={c.id}
                              card={c}
                              dragDisabled={searching}
                              selected={selected.has(c.id)}
                              onToggleSelected={() => {
                                const next = new Set(selected);
                                if (!next.delete(c.id)) next.add(c.id);
                                setSelected(next);
                              }}
                              onEdit={() => setEditing({ ...c })}
                              onDelete={() => {
                                if (
                                  confirm(
                                    `Permanently delete "${c.title}"? Use Hide or Sold instead to keep history.`,
                                  )
                                )
                                  deleteMutation.mutate(c.id);
                              }}
                              onSavePrice={(price: number) =>
                                priceMutation.mutate({ id: c.id, price })
                              }
                              onSetStatus={(status: CardStatus) =>
                                status === "sold"
                                  ? setMarkingSold(c)
                                  : statusMutation.mutate({ id: c.id, status })
                              }
                            />
                          ))}
                        </tbody>
                      </SortableContext>
                    </table>
                  </DndContext>
                </div>
                {filtered.length === 0 && (
                  <p
                    className="border-t border-border px-4 py-12 text-center text-muted-foreground"
                    data-testid="cards-empty"
                  >
                    {!searching ? (
                      <>
                        No cards yet.{" "}
                        <Link to="/" className="text-neon underline">
                          Back home
                        </Link>
                      </>
                    ) : allMatches > 0 ? (
                      <>
                        No matches here — {allMatches} in other filters ·{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setFilter("all");
                            setStatusFilter("all");
                          }}
                          className="text-neon underline"
                        >
                          Show all
                        </button>
                      </>
                    ) : (
                      <>No cards match &ldquo;{q.trim()}&rdquo;</>
                    )}
                  </p>
                )}
                <p className="px-4 py-2 text-[11px] text-muted-foreground border-t border-border">
                  {searching ? (
                    <span className="text-neon" data-testid="reorder-off">
                      Clear the search to reorder
                    </span>
                  ) : (
                    "Tip: drag to reorder"
                  )}{" "}
                  · click price to edit · use status badge to mark sold/hidden
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {editing && (
        <CardEditor
          form={editing}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSubmit={() => upsertMutation.mutate(editing)}
          submitting={upsertMutation.isPending}
        />
      )}
    </PageShell>
  );
}

function CardEditor({
  form,
  onChange,
  onClose,
  onSubmit,
  submitting,
}: {
  form: CardForm;
  onChange: (f: CardForm) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const kind = categoryKind(form.category);
  const isCard = kind === "card";
  const isTcg = form.category === "tcg";
  const isBox = kind === "box";
  const isPack = kind === "pack";
  const itemNoun = isPack ? "pack" : isBox ? "box/case" : "card";
  const imageLabel = isPack ? "Pack image" : isBox ? "Box/Case image" : "Card image";
  const conditionOptions = isBox ? BOX_CONDITIONS : MANUAL_CONDITIONS;

  const [focalEditorOpen, setFocalEditorOpen] = useState(false);
  const set = <K extends keyof CardForm>(k: K, v: CardForm[K]) => onChange({ ...form, [k]: v });
  const toggleTag = (tag: string) => {
    const tags = form.tags ?? [];
    const next = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
    onChange({
      ...form,
      tags: next,
      is_rookie: next.includes("Rookie"),
      is_autograph_or_hit: next.includes("Autograph") || next.includes("Auto on card"),
      is_hand_signed: next.includes("Hand Signed"),
      is_numbered: next.includes("Numbered"),
      is_graded: next.includes("Graded"),
      patch_type: next.includes("Patch") ? form.patch_type || "Unknown" : null,
    });
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.image_url.trim()) {
      toast.error(`Please attach a ${itemNoun} image first.`);
      return;
    }
    onSubmit();
  };

  // Portal to <body>: any ancestor with a transform, filter or backdrop-filter becomes the
  // containing block for `fixed` (so the overlay measured the page, not the screen) and traps
  // z-[60] below the navbar. From <body> the overlay always measures against the viewport.
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 md:pt-6 overflow-y-auto">
      <div className="admin-panel my-8 w-full max-w-2xl">
        <div className="admin-panel-head">
          <h2 className="display-font">{form.id ? `Edit ${itemNoun}` : `New ${itemNoun}`}</h2>
          <button
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(255,255,255,0.11)] text-[#968c8d] transition-colors duration-500 hover:border-[#ff2d1a] hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <Field label="Title" required>
            <input
              required
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className={inputCls}
            />
          </Field>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Slug (URL)" hint="auto from title if empty">
              <input
                value={form.slug}
                onChange={(e) => set("slug", e.target.value)}
                placeholder={form.title ? slugify(form.title) : "auto"}
                className={inputCls}
              />
            </Field>
            <Field label="Sort order">
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => set("sort_order", Number(e.target.value))}
                className={inputCls}
              />
            </Field>
          </div>

          {isCard && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Player">
                  <input
                    value={form.player}
                    onChange={(e) => set("player", e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Team">
                  <input
                    value={form.team}
                    onChange={(e) => set("team", e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Additional players" hint="Use one chip per player">
                  <MultiValueEditor
                    values={form.players ?? []}
                    onChange={(values) => set("players", values)}
                    placeholder="Add player"
                  />
                </Field>
                <Field label="Additional teams/clubs">
                  <MultiValueEditor
                    values={form.teams ?? []}
                    onChange={(values) => set("teams", values)}
                    placeholder="Add club"
                  />
                </Field>
              </div>

              <Field label="Competitions">
                <MultiValueEditor
                  values={form.competitions ?? []}
                  onChange={(values) => set("competitions", values)}
                  placeholder="Add competition"
                />
              </Field>
            </>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Category" required>
              <input
                required
                list="card-categories"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
                placeholder="Type or pick…"
                className={inputCls}
              />
              <datalist id="card-categories">
                {CATEGORIES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </Field>
            <Field label="Subcategory" required>
              <input
                required
                list={`subcat-${form.category}`}
                value={form.subcategory}
                onChange={(e) => set("subcategory", e.target.value)}
                placeholder="Type or pick…"
                className={inputCls}
              />
              <datalist id={`subcat-${form.category}`}>
                {(SUBCATEGORIES[form.category] ?? []).map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </Field>
            <Field label="Price (€)">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={(e) => set("price", Number(e.target.value))}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {!isPack && (
              <Field label="Collection / Set">
                <input
                  list={`coll-${form.category}`}
                  value={form.collection ?? ""}
                  onChange={(e) => set("collection", e.target.value)}
                  placeholder="Type or pick…"
                  className={inputCls}
                />
                <datalist id={`coll-${form.category}`}>
                  {(COLLECTIONS[form.category] ?? []).map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </Field>
            )}
            {!isPack && (
              <Field label="Condition">
                <select
                  value={form.condition ?? ""}
                  onChange={(e) => set("condition", e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Not set</option>
                  {conditionOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {isCard && (
              <Field label="Card number" hint='e.g. "12/250" or "RC-04"'>
                <input
                  value={form.card_number ?? ""}
                  onChange={(e) => set("card_number", e.target.value)}
                  placeholder="—"
                  className={inputCls}
                />
              </Field>
            )}
            <Field label="Available quantity" hint="leave empty to default to 1">
              <input
                type="number"
                min={1}
                step="1"
                value={form.available_quantity ?? ""}
                onChange={(e) =>
                  set("available_quantity", e.target.value === "" ? null : Number(e.target.value))
                }
                placeholder="1"
                className={inputCls}
              />
            </Field>
          </div>

          <Field label={imageLabel} required>
            <ImageUploader
              value={form.image_url}
              onChange={(url) => set("image_url", url)}
              format={form.card_format}
              cardPhoto
            />
          </Field>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.orientation === "landscape"}
                onChange={(e) => set("orientation", e.target.checked ? "landscape" : "portrait")}
              />
              Landscape card
              <span className="text-xs text-muted-foreground">
                4:3 on the site, wide in the vault
              </span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              Format:
              <select
                value={form.card_format}
                onChange={(e) => set("card_format", e.target.value as CardForm["card_format"])}
                className={`${inputCls} w-auto`}
              >
                {(Object.keys(CARD_FORMATS) as CardFormat[]).map((f) => (
                  <option key={f} value={f}>
                    {CARD_FORMATS[f].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Field label="Extra photos" hint="back of card, zoom, defects — up to 6">
            <ExtraImagesEditor
              images={form.extra_images ?? []}
              onChange={(imgs) => set("extra_images", imgs)}
            />
          </Field>

          {isCard && (
            <Field label="Dive / focal points" hint="the zoomed-in story stops on the card page">
              <button
                type="button"
                disabled={!form.image_url.trim()}
                onClick={() => setFocalEditorOpen(true)}
                className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2.5 text-sm hover:border-[var(--neon)] hover:text-neon disabled:cursor-not-allowed disabled:opacity-50"
              >
                {form.focal_points.length > 0
                  ? `Edit ${form.focal_points.length} focal point${form.focal_points.length === 1 ? "" : "s"}`
                  : "Add focal points"}
                {form.dive_enabled ? " · dive on" : ""}
              </button>
            </Field>
          )}

          {isTcg && (
            <Field
              label="Ambient color"
              hint="tints the fluid background on this card's page — never the buttons or UI"
            >
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={form.accent_mode}
                  onChange={(e) => set("accent_mode", e.target.value as CardForm["accent_mode"])}
                  className={`${inputCls} w-auto`}
                >
                  <option value="auto">Auto (from card art)</option>
                  <option value="manual">Manual</option>
                  <option value="brand">Brand red</option>
                </select>
                {form.accent_mode === "manual" && (
                  <input
                    type="color"
                    value={form.accent_color ?? "#ff2d1a"}
                    onChange={(e) => set("accent_color", e.target.value)}
                    className="h-10 w-14 rounded border border-border bg-transparent"
                  />
                )}
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Intensity
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={form.accent_intensity}
                    onChange={(e) => set("accent_intensity", Number(e.target.value))}
                    className="accent-[var(--neon)]"
                  />
                  {form.accent_intensity}%
                </label>
                {form.accent_mode !== "brand" && (
                  <span
                    className="h-8 w-8 rounded-full border border-border"
                    style={{
                      background:
                        (form.accent_color ?? null) || "linear-gradient(135deg, #ff2d1a, #333)",
                    }}
                    title={
                      form.accent_mode === "auto"
                        ? form.accent_color
                          ? `Extracted: ${form.accent_color} — re-extracted on save`
                          : "Extracted from the card art when you save"
                        : undefined
                    }
                  />
                )}
              </div>
            </Field>
          )}

          <Field label="Vinted listing URL" hint="leave empty to use the main Vinted store">
            <input
              type="url"
              placeholder="https://www.vinted.pt/items/..."
              value={form.vinted_url ?? ""}
              onChange={(e) => set("vinted_url", e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Description">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              className={inputCls}
            />
          </Field>

          {isCard && (
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Card tags">
                <div className="flex flex-wrap gap-2">
                  {CARD_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-3 py-1.5 rounded-md border text-xs font-bold uppercase tracking-wider transition-colors ${
                        form.tags?.includes(tag)
                          ? "border-[var(--neon)] text-neon bg-[oklch(0.58_0.24_25/0.08)]"
                          : "border-border text-muted-foreground hover:text-neon hover:border-[var(--neon)]"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Card type / parallel">
                <select
                  value={form.card_type ?? ""}
                  onChange={(e) => set("card_type", e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Not set</option>
                  {CARD_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                {form.card_type === "Other" && (
                  <input
                    value={form.card_type_other ?? ""}
                    onChange={(e) => set("card_type_other", e.target.value)}
                    placeholder="Custom parallel"
                    className={`${inputCls} mt-2`}
                  />
                )}
              </Field>
            </div>
          )}

          {isCard && (form.tags?.includes("Patch") || form.is_graded) && (
            <div className="grid sm:grid-cols-2 gap-4">
              {form.tags?.includes("Patch") && (
                <Field label="Patch type">
                  <select
                    value={form.patch_type ?? "Unknown"}
                    onChange={(e) => set("patch_type", e.target.value)}
                    className={inputCls}
                  >
                    {PATCH_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {form.is_graded && (
                <div className="grid gap-3">
                  <Field label="Grading company">
                    <select
                      value={form.grading_company ?? ""}
                      onChange={(e) => set("grading_company", e.target.value || null)}
                      className={inputCls}
                    >
                      <option value="">Select…</option>
                      {GRADING_COMPANIES.map((company) => (
                        <option key={company} value={company}>
                          {company}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Grade value">
                      <input
                        value={form.grade_value ?? ""}
                        onChange={(e) => set("grade_value", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Certification #">
                      <input
                        value={form.certification_number ?? ""}
                        onChange={(e) => set("certification_number", e.target.value)}
                        className={inputCls}
                      />
                    </Field>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.in_vault}
                onChange={(e) =>
                  onChange({
                    ...form,
                    in_vault: e.target.checked,
                    vault_order: e.target.checked ? form.vault_order : null,
                  })
                }
              />
              No Vault
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_nfs}
                onChange={(e) => set("is_nfs", e.target.checked)}
              />
              Não está à venda (NFS)
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.offers_enabled !== false}
                onChange={(e) => set("offers_enabled", e.target.checked)}
              />
              Aceita propostas
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => set("featured", e.target.checked)}
              />
              Featured
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_new}
                onChange={(e) => set("is_new", e.target.checked)}
              />
              New
            </label>
            {isCard && (
              <>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.is_rookie}
                    onChange={() => toggleTag("Rookie")}
                  />
                  Rookie (RC)
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(form.tags ?? []).includes("Autograph")}
                    onChange={() => toggleTag("Autograph")}
                  />
                  Sticker Auto
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(form.tags ?? []).includes("Auto on card")}
                    onChange={() => toggleTag("Auto on card")}
                  />
                  On-Card Auto
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.is_case_hit}
                    onChange={(e) => set("is_case_hit", e.target.checked)}
                  />
                  Case hit
                </label>
              </>
            )}
            {isBox &&
              BOX_TAGS.map((tag) => (
                <label key={tag} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(form.tags ?? []).includes(tag)}
                    onChange={() => toggleTag(tag)}
                  />
                  {tag}
                </label>
              ))}
            {isPack &&
              MYSTERY_PACK_TAGS.map((tag) => (
                <label key={tag} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(form.tags ?? []).includes(tag)}
                    onChange={() => toggleTag(tag)}
                  />
                  {tag}
                </label>
              ))}
          </div>

          {isBox && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                label="Odds — Auto (%)"
                hint="deixa em branco até confirmares o número real; sem valor não aparece barra na loja"
              >
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={form.odds_auto ?? ""}
                  onChange={(e) =>
                    set("odds_auto", e.target.value === "" ? null : Number(e.target.value))
                  }
                  className={inputCls}
                />
              </Field>
              <Field
                label="Odds — Numbered (%)"
                hint="deixa em branco até confirmares o número real"
              >
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={form.odds_numbered ?? ""}
                  onChange={(e) =>
                    set("odds_numbered", e.target.value === "" ? null : Number(e.target.value))
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Odds — Hits (%)" hint="deixa em branco até confirmares o número real">
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={form.odds_hits ?? ""}
                  onChange={(e) =>
                    set("odds_hits", e.target.value === "" ? null : Number(e.target.value))
                  }
                  className={inputCls}
                />
              </Field>
            </div>
          )}

          {isBox && <BoxAnimationFields form={form} set={set} />}

          {isPack && (
            <Field
              label="Guaranteed value (€)"
              hint="somando o valor de mercado das peças, o comprador nunca recebe menos do que isto; vazio = o bloco não aparece na ficha"
            >
              <input
                type="number"
                step="0.01"
                min={0}
                value={form.guaranteed_value ?? ""}
                onChange={(e) =>
                  set("guaranteed_value", e.target.value === "" ? null : Number(e.target.value))
                }
                className={inputCls}
              />
            </Field>
          )}

          {form.in_vault && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Vault order" hint="menor = mais cedo no palco; vazio cai no sort order">
                <input
                  type="number"
                  value={form.vault_order ?? ""}
                  onChange={(e) =>
                    set("vault_order", e.target.value === "" ? null : Number(e.target.value))
                  }
                  className={inputCls}
                />
              </Field>
              <Field
                label="Emblema do Vault (URL)"
                hint="deixa em branco quando o emblema do clube já está mapeado em vaultEmblems.ts"
              >
                <input
                  value={form.vault_emblem_url ?? ""}
                  onChange={(e) => set("vault_emblem_url", e.target.value || null)}
                  className={inputCls}
                  placeholder="/brand/exemplo.png"
                />
              </Field>
              <Field
                label="Digitalização — frente"
                hint="a face da carta de bordo a bordo, sem toploader nem fundo; vazio usa a fotografia do anúncio, que na malha 3D mostra o suporte e a secretária"
              >
                <ImageUploader
                  value={form.scan_front_url ?? ""}
                  onChange={(url) => set("scan_front_url", url || null)}
                  format={form.card_format}
                  cardPhoto
                />
              </Field>
              <Field
                label="Digitalização — verso"
                hint="vazio cai para a primeira imagem extra e, sem ela, para o verso genérico"
              >
                <ImageUploader
                  value={form.scan_back_url ?? ""}
                  onChange={(url) => set("scan_back_url", url || null)}
                  format={form.card_format}
                  cardPhoto
                />
              </Field>
            </div>
          )}

          <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <Field
              label="Drop date & time"
              hint="optional: until then the card is locked. Visitors see the countdown, never the card"
            >
              <input
                type="datetime-local"
                value={toLocalInput(form.drop_at)}
                onChange={(e) => set("drop_at", fromLocalInput(e.target.value))}
                className={inputCls}
              />
            </Field>
            <Field label="Drop name" hint="optional: shown above the countdown, e.g. Drop 001">
              <input
                value={form.drop_name ?? ""}
                onChange={(e) => set("drop_name", e.target.value)}
                maxLength={60}
                disabled={!form.drop_at}
                className={inputCls}
              />
            </Field>
          </div>

          {form.id && form.status === "sold" && (
            <CardPurchases cardId={form.id} soldAt={form.sold_at} />
          )}

          {isCard && !form.is_nfs && (
            <PriceCompsEditor
              comps={form.price_comps ?? []}
              onChange={(comps) => set("price_comps", comps)}
            />
          )}

          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={submitting} className="admin-btn">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {form.id ? "Save changes" : `Create ${itemNoun}`}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-md border border-border hover:border-[var(--neon)] text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>

      {focalEditorOpen && (
        <FocalPointEditor
          imageUrl={resolveImage(form.image_url)}
          points={form.focal_points}
          diveEnabled={form.dive_enabled}
          onChange={(points) => set("focal_points", points)}
          onToggleDive={(enabled) => set("dive_enabled", enabled)}
          onClose={() => setFocalEditorOpen(false)}
        />
      )}
    </div>,
    document.body,
  );
}

const inputCls = "admin-input";

function MultiValueEditor({
  values,
  onChange,
  placeholder,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const value = draft.trim();
    if (!value || values.includes(value)) return;
    onChange([...values, value]);
    setDraft("");
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className={inputCls}
        />
        <button
          type="button"
          onClick={add}
          className="px-3 rounded-md border border-border hover:border-[var(--neon)] hover:text-neon"
          aria-label={placeholder}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onChange(values.filter((v) => v !== value))}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border text-xs text-muted-foreground hover:text-destructive hover:border-destructive"
            >
              {value} <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ExtraImagesEditor({
  images,
  onChange,
}: {
  images: string[];
  onChange: (imgs: string[]) => void;
}) {
  const MAX = 6;
  const setAt = (i: number, url: string) => {
    const next = [...images];
    next[i] = url;
    onChange(next);
  };
  const removeAt = (i: number) => onChange(images.filter((_, idx) => idx !== i));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const addSlot = () => {
    if (images.length >= MAX) {
      toast.error(`Max ${MAX} extra photos`);
      return;
    }
    onChange([...images, ""]);
  };

  return (
    <div className="space-y-3">
      {images.length === 0 && <p className="text-xs text-muted-foreground">No extra photos yet.</p>}
      {images.map((url, i) => (
        <div key={i} className="admin-panel p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] display-font uppercase tracking-wider text-muted-foreground">
              Photo {i + 2}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                className="h-7 w-7 inline-flex items-center justify-center rounded border border-border text-xs disabled:opacity-30 hover:border-[var(--neon)] hover:text-neon"
                title="Move up"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === images.length - 1}
                className="h-7 w-7 inline-flex items-center justify-center rounded border border-border text-xs disabled:opacity-30 hover:border-[var(--neon)] hover:text-neon"
                title="Move down"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => removeAt(i)}
                className="h-7 w-7 inline-flex items-center justify-center rounded border border-border hover:border-destructive hover:text-destructive"
                title="Remove"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <ImageUploader value={url} onChange={(v) => setAt(i, v)} cardPhoto />
        </div>
      ))}
      {images.length < MAX && (
        <button
          type="button"
          onClick={addSlot}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-dashed border-border hover:border-[var(--neon)] hover:text-neon text-sm"
        >
          <Plus className="h-4 w-4" /> Add another photo
        </button>
      )}
    </div>
  );
}

/** Who asked to be told about cards like the one just created — emails to copy, nothing sent. */
function AlertHits({
  hits,
  onClose,
}: {
  hits: { title: string; rows: CardAlertRow[] };
  onClose: () => void;
}) {
  const emails = Array.from(new Set(hits.rows.map((r) => r.email))).sort();
  // One link per sign-up (a sign-up's rows share a code), to paste into the email by hand.
  const links = (email: string) =>
    Array.from(new Set(hits.rows.filter((r) => r.email === email).map((r) => r.code))).map(
      (code) => `${SITE_URL}/alerts/unsubscribe?code=${code}`,
    );
  const copyText = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error("Couldn't copy — select it by hand");
    }
  };
  const why = (email: string) =>
    hits.rows
      .filter((r) => r.email === email)
      .map((r) => alertKeyLabel(r))
      .join(", ");
  const copy = () => copyText(emails.join(", "), "Emails");
  return (
    <AdminModal label="People waiting for this card" onClose={onClose}>
      <div className="admin-panel p-6">
        <h2 className="display-font text-xl font-extrabold uppercase tracking-[-0.03em]">
          {emails.length} {emails.length === 1 ? "person" : "people"} asked to be told about cards
          like this
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {hits.title}. Nothing has been sent — copy the emails and write to them yourself, with
          each person&apos;s unsubscribe link in their email.
        </p>
        <ul className="mt-4 max-h-[50vh] space-y-1 overflow-y-auto">
          {emails.map((e) => (
            <li key={e} className="border-b border-border py-2 text-sm last:border-0">
              <span className="break-all text-foreground">{e}</span>
              <span className="font-mono text-[11px] text-muted-foreground"> · {why(e)}</span>
              {links(e).map((url) => (
                <span key={url} className="mt-1 flex items-center gap-2">
                  <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
                    {url}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(url, "Unsubscribe link")}
                    className="shrink-0 rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:border-[var(--neon)] hover:text-neon"
                  >
                    Copy unsubscribe link
                  </button>
                </span>
              ))}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex gap-3">
          <button type="button" className="admin-btn" onClick={copy}>
            Copy emails
          </button>
          <button type="button" className="admin-btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </AdminModal>
  );
}

function TabBtn({
  active,
  onClick,
  icon: Icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof BarChart3;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`admin-tab inline-flex items-center gap-2 ${active ? "on" : ""}`}
    >
      <Icon className="h-4 w-4" />
      {children}
    </button>
  );
}

/** Pedido 21: the images of the box-opening animation on the box's page, with a still preview. */
const BOX_IMAGE_FIELDS = [
  {
    key: "box_lid_image",
    label: "Lid",
    hint: "Wide and low, about 4 : 1.1. Optional. Without it, the lid stays dark, like now.",
  },
  {
    key: "box_front_image",
    label: "Box front",
    hint: "About 4 : 2.6. Optional. Without it, the front stays dark with the brand mark, like now.",
  },
  {
    key: "box_pack_image",
    label: "Pack",
    hint: "Upright, 2 : 3. Optional. Without it, the box's chase cards fly out instead.",
  },
] as const;

/** Makes the card's Wallet image; a failure never blocks the save, it's a warning toast. */
/** Makes the card's 3D model; a failure never blocks the save, it's a warning toast. */
async function cardModelOrWarn(card: Parameters<typeof generateCardModel>[0]) {
  try {
    await generateCardModel(card);
  } catch (e) {
    toast.warning(
      `Saved — but the 3D model couldn't be made (${e instanceof Error ? e.message : "unknown error"}). Try "Generate 3D models" in Site content.`,
    );
  }
}

async function walletImageOrWarn(card: Pick<Card, "id" | "image_url" | "extra_images">) {
  try {
    await generateWalletImage(card);
  } catch (e) {
    toast.warning(
      `Saved — but the Google Wallet image couldn't be made (${e instanceof Error ? e.message : "unknown error"}). Try "Generate wallet images" in Site content.`,
    );
    return;
  }
  try {
    const n = await refreshSavedPasses(card.id);
    if (n) toast.success(`Updated ${n} saved Google Wallet pass${n === 1 ? "" : "es"}`);
  } catch {
    toast.warning("Wallet image made — saved passes get it when the buyer taps the button again.");
  }
}

function BoxAnimationFields({
  form,
  set,
}: {
  form: CardForm;
  set: <K extends keyof CardForm>(k: K, v: CardForm[K]) => void;
}) {
  const { data: cards = [] } = useQuery(cardsQueryOptions());
  const chase = boxChase(cards, { id: form.id ?? "", collection: form.collection });
  return (
    <fieldset className="space-y-4 rounded-md border border-border p-4">
      <legend className="display-font px-2 text-[10px] uppercase tracking-[0.4em] text-neon">
        Box animation
      </legend>
      <div className="grid gap-4">
        {BOX_IMAGE_FIELDS.map((f) => (
          <Field key={f.key} label={f.label} hint={f.hint}>
            <ImageUploader value={form[f.key] ?? ""} onChange={(v) => set(f.key, v || null)} />
          </Field>
        ))}
      </div>
      <div>
        <p className="display-font mb-2 text-[10px] uppercase tracking-[0.4em] text-muted-foreground">
          Preview · half open
        </p>
        <BoxPreview box={form} chase={chase} mark={boxMark(form)} />
      </div>
    </fieldset>
  );
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
        {label}
        {required && <span className="text-neon ml-1">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-muted-foreground mt-1">{hint}</span>}
    </label>
  );
}

function SortableRow({
  card,
  dragDisabled = false,
  selected,
  onToggleSelected,
  onEdit,
  onDelete,
  onSavePrice,
  onSetStatus,
}: {
  card: Card;
  /** Pedido 32: off while the list is searched (the order is only meaningful in full). */
  dragDisabled?: boolean;
  selected: boolean;
  onToggleSelected: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSavePrice: (price: number) => void;
  onSetStatus: (status: CardStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: dragDisabled,
  });
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState(String(card.price));

  useEffect(() => {
    setPriceDraft(String(card.price));
  }, [card.price]);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    background: isDragging ? "oklch(0.58 0.24 25 / 0.05)" : undefined,
  };

  const commitPrice = () => {
    const n = Number(priceDraft);
    if (!Number.isFinite(n) || n < 0) {
      setPriceDraft(String(card.price));
      setEditingPrice(false);
      return;
    }
    setEditingPrice(false);
    if (n !== card.price) onSavePrice(n);
  };

  return (
    <tr ref={setNodeRef} style={style} className="border-t border-border">
      <td>
        <div className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelected}
            aria-label={`Select ${displayTitle(card.title)}`}
          />
          <button
            {...attributes}
            {...listeners}
            disabled={dragDisabled}
            title={dragDisabled ? "Clear the search to reorder" : undefined}
            className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-neon p-1 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-muted-foreground"
            aria-label={dragDisabled ? "Clear the search to reorder" : "Drag to reorder"}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        </div>
      </td>
      <td>
        <div className="flex items-center gap-3">
          <img
            src={resolveImage(card.image_url)}
            alt=""
            className="h-12 w-9 object-cover rounded"
          />
          <div>
            <p className="flex items-center gap-1.5 font-medium">
              {card.in_vault && (
                <span title="In Vault">
                  <Vault className="h-3.5 w-3.5 shrink-0 text-neon" />
                </span>
              )}
              {/* Peça em palco sem digitalização: vai mostrar a fotografia do anúncio na malha
                  3D, com toploader e secretária. Fica assinalada até ser digitalizada. */}
              {vaultCardNeedsScan(card) && (
                <span title="No Vault, sem digitalização — vai usar a fotografia do anúncio">
                  <ScanLine className="h-3.5 w-3.5 shrink-0 text-[#e0a11a]" />
                </span>
              )}
              {card.is_nfs && (
                <span title="Not for sale">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </span>
              )}
              {displayTitle(card.title)}
            </p>
            <p className="text-xs text-muted-foreground">{card.slug}</p>
            {isLocked(card) && (
              <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-neon">
                <Timer className="h-3 w-3" />
                Locked until{" "}
                {new Date(card.drop_at!).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
                {card.drop_name ? ` · ${card.drop_name}` : ""}
              </p>
            )}
          </div>
        </div>
      </td>
      <td>
        <StatusControl status={card.status} onSetStatus={onSetStatus} />
      </td>
      <td>
        <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#5f5657]">
          {card.category}
        </span>
      </td>
      <td>
        {editingPrice ? (
          <div className="inline-flex items-center gap-1">
            <span className="text-neon font-bold">€</span>
            <input
              autoFocus
              type="number"
              min={0}
              step="0.01"
              value={priceDraft}
              onChange={(e) => setPriceDraft(e.target.value)}
              onBlur={commitPrice}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitPrice();
                if (e.key === "Escape") {
                  setPriceDraft(String(card.price));
                  setEditingPrice(false);
                }
              }}
              className="w-20 rounded bg-background border border-[var(--neon)] px-2 py-1 text-sm text-neon font-bold focus:outline-none"
            />
            <Check className="h-3 w-3 text-neon" />
          </div>
        ) : (
          <button
            onClick={() => setEditingPrice(true)}
            className="font-mono text-neon font-bold hover:underline"
            title="Click to edit price"
          >
            €{card.price}
          </button>
        )}
      </td>
      <td>
        {card.vinted_url ? (
          <a
            href={card.vinted_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-neon hover:text-neon-bright"
          >
            View <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">— fallback</span>
        )}
      </td>
      <td className="text-right">
        <div className="inline-flex gap-1">
          <button
            onClick={onEdit}
            className="h-9 w-9 inline-flex items-center justify-center rounded border border-border hover:border-[var(--neon)] hover:text-neon"
            aria-label="Edit"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={onDelete}
            className="h-9 w-9 inline-flex items-center justify-center rounded border border-border hover:border-destructive hover:text-destructive"
            aria-label="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

function StatusControl({
  status,
  onSetStatus,
}: {
  status: CardStatus;
  onSetStatus: (s: CardStatus) => void;
}) {
  if (status === "available") {
    return (
      <div className="inline-flex gap-1">
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-[oklch(0.6_0.18_145/0.15)] border border-[oklch(0.6_0.18_145/0.4)] text-[oklch(0.78_0.18_145)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.78_0.18_145)]" />
          Available
        </span>
        <button
          onClick={() => {
            onSetStatus("sold");
          }}
          className="h-6 inline-flex items-center gap-1 px-1.5 rounded text-[10px] font-bold uppercase tracking-wider border border-border hover:border-[var(--neon)] hover:text-neon"
          title="Mark as sold"
        >
          <CheckCircle2 className="h-3 w-3" />
        </button>
        <button
          onClick={() => onSetStatus("hidden")}
          className="h-6 inline-flex items-center gap-1 px-1.5 rounded text-[10px] font-bold uppercase tracking-wider border border-border hover:border-[var(--neon)] hover:text-neon"
          title="Hide from site"
        >
          <EyeOff className="h-3 w-3" />
        </button>
      </div>
    );
  }

  if (status === "sold") {
    return (
      <div className="inline-flex gap-1">
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-[oklch(0.58_0.24_25/0.15)] border border-[oklch(0.58_0.24_25/0.4)] text-neon">
          <CheckCircle2 className="h-3 w-3" />
          Sold
        </span>
        <button
          onClick={() => onSetStatus("available")}
          className="h-6 inline-flex items-center gap-1 px-1.5 rounded text-[10px] font-bold uppercase tracking-wider border border-border hover:border-[var(--neon)] hover:text-neon"
          title="Restore to available"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex gap-1">
      <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-card border border-border text-muted-foreground">
        <EyeOff className="h-3 w-3" />
        Hidden
      </span>
      <button
        onClick={() => onSetStatus("available")}
        className="h-6 inline-flex items-center gap-1 px-1.5 rounded text-[10px] font-bold uppercase tracking-wider border border-border hover:border-[var(--neon)] hover:text-neon"
        title="Restore to available"
      >
        <RotateCcw className="h-3 w-3" />
      </button>
    </div>
  );
}
