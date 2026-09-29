import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Loader2, X, Eye, EyeOff, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ImageUploader } from "@/components/ImageUploader";
import { testimonialsQueryOptions, type Testimonial } from "@/lib/testimonials";

type Form = Omit<Testimonial, "id" | "created_at" | "updated_at"> & { id?: string };

const empty: Form = {
  author_name: "verified buyer",
  content: "",
  rating: 5,
  image_url: null,
  is_visible: true,
  shown_at: null,
  translation: null,
  sort_order: 0,
};

export function TestimonialsPanel() {
  const qc = useQueryClient();
  const { data: items } = useSuspenseQuery(testimonialsQueryOptions());
  const [editing, setEditing] = useState<Form | null>(null);

  const upsert = useMutation({
    mutationFn: async (form: Form) => {
      const payload = {
        author_name: form.author_name.trim(),
        content: form.content.trim(),
        rating: Number(form.rating) || 5,
        image_url: form.image_url?.trim() || null,
        is_visible: form.is_visible,
        shown_at: form.shown_at?.trim() || null,
        translation: form.translation?.trim() || null,
        sort_order: Number(form.sort_order) || 0,
      };
      if (form.id) {
        const { error } = await supabase.from("testimonials").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("testimonials").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["testimonials"] });
      toast.success(editing?.id ? "Testimonial updated" : "Testimonial added");
      setEditing(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("testimonials").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["testimonials"] });
      toast.success("Testimonial deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleVisible = useMutation({
    mutationFn: async ({ id, is_visible }: { id: string; is_visible: boolean }) => {
      const { error } = await supabase.from("testimonials").update({ is_visible }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["testimonials"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-muted-foreground">
          {items.length} testimonial{items.length === 1 ? "" : "s"} ·{" "}
          {items.filter((t) => t.is_visible).length} visible on site
        </p>
        <button
          onClick={() => setEditing({ ...empty })}
          className="inline-flex items-center gap-2 btn-neon px-4 py-2 rounded-md font-semibold text-sm"
        >
          <Plus className="h-4 w-4" /> New testimonial
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((t) => (
          <article key={t.id} className="surface-card rounded-xl p-5">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="font-semibold text-chrome-bright">{t.author_name}</p>
                <div className="flex gap-0.5 mt-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3 w-3 ${
                        i < t.rating
                          ? "fill-[oklch(0.85_0.18_85)] text-[oklch(0.85_0.18_85)]"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => toggleVisible.mutate({ id: t.id, is_visible: !t.is_visible })}
                  className={`h-8 w-8 inline-flex items-center justify-center rounded border ${
                    t.is_visible
                      ? "border-[var(--neon)] text-neon"
                      : "border-border text-muted-foreground"
                  }`}
                  title={t.is_visible ? "Hide from site" : "Show on site"}
                >
                  {t.is_visible ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  onClick={() => setEditing({ ...t })}
                  className="h-8 w-8 inline-flex items-center justify-center rounded border border-border hover:border-[var(--neon)] hover:text-neon"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Delete testimonial from "${t.author_name}"?`)) remove.mutate(t.id);
                  }}
                  className="h-8 w-8 inline-flex items-center justify-center rounded border border-border hover:border-destructive hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {t.image_url && (
              <img
                src={t.image_url}
                alt=""
                className="w-full max-h-32 object-cover rounded border border-border mb-3"
              />
            )}
            <p className="text-sm text-foreground/80 leading-relaxed">"{t.content}"</p>
          </article>
        ))}
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground col-span-2 py-12 text-center surface-glass rounded-xl">
            No testimonials yet. Add your first one.
          </p>
        )}
      </div>

      {editing && (
        <Editor
          form={editing}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSubmit={() => upsert.mutate(editing)}
          submitting={upsert.isPending}
        />
      )}
    </div>
  );
}

function Editor({
  form,
  onChange,
  onClose,
  onSubmit,
  submitting,
}: {
  form: Form;
  onChange: (f: Form) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const set = <K extends keyof Form>(k: K, v: Form[K]) => onChange({ ...form, [k]: v });
  const handle = (e: FormEvent) => {
    e.preventDefault();
    if (!form.author_name.trim() || !form.content.trim()) {
      toast.error("Name and review are required");
      return;
    }
    onSubmit();
  };

  // Portal to <body>: any ancestor with a transform, filter or backdrop-filter becomes the
  // containing block for `fixed` (so the overlay measured the page, not the screen) and traps
  // z-[60] below the navbar. From <body> the overlay always measures against the viewport.
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 md:pt-6 overflow-y-auto">
      <div className="surface-card rounded-2xl w-full max-w-xl my-8">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="display-font text-xl font-bold text-chrome">
            {form.id ? "Edit testimonial" : "New testimonial"}
          </h2>
          <button
            onClick={onClose}
            className="h-9 w-9 inline-flex items-center justify-center rounded border border-border hover:text-neon"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handle} className="p-6 space-y-4">
          <label className="block">
            <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
              Author name *
            </span>
            <input
              required
              value={form.author_name}
              onChange={(e) => set("author_name", e.target.value)}
              placeholder="Miguel R."
              className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]"
            />
          </label>
          <label className="block">
            <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
              Review *
            </span>
            <textarea
              required
              rows={4}
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              placeholder="What the buyer said…"
              className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
                Rating
              </span>
              <select
                value={form.rating}
                onChange={(e) => set("rating", Number(e.target.value))}
                className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} ★
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
                Sort order
              </span>
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => set("sort_order", Number(e.target.value))}
                className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]"
              />
            </label>
          </div>
          <label className="block">
            <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
              Date label (optional)
            </span>
            <input
              value={form.shown_at ?? ""}
              onChange={(e) => set("shown_at", e.target.value)}
              placeholder="Mar 2026"
              className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]"
            />
          </label>
          <label className="block">
            <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
              English translation (optional)
            </span>
            <textarea
              rows={2}
              value={form.translation ?? ""}
              onChange={(e) => set("translation", e.target.value)}
              placeholder="Only for reviews left in another language"
              className="w-full rounded-md bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:border-[var(--neon)]"
            />
            <span className="mt-1.5 block text-[11px] leading-relaxed text-muted-foreground">
              The original quote is always kept as the buyer wrote it. This shows underneath it,
              smaller and in italics.
            </span>
          </label>
          <div>
            <span className="block text-xs uppercase tracking-[0.4em] text-muted-foreground display-font mb-1.5">
              Screenshot (optional)
            </span>
            <ImageUploader
              value={form.image_url ?? ""}
              onChange={(url) => set("image_url", url || null)}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_visible}
              onChange={(e) => set("is_visible", e.target.checked)}
            />
            Visible on homepage
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 btn-neon px-6 py-3 rounded-md font-semibold disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {form.id ? "Save" : "Create"}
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
    </div>,
    document.body,
  );
}
