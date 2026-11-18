import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site";

/** SC-<year>-<number>, as handed out by the database. */
export const CERT_RE = /^SC-\d{4}-\d{4,}$/;

/** Where a certificate's QR code points: always the live domain. */
export const certUrl = (code: string) => `${SITE_URL}/cert/${code}`;

export type PublicCertificate = { cert_code: string; card_id: string; sold_on: string };

/** The public facts of a certificate: which card and when. Nothing about the buyer. */
export const certificateQueryOptions = (code: string) =>
  queryOptions({
    queryKey: ["certificate", code],
    queryFn: async (): Promise<PublicCertificate | null> => {
      const c = code.trim().toUpperCase();
      if (!CERT_RE.test(c)) return null;
      const { data, error } = await supabase.rpc("public_certificate", { p_code: c });
      if (error) return null;
      return (data?.[0] as PublicCertificate | undefined) ?? null;
    },
  });
