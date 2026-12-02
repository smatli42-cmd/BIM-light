# Revize kódu – plán

Jen analýza: revize nemění zdrojový kód, testy ani dokumenty mimo `docs/revize/`.
Založeno 2026-12-02 nad commitem `997fb35` (SCHEMA_VERSION 73).

## Jak číst nálezy

Každý nález: `ID | soubor:řádek | kategorie | dopad | jistota` + problém + návrh opravy.

- Kategorie: **A** chyby a riziko ztráty / poškození dat, **B** architektura a datový model (základy 1–35),
  **C** výkon, **D** čitelnost, mrtvý kód, chybějící testy.
- Dopad: vysoký / střední / nízký. Jistota: jisté (ověřeno čtením kódu) / podezření (je potřeba test).
- ID = číslo části + pořadí (např. `01-3`).
- Co je v „Otevřené“ v `docs/STAV.md`, se jako nový nález nehlásí.

## Výchozí stav (`npm run check`, 2026-12-02)

- `typecheck`: bez chyb.
- `lint`: 0 chyb, 13 varování – všechna „funkce delší než 50 řádků“ (`max-lines-per-function`):
  `interaction/hits.ts` (slabGripViews 59), `ui/bottom/MoreMenu.tsx` (56), `ui/bottom/look.tsx` (52),
  `ui/layout/AppBar.tsx` (SettingsMenu 77), `ui/section/SectionCanvas.tsx` (events 53),
  `ui/stair/StairFields.tsx` (58), `ui/stair/StairPartsFields.tsx` (105), `ui/stair/StairTypeFields.tsx` (53, 99),
  `core/stair/checks.ts` (58), `core/stair/solids-assembled.ts` (51), `ifc/export.ts` (52), `ifc/stair.ts` (54).
- `format:check`: v pořádku.
- `check:size`: 2 037 souborů, 0 varování, 0 chyb; pět souborů na 248–250 řádcích (těsně pod hranicí varování).
- `test`: 390 souborů, 2 860 testů, vše zelené (57 s). Vitest vypisuje varování Node
  „localStorage is not available“ (neškodné, jen šum ve výpisu).
- `test:e2e` se v revizi nespouští (revize kód nemění).

**Nález 00-1 | package.json (skript `check`) + eslint | D | nízký | jisté** – nic nepadá; 13 funkcí je delších
než cíl 50 řádků (základ 33), z toho 5 ve schodišti z posledního dne. Návrh: rozdělit při příštím doteku,
nejdřív `StairPartsFields.tsx` (105) a `StairTypeFields.tsx` (99).

## Rozsah

Asi 1 980 zdrojových souborů, zhruba 170 000 řádků (z toho kolem 45 000 řádků testů). Části jsou seřazené
od nejvyššího rizika ztráty dat. Číslo v závorce = počet souborů včetně testů.

## Části

### 1. Riziko ztráty dat (příkazy, Undo, ukládání, migrace)

- [x] 01 `prikazy-jadro-model` – `core/commands/` (kořen: editor, registr, schéma), `core/model`, `ids`, `relation`, `meta`, `constraints` (31)
- [x] 02 `ukladani-platforma` – `core/persistence`, `sandbox/platform` (24)
- [x] 03 `migrace-po-prvcich` – všechny `migrate-v*.ts` ve složkách prvků (72 krátkých souborů, 1 800 řádků)
- [x] 04 `sandbox-session` – `sandbox/session` (Undo v aplikaci, výběr, automatické ukládání) (36)
- [x] 05 `sandbox-start-ukladani` – `sandbox/app`, `main.tsx`, `ui/project`, `ui/guard`, `ui/safe` (15)
- [x] 06 `prikazy-projekt-upravy` – `commands/project`, `commands/edit`, `trim`, `check`, `rules` (23)
- [x] 07 `presun-kopie-vyber` – `transform`, `selection` (28)
- [x] 08 `skupiny` – `group`, `commands/group` (30)

### 2. Stěny, napojení, otvory

- [x] 09 `steny-prikazy` – `commands/wall` (39)
- [x] 10 `steny-jadro` – `wall` (33)
- [x] 11 `steny-vyska-typ` – `wall-height`, `wall-props`, `wall-type`, `commands/wall-type` (34)
- [x] 12 `napojeni` – `junction` (33)
- [x] 13 `materialy-skladby` – `material`, `commands/material`, `composition`, `commands/composition`, `join-priority` (26)
- [x] 14 `otvory` – `opening`, `commands/opening` (41)
- [x] 15 `okna-dvere-jadro` – `window` (37)
- [x] 16 `okna-prikazy-mrizka-znacky` – `commands/window`, `panel-grid`, `tag`, `commands/tag` (19)

### 3. Desky, střechy, krov

- [x] 17 `desky` – `slab`, `commands/slab` (30)
- [x] 18 `otvory-desek-strop` – `slab-opening`, `commands/slab-opening`, `slab-roof` (22)
- [x] 19 `strechy-jadro` – `roof` (33)
- [x] 20 `strechy-prikazy-presah` – `commands/roof`, `roof-overhang`, `wall-roof` (27)
- [x] 21 `krov` – `roof-frame`, `commands/roof-frame` (30)
- [x] 22 `tramy` – `beam` (40)
- [x] 23 `tramy-prikazy-vikyr` – `commands/beam`, `dormer`, `commands/dormer` (36)

