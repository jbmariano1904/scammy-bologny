import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Mail, MailOpen, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { contactMessagesQueryOptions } from "@/lib/contactMessages";

/**
 * Inbox for the /contact form. Messages are only ever written by visitors; the admin can read,
 * toggle read/unread and delete. Email notification is deliberately not here — it needs an
 * external mail service, so for now the unread badge on the tab is the only alert.
 */
export function MessagesPanel() {
  const qc = useQueryClient();
  const { data: messages } = useSuspenseQuery(contactMessagesQueryOptions());
  const unread = messages.filter((m) => !m.read).length;

  const setRead = useMutation({
    mutationFn: async ({ id, read }: { id: string; read: boolean }) => {
      const { error } = await supabase.from("contact_messages").update({ read }).eq("id", id);
      if (error) throw error;
    },
    // Prefix key: refreshes both the list and the unread count on the tab.
    onSuccess: () => qc.invalidateQueries({ queryKey: ["contact-messages"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("contact_messages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contact-messages"] });
      toast.success("Message deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (messages.length === 0) {
    return (
      <p className="py-20 text-center text-sm text-muted-foreground">
        No messages yet. When someone uses the contact form, it lands here.
      </p>
    );
  }

  return (
    <div>
      <p className="mb-6 text-sm text-muted-foreground">
        {messages.length} message{messages.length === 1 ? "" : "s"} ·{" "}
        <span className={unread ? "text-neon" : undefined}>{unread} unread</span>
      </p>

      <div className="space-y-3">
        {messages.map((m) => (
          <article
            key={m.id}
            className={`admin-panel p-5 ${m.read ? "opacity-70" : "border-[rgba(255,45,26,0.45)]"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold text-foreground">
                  {!m.read && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--neon)] pulse-neon" />
                  )}
                  {m.name}
                  <a
                    href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}
                    className="truncate text-sm font-normal text-neon hover:text-neon-bright"
                  >
                    {m.email}
                  </a>
                </p>
                <p className="font-mono mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {m.subject} · {new Date(m.created_at).toLocaleString("en-GB")}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setRead.mutate({ id: m.id, read: !m.read })}
                  className="h-8 w-8 inline-flex items-center justify-center rounded border border-border hover:border-[var(--neon)] hover:text-neon"
                  title={m.read ? "Mark as unread" : "Mark as read"}
                  aria-label={m.read ? "Mark as unread" : "Mark as read"}
                >
                  {m.read ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete the message from ${m.name}?`)) remove.mutate(m.id);
                  }}
                  className="h-8 w-8 inline-flex items-center justify-center rounded border border-border hover:border-destructive hover:text-destructive"
                  title="Delete"
                  aria-label="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#c9c1c2]">
              {m.message}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
