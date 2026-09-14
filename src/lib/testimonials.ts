import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Testimonial = {
  id: string;
  author_name: string;
  content: string;
  rating: number;
  image_url: string | null;
  is_visible: boolean;
  /** Free-text date label shown next to the review, e.g. "Mar 2026". Optional. */
  shown_at: string | null;
  /** Optional English rendering shown under a review left in another language. The original
   * quote is always kept — this sits below it, never in its place. */
  translation: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

async function fetchTestimonials(): Promise<Testimonial[]> {
  const { data, error } = await supabase
    .from("testimonials")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Testimonial[];
}

export const testimonialsQueryOptions = () =>
  queryOptions({
    queryKey: ["testimonials"],
    queryFn: fetchTestimonials,
  });
