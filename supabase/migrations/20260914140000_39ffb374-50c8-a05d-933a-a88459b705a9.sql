-- Optional English translation shown under a review written in another language. The original
-- quote is never replaced — translating a buyer's words in place would be putting words in
-- their mouth, so the translation sits below it, clearly secondary.
alter table public.testimonials add column translation text;
