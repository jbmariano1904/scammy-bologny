import { useEffect } from "react";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";

import { FluidBackground } from "@/components/FluidBackground";
import { forgetOldClubPick } from "@/lib/myClub";
import { watchSession } from "@/lib/account";
import appCss from "../styles.css?url";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

interface RouterContext {
  queryClient: QueryClient;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  // Store links (Vinted, Instagram) in the navbar and footer come from here on every page.
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      // The site is in English on purpose: Chrome's partial auto-translation garbled buttons
      // ("Sim, deleted") and can break React when it rewrites text nodes.
      { name: "google", content: "notranslate" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Scammy Collectors | Premium Sports Cards & TCG Portugal" },
      {
        name: "description",
        content:
          "Portugal's #1 premium marketplace for sports cards, Benfica collectibles and TCG. The only thing we're ripping off is card packs.",
      },
      { name: "author", content: "Scammy Collectors" },
      { property: "og:title", content: "Scammy Collectors | Premium Sports Cards" },
      {
        property: "og:description",
        content: "Premium sports cards, Benfica collectibles and TCG from Portugal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" translate="no">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // The homepage runs its own WebGL scene (the 3D logo with the god rays), so the fluid
  // background is unmounted there rather than hidden — unmounting is what stops its rAF loop
  // and releases the GL context, so the two never compete for the GPU.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const fluidBackground = pathname !== "/";
  useEffect(() => {
    forgetOldClubPick();
    return watchSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {fluidBackground && <FluidBackground />}
      <Outlet />
      <Toaster theme="dark" position="top-right" richColors />
    </QueryClientProvider>
  );
}
