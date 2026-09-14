-- Phase 6: editable site content (08-about-contact-vinted.html, 09-admin-loja-vinted.html)
create table public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

create policy "Site settings are public"
  on public.site_settings for select
  to anon, authenticated
  using (true);

create policy "Admins can insert site settings"
  on public.site_settings for insert
  to authenticated
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy "Admins can update site settings"
  on public.site_settings for update
  to authenticated
  using (has_role(auth.uid(), 'admin'::app_role));

create policy "Admins can delete site settings"
  on public.site_settings for delete
  to authenticated
  using (has_role(auth.uid(), 'admin'::app_role));

create trigger update_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.update_updated_at_column();

-- Seed values. Reputation numbers are left empty on purpose: Vinted has no public API and
-- scraping it breaks their terms, so these are typed in by hand in the admin and show "—"
-- until someone does.
insert into public.site_settings (key, value) values
  ('vinted', jsonb_build_object(
    'handle', 'scammycollectors',
    'location', 'Portugal',
    'since', '2024',
    'url', 'https://www.vinted.pt/member/281605045',
    'logo_url', '',
    'rating', '5.0',
    'reviews_count', '',
    'sales', '',
    'positive', '',
    'dispatch', 'Fast'
  )),
  ('contact', jsonb_build_object(
    'instagram', '@scammycollectors',
    'instagram_url', 'https://instagram.com/scammycollectors',
    'vinted_handle', 'scammycollectors',
    'email', 'scammycollectors@gmail.com'
  ))
on conflict (key) do nothing;
