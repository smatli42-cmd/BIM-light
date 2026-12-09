---
paths:
  - "packages/core/src/{wall,dimension,level-dim,section-dim,snap,selection,junction,transform,trim}/**"
  - "apps/web/src/interaction/**"
---

# Kreslení, přichytávání, výběr a kóty

- Zdroje: `docs/pravidla-interakce-bim-light.md`, `docs/katalog-kresleni-sten-kotovani.md` (části 1–7),
  `docs/katalog-pohledy-styly-zobrazeni.md`. Při rozporu má přednost pravidla-interakce, pak katalog-pohledy,
  pak katalog-kresleni, pak starší rozhodnutí.
- Interakce je jedna společná služba (základ 20): nástroj jen popíše kroky a referenční body.
- Vybraná entita se pohybuje, ostatní stojí; při změně délky se pohne uchopený konec (základ 25).
- Napojení stěn je uložený vztah ATSTART / ATEND / ATPATH, ne shoda souřadnic (základ 24); stěna přímá
  i oblouk (základ 23).
- Kóty a popisky patří podlaží a skupině anotací, ne pohledu; měřítko mění jen tloušťky čar (základy 28, 29).
