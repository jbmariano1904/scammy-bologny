-- Phase 3: card dive + focal points (05-ficha-carta.html, 06-editor-pontos-focais.html)
alter table cards add column if not exists dive_enabled boolean not null default false;
alter table cards add column if not exists focal_points jsonb not null default '[]'::jsonb;

-- Each element: { "k": "rookie", "x": 17, "y": 33, "z": 3.6, "title": "...", "text": "..." }
-- x/y are percentages of the card image; k is one of: rookie, serial, auto, patch, finish.
