# Most k AI (MCP) – stav práce

Etapa K0 návrhu `docs/navrh-schodiste-ai-2.md` (část 3 a 6, rozhodnutí v `navrh-schodiste-ai-2-rozhodnuti.md`).
Nápověda *Most k AI* (`docs/napoveda/zaciname/most-k-ai.md`), postup zkoušky s AI v `packages/mcp/eval/README.md`.

## Hotovo

### K3b návrh z prostoru (2026-12-07)

- Sada mostu +1 nástroj (25): `stair.propose` – 3–5 variant tvaru pro prostor s hotovým voláním `stair_create`;
  pokyny AI: když uživatel tvar nezadá, navrhnout z prostoru; podlahy `auto`. Zkušební zadání
  `a-navrh-z-prostoru` – `npm run eval:ai` 19 / 19.

### K3a tvary z kresby a kolize (2026-12-07)

- Sada mostu +1 nástroj (24): `input.shapes` („ukázat místo popsat“ – co uživatel nakreslil 2D kresbou, uzavřenost,
  body, plocha, nad kterými stupni tvar leží); `stair.setStep` umí obrys stupně (`outline`, `shapeId`, `extend`
  + `round`, `lock`). `stair.check` hlásí kolize se stěnami a prostor dveří s opravami vyzkoušenými nanečisto
  (fronta K0-1); `stair.context` má `limit` 40 položek na skupinu (fronta K0-2). Pokyny AI doplněné.
- Zkušební zadání +3 (`eval/cases-k3.ts`): nástupní stupeň podle nakresleného tvaru (U4), kolize se stěnou
  a dveřmi, oprava u stěny nevede za líc – `npm run eval:ai` 18 / 18. Scénář `ai/scenario-stair-k3.test.ts`.

### K2 nástroje skladby (2026-12-07)

- Sada mostu +4 nástroje (23): `stairAssembly.library`, `stair.parts`, `stair.setAssembly`, `stair.setPart`
  (příklady v registru, `dryRun`); pokyny AI doplněné o skladbu. Zkušební zadání +3 (`eval/cases-k2.ts`): Z3 dva
  středové pásy, Z1 s obkladem upraveným zvlášť, zakončení desky – `npm run eval:ai` 15 / 15.

### K0 most k AI (2026-12-07) – scény `?ukazka=schodiste-ai-hala`, `schodiste-ai-hala-l`

- **Balíček `packages/mcp`** – MCP server (oficiální SDK `@modelcontextprotocol/sdk`, stdio): otevře soubor
  projektu (`.bim`, JSON jako ukládá web), drží model v paměti, nástroje volají jádro přes registr, `project_save`
  zapíše soubor (přes dočasný soubor a přejmenování). K souborům sahá jen `src/files.ts`. Spuštění
  `npm run mcp`, zapojení `claude mcp add --scope user bim-light -- node <repo>/packages/mcp/bin/bim-light-mcp.mjs`.
- **Kurátorovaná sada (19 nástrojů)** z popisů registru (`core/src/ai-session/toolset.ts`): `project.open / save /
  summary`, `stair.context` (nový dotaz – výška k překonání, spodní líc stropu, desky s otvory, líce stěn, dveře
  a okna, místnosti, schodiště v okolí), `stair.get / check / create / update / delete / setFootprint /
  setDivision / setStep`, `railing.createOnStair`, seznamy typů a sad pravidel, `drawing.render`, `ai.batch`,
  `history.undo`. Každý nástroj má 2–3 příklady (`examples` v registru, test je ověří schématem), směry jako výčty.
- **Odpověď zápisu** (`AiSession`, `core/src/ai-session/`): rozdíl modelu (přibylo / ubylo / změněno po částech),
  souhrn schodišť (popis, výšky po ramenech) a nálezy kontroly – které přibyly, které zmizely, kolik zbývá.
  `dryRun: true` u každého zápisu: provede a vrátí (mark + rollback), model ani Zpět se nezmění.
- **`ai.batch`** begin / commit / rollback: celá dávka = jeden krok Zpět (squash), commit vrátí souhrnný rozdíl;
  Zpět a uložení uvnitř dávky se odmítnou.
