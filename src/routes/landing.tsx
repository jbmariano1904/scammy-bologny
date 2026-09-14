import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * /landing is now the homepage, so this route only exists to keep shared links alive.
 * Permanent redirect (301) so search engines move the ranking across to "/" instead of
 * treating the two as duplicates.
 */
export const Route = createFileRoute("/landing")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true, statusCode: 301 });
  },
});
