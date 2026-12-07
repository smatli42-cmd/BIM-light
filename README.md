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

## AI (Claude Code přes MCP)

Most k AI (`packages/mcp`) dovolí AI pracovat s projektovým souborem `.bim` nástroji programu a vrací obrázek
půdorysu a řezu (zatím schodiště). Po `npm install`:

```
claude mcp add --scope user bim-light -- node <cesta k repu>/packages/mcp/bin/bim-light-mcp.mjs
```

Pak v Claude Code např. „Založ D:/zkouska/hala.bim z ukázky schodiste-ai-hala a udělej dvouramenné schodiště
s mezipodestou“. Podrobně nápověda _Most k AI_ (`docs/napoveda/zaciname/most-k-ai.md`).

## Struktura

- `packages/core` – jádro (model, příkazy, výpočty, kresba) bez prohlížeče
- `packages/ifc` – export IFC
- `packages/mcp` – most k AI (MCP server nad souborem projektu, sada zkušebních zadání)
- `apps/web` – webová aplikace (Vite + Preact)
- `docs/` – rozhodnutí a pravidla, stav práce v `docs/STAV.md`; pravidla pro Claude Code v `CLAUDE.md`