- **`drawing.render`** (dotaz jádra) → SVG (`core/src/drawing/svg.ts`, pera a typy čar z tabulek jako web) → PNG
  v Node (`@resvg/resvg-js`, hotové binárky, bez kompilace): půdorys výřezu kolem schodiště 1:50 v jemné podrobnosti
  se všemi čísly stupňů a hlavními kótami (vnější rozměr, šířka ramene), řez v ose prvního ramene s kótou H.
- **Zkušební zadání** (`packages/mcp/eval/`): 12 zadání z U1, U2, U5 a zkušebních schodišť Z1, Z2 (C5); „hráč“
  volá jen nástroje mostu jako klient MCP; `npm run eval:ai` a test `eval.test.ts` (v CI). Postup s AI ručně.
- **Testy:** sada a příklady, rozdíl a nálezy, nanečisto, dávka = jeden krok Zpět (`ai-session/session.test.ts`),
  SVG (`drawing/svg.test.ts`), scénář AI `ai/scenario-stair-k0.test.ts`, most (`bridge.test.ts`), skutečný
  stdio klient (`stdio.test.ts`). CI: typecheck, lint i testy zahrnují `packages/mcp`.

## Běhy s AI

| Datum | Model | Prošlo napoprvé | Co AI pokazila / změna pokynů |
|---|---|---|---|
| – | – | – | zatím neproběhl (uživatel) |

## Rozhodl Code (k potvrzení)

1. Jména nástrojů v MCP mají `_` místo tečky (`stair_create`) – MCP povoluje jen `[a-zA-Z0-9_-]`; opravy ze
   `stair.check` dostanou navíc pole `tool` s tímto jménem.
2. Sada obsahuje i `stair.update`, `stair.delete` a seznamy typů / sad pravidel: opravy kontroly je volají a AI
   musí znát platná `typeId` a `rulesetId`.
3. `dryRun` = provést, změřit, vrátit (mark + rollback): smaže Znovu (Redo), Zpět zůstane.
4. Otevřená dávka brání uložení i otevření jiného souboru (potvrdit nebo zahodit). Neuložené změny brání
   otevření jiného souboru, dokud AI neuloží nebo nepošle `discard: true`.
5. `project_open` s `create: true` nepřepíše existující soubor a zapíše hned; `sample` založí soubor z ukázky
   (recept z `samples/`). Cesta musí být úplná, přípona `.bim` nebo `.json`. Uložit jako do existujícího
   souboru jen s `overwrite` a jen když ten soubor je projekt BIM-light (jiný `.json` nikdy).
6. Šrafy v obrázku jen plnou výplní barvy materiálu (vzor šrafy v SVG až s exportem výkresu).
7. Obrázek kreslí pracovní kopie pohledu (`__ai_render__`) s jemnou podrobností a čísly všech stupňů; projekt ani
   jeho pohledy se nemění. Řez míří ke středu schodiště, hloubka pohledu = dosah schodiště.
8. Server běží přes `tsx` (jádro používá zápis TypeScriptu, který Node bez kompilace neumí); obrázek přes resvg
   se systémovým písmem (bez písma je kresba bez textů).
9. Zkušební „hráč“ vybírá opravy kontroly bez změny stopy, změnu stopy až nakonec (jako pokyn AI: půdorys jen
   po potvrzení).

## Otevřené

- Běh zkušebních zadání se skutečnou AI (Claude Code) – výsledek do tabulky výše; opakovaná chyba = změna pokynů
  (`packages/mcp/src/instructions.ts`) nebo popisu nástroje.
- Kontrola nevidí schodiště za lícem stěny – oprava „prodloužit rameno“ může vést do zdi (fronta K0-1, K3).
- `stair.context` bez `region` vrátí celé podlaží (fronta K0-2).
- `stair.context` zatím neříká, kde je nástup / výstup vůči dveřím (průchodná výška nad dveřmi až v K3).
- Další nástroje mostu podle etap K1–K3 (štítky, vazby k hraně, kontrola kolizí); obrázek 3D až s 3D v jádře.
