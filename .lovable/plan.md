# Plan: Boxes & Cases + Mystery Packs

## Strategy

To minimize risk and reuse the existing card infrastructure, I will treat **Boxes & Cases** and **Mystery Packs** as two new values of the existing `category` column on the `cards` table — not separate tables. They get their own subcategories, conditions, markers, and category-specific admin form behavior, but they share the same database, listings, detail page, and edit flow as cards.

This means: no new tables, no new routes for the edit form (we extend `/admin`), and the existing detail page (`/card/$slug`) keeps working.

---

## 1. Homepage — limit to 4 items per category

`src/routes/index.tsx`: cap each category section to the first 4 items. The existing "View all" link to the category page already shows the full list.

## 2. New categories & options

`src/lib/card-options.ts`:
- Add `"boxes-cases"` and `"mystery-packs"` to `CATEGORIES`.
- Add subcategories:
  - boxes-cases: `Boxes`, `Cases`
  - mystery-packs: `Mystery Pack`, `Mystery Pack Plus`, `Mystery Pack Jumbo` (extensible array)
- Add `BOX_CONDITIONS = ["Sealed","Not Sealed","Damaged","Intact"]`.
- Add `BOX_TAGS = ["Auto Guaranteed"]` and `MYSTERY_PACK_TAGS = ["1 Numbered","2 Numbered","1 Auto or 1 Patch"]`.

## 3. Markers

`src/lib/cards.ts` `cardMarkers()`:
- If category is `boxes-cases`: only emit `Auto Guaranteed` marker (when tagged). `Featured` and `New` stay as separate visual badges (they already render outside `cardMarkers`).
- If category is `mystery-packs`: only emit `1 Numbered` / `2 Numbered` / `1 Auto or 1 Patch` markers when tagged.
- For regular cards: unchanged.

New marker tones reuse the existing palette (e.g. `emerald` for Auto Guaranteed, `rose`/`amber`/`fuchsia` for pack tags).

## 4. Admin form — category-aware

`src/routes/admin.tsx` is one big form. I'll branch the form UI on `category`:

**For `boxes-cases`:**
- Image label: `Box/Case Image`
- Show: title, slug, category, subcategory (Boxes/Cases), description, price, vinted_url, condition (Sealed/Not Sealed/Damaged/Intact), available_quantity, image, extra_images, **Featured** + **New** + **Auto Guaranteed** toggles.
- Hide: player, additional players, team, additional teams, card_number, card_type, card_type_other, collection, all card tags, all other markers (rookie/auto/hand-signed/numbered/graded/patch).

**For `mystery-packs`:**
- Image label: `Pack Image`
- Show: title, slug, category, subcategory (Mystery Pack / Plus / Jumbo), description, price, vinted_url, available_quantity, image, extra_images, **Featured** + **New** + the three pack-tag toggles.
- Hide: collection, condition, player/team fields, card_number, card_type, all card tags, all other markers.

**For existing categories (benfica/football/tcg):** unchanged.

I'll implement this with a small helper `categoryKind(category)` returning `"card" | "box" | "pack"` and conditional sections in the existing form (no new file).

## 5. Homepage category sections

`src/routes/index.tsx`: add two new sections "Boxes & Cases" and "Mystery Packs" using the existing section layout, each with a short tagline below the title:
- Boxes & Cases: *"The products that make us dream of pulling the Holy Grail."*
- Mystery Packs: *"Every pack contains a guaranteed hit. The only question is which one you'll find."*

## 6. New category list pages

Create `src/routes/boxes-cases.tsx` and `src/routes/mystery-packs.tsx`, cloned from `src/routes/benfica.tsx` (same layout/filters), filtering by the new category values. Add nav links in `Navbar` consistent with existing categories.

## 7. Detail page

`src/routes/card.$slug.tsx` already renders any card by slug. It works as-is for boxes and packs; only the InfoTile values change because their fields differ. I'll hide the player/team/card-number tiles when those fields are empty (already mostly the case).

---

## Technical details

- No DB migration: `category` is `text`, so new values fit without schema changes.
- `CARD_TAGS` stays for normal cards; pack/box tags are stored in the same `tags[]` array — only surfaced as markers per `categoryKind`.
- `is_autograph_or_hit`, `is_hand_signed`, etc. are simply left `false` for boxes/packs.
- `condition` reuses the existing `condition` column; the picker just shows a different preset list based on category.

## Files touched

- `src/lib/card-options.ts` (extend)
- `src/lib/cards.ts` (marker logic + helper)
- `src/routes/index.tsx` (4-item cap + 2 new sections + taglines)
- `src/routes/admin.tsx` (category-aware form)
- `src/routes/boxes-cases.tsx` (new, cloned from benfica)
- `src/routes/mystery-packs.tsx` (new, cloned from benfica)
- `src/components/Navbar.tsx` (2 new nav links)

No DB migration, no new tables, no new edit-form file.