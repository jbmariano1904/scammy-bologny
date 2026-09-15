-- Digitalizações limpas da carta, para o palco 3D do vault.
--
-- `image_url` é a fotografia do anúncio: a carta dentro do toploader, no suporte, com secretária
-- e perspetiva. Serve para o catálogo, mas a cena do vault mapeia a textura numa malha em forma
-- de carta, e uma fotografia dessas dá uma carta dentro de outra carta. Estas colunas guardam a
-- digitalização de bordo a bordo, que é o que a malha precisa.
--
-- Nulas de propósito: sem digitalização, o vault cai para a fotografia do catálogo em vez de
-- ficar sem peça. O admin assinala as peças do vault a que ainda falta.
alter table public.cards add column scan_front_url text;
alter table public.cards add column scan_back_url text;
