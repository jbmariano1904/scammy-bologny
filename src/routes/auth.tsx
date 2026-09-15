import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [{ title: "Admin Login — Scammy Collectors" }, { name: "robots", content: "noindex" }],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    navigate({ to: "/admin" });
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/admin` },
        });
        if (error) throw error;
        toast.success("Account created. You're signed in.");
        navigate({ to: "/admin" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back.");
        navigate({ to: "/admin" });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell>
      <section className="px-4 md:px-6 py-24 min-h-[80vh] flex items-center">
        <div className="admin-panel mx-auto w-full max-w-md p-8">
          <div className="mb-[14px] flex items-center gap-[11px]">
            <i className="h-px w-6 bg-[#ff2d1a] shadow-[0_0_9px_rgba(255,45,26,0.7)]" />
            <span className="text-[9px] uppercase tracking-[0.38em] text-[#968c8d]">
              Restricted
            </span>
          </div>
          <h1 className="display-font mb-2 text-[clamp(22px,2.8vw,34px)] font-extrabold uppercase leading-[1.05] tracking-[-0.035em] text-foreground">
            {mode === "signin" ? "Admin Sign In" : "Create Admin Account"}
          </h1>
          <p className="mb-6 text-[12.5px] leading-[1.8] text-[#968c8d]">
            {mode === "signin"
              ? "Sign in to manage cards."
              : "First account becomes the admin automatically."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="admin-label font-mono" htmlFor="auth-email">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="admin-input"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="admin-label font-mono" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="admin-input"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />
            </div>
            <button type="submit" disabled={submitting} className="admin-btn w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "signin" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <button
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="mt-6 w-full text-center text-[12px] text-[#968c8d] transition-colors duration-500 hover:text-foreground"
          >
            {mode === "signin" ? "No account yet? Create one" : "Already have an account? Sign in"}
          </button>

          <Link
            to="/"
            className="mt-4 block text-center text-[10px] uppercase tracking-[0.2em] text-[#5f5657] transition-colors duration-500 hover:text-foreground"
          >
            ← Back to site
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