### 4. Schodiště, místnosti, povrchy

- [x] 24 `schodiste` – `stair`, `commands/stair` (34)
- [x] 25 `zabradli` – `railing`, `commands/railing` (31)
- [x] 26 `mistnosti` – `room`, `commands/room` (33)
- [x] 27 `povrchy` – `covering`, `commands/covering` (31)

### 5. Kóty, řezy, pohledy, styly

- [x] 28 `koty` – `dimension` (34)
- [x] 29 `koty-prikazy` – `commands/dimension`, `section-dim`, `commands/section-dim` (16)
- [x] 30 `vyskove-koty` – `level-dim`, `commands/level-dim` (28)
- [x] 31 `rezy-1` – `section`, soubory `annotations` až `levels` (22)
- [x] 32 `rezy-2` – `section`, soubory `mark` až `visible` (23)
- [x] 33 `rezy-prikazy-popis` – `commands/section`, `composition-tag`, `commands/composition-tag` (20)
- [x] 34 `pohledy` – `view`, `commands/view` (32)
- [x] 35 `styly` – `style` (35)
- [x] 36 `zobrazeni-drobne` – `view-3d`, `commands/view-3d`, `sun`, `trace`, `line-type`, `drawing` (23)
- [x] 37 `srafy-geometrie` – `hatch`, `geometry` (31)
- [x] 38 `prichytavani-kresba` – `snap`, `region`, `drafting`, `commands/draft` (35)
- [x] 39 `elektro` – `electro`, `commands/electro` (37)
- [x] 40 `vykazy` – `schedule`, `commands/schedule` (27)

### 6. Dotazy, AI scénáře, ukázky, IFC

- [x] 41 `dotazy-1` – `queries`, první polovina podle abecedy (28)
- [x] 42 `dotazy-2` – `queries`, druhá polovina (28)
- [x] 43 `ai-1` – `ai`, první polovina (32)
- [x] 44 `ai-2` – `ai`, druhá polovina, `help`, `testing`, `index.ts` (39)
- [x] 45 `ukazky-1` – `samples`, první třetina (32)
- [x] 46 `ukazky-2` – `samples`, druhá třetina (31)
- [x] 47 `ukazky-3` – `samples`, třetí třetina (31)
- [x] 48 `ifc-1` – `packages/ifc`, soubory `arc` až `pset` (20)
- [x] 49 `ifc-2` – `packages/ifc`, soubory `railing` až `window` (19)

### 7. Sandbox (web)

- [x] 50 `interakce-zaklad` – `interaction` (kořen), `canvas`, `keys`, `help`, `lessons`, `gallery` (29)
- [x] 51 `nastroje-koren` – `interaction/tools` (kořen) (31)
- [x] 52 `nastroje-vyber` – `interaction/tools/select` (30)
- [x] 53 `nastroje-prikazy-kresba` – `interaction/tools/commands`, `interaction/tools/draft` (16)
- [x] 54 `kresleni` – `render` (20)
- [x] 55 `3d-1` – `view3d`, první třetina (24)
- [x] 56 `3d-2` – `view3d`, druhá třetina (24)
- [x] 57 `3d-3` – `view3d`, třetí třetina (23)
- [x] 58 `ui-koren` – `ui` (kořen) (31)
- [x] 59 `infobox-1` – `ui/infobox`, první polovina (28)
- [x] 60 `infobox-2` – `ui/infobox`, druhá polovina (28)
- [x] 61 `ui-rez` – `ui/section` (19)
- [ ] 62 `ui-editory-typu` – `ui/type-editor`, `ui/window-editor` (31)
- [ ] 63 `ui-drobne-1` – `ui/beam-schema`, `bottom`, `content`, `dimension-settings`, `dormer`, `find` (32)
- [ ] 64 `ui-drobne-2` – `ui/help`, `icons`, `layout`, `lessons`, `priorities` (30)
- [ ] 65 `ui-drobne-3` – `ui/railing`, `roof-frame`, `samples`, `schedule`, `stair`, `storeys` (21)
- [ ] 66 `styly-css` – `sandbox/styles` (28)

### 8. Testy v prohlížeči a nástroje

- [ ] 67 `e2e-1` – `sandbox/e2e`, první čtvrtina (28)
- [ ] 68 `e2e-2` – druhá čtvrtina (28)
- [ ] 69 `e2e-3` – třetí čtvrtina (27)
- [ ] 70 `e2e-4` – čtvrtá čtvrtina (27)
- [ ] 71 `nastroje-ci` – `tools/`, `.github/workflows/ci.yml`, `.husky`, `eslint.config.js`, konfigurace (vitest, vite, playwright, tsconfig, package.json) (asi 17)

### Závěr

- [ ] 99 `souhrn` – tabulka nálezů s dopadem „vysoký“, opakující se vzorce, TOP 5 doporučení
