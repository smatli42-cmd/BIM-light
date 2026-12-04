# BIM-light

Vlastní lehký BIM program pro architekty – webová aplikace (později i desktop). Model je ve tvaru IFC
a výkresy se počítají z modelu, nic se neukládá jako kresba.

**Vyzkoušet:** https://smatli42-cmd.github.io/BIM-light/ (v horní liště Ukázky, v postranním panelu Nápověda).

## Co program umí

- Stěny (přímé i obloukové, napojení, skladby z vrstev), desky, střechy a vikýře, okna a dveře, místnosti
  a povrchy, schodiště a zábradlí, elektro značky.
- Půdorysy, řezy a pohledy ve stylech (předvolby Studie a Projekt), kóty a popisky, 2D kresba, šrafy
  a typy čar podle ISO 128, 3D náhled.
- Výkazy a legendy z modelu, export IFC, ukládání projektu v prohlížeči i do souboru, Zpět / Znovu.
- Každou úpravu jde udělat myší i jedním příkazem (ovládání přes AI).

## Spuštění lokálně

- Node LTS (22+), pak `npm install` a `npm run dev` → http://localhost:5173/BIM-light/
- Testy: `npm run check` (testy, typy, lint, formát, velikost souborů) a `npm run test:e2e` (prohlížeč)

## Struktura

- `packages/core` – jádro (model, příkazy, výpočty, kresba) bez prohlížeče
- `packages/ifc` – export IFC
- `apps/web` – webová aplikace (Vite + Preact)
- `docs/` – rozhodnutí a pravidla, stav práce v `docs/STAV.md`; pravidla pro Claude Code v `CLAUDE.md`
