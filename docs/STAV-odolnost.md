# Odolnost a bezpečný start – stav (základ 35, pokyn uživatele 2026-11-29)

Podnět: Ardit Designer se uživateli zasekl v Chromu (nenačetl vzorový projekt, chyběla menu), pomohlo jen
smazat data webu. Zásady: základ 35 v `rozhodnuti-bim-light.md`, podrobně sekce 17a v
`rozhodnuti-platforma-ui-vystupy.md`.

## Hotovo (2026-11-29, kontrola při otevření 2026-12-03)

- **Bezpečné čtení uloženého nastavení** – `apps/sandbox/src/platform/stored.ts` je jediné místo, které čte
  a zapisuje localStorage. Hodnota = obálka `{ v, data }`, popis hodnoty (`StoredSpec`) má verzi, výchozí
  hodnotu, kontrolu tvaru a migrace. Nesmysl, neznámá / novější verze, špatný tvar nebo výjimka úložiště →
  klíč se smaže, zaloguje, použije se výchozí. Převedeno: šířky panelů, podíl oken (`ui/panel-sizes.ts`),
  motiv / podklad / velikost (`ui/theme.ts`).
- **Bezpečný režim** – `platform/safe-start.ts`: `?bezpecne`, nebo samo, když předchozí start dvakrát po sobě
  nedoběhl (značka `bim-light.start` se smaže po prvním snímku). Hláška nahoře: Obnovit výchozí rozhraní,
  Pokračovat, Stáhnout projekt (záchrana).
- **Nastavení › Obnovit rozhraní** a **Nastavení › Stáhnout projekt (záchrana)** (`ui/safe/rescue.ts`).
- **Hranice chyb** – `ui/guard/Guard.tsx` kolem horní lišty, lišty příkazů, palety, info boxu, každého okna
  pohledu, 3D okna, Obsahu, spodní lišty, lekcí a dialogů (měřítko, skupiny, editor typů, priority, krov).
  Globální `error` / `unhandledrejection` → hláška (`ui/guard/global-errors.ts`).
- **Ukázka**, která neexistuje nebo selže při stavbě → hláška a prázdný projekt (`ui/samples/open.ts`).
- Testy: `platform/stored.test.ts`, `platform/safe-start.test.ts`, `ui/samples/open.test.ts`,
  e2e `apps/sandbox/e2e/odolnost.spec.ts` (poškozená data, `?bezpecne`, dva nedokončené starty, pád panelu,
  globální chyba, Obnovit rozhraní, záchranné stažení, neznámá ukázka).
- **Kontrola modelu při otevření (2026-12-03, revize 02-1)** – `persistence/project-file.ts` (tvar všech částí,
  `issues` z `integrity/`), pruh `ui/project/IntegrityBanner.tsx`, info box Kontrola › Zkontrolovat celý model;
  testy `persistence/project-audit.test.ts`, e2e `kontrola-modelu.spec.ts`. Podrobně `docs/STAV-celistvost.md`.

## Rozhodl Code (k potvrzení)

1. Obnovit rozhraní a Stáhnout projekt (záchrana) **nejsou příkazy modelu** (model nemění, jde o nastavení
   prohlížeče a záchranu dat), proto nejsou v registru příkazů pro AI; pravidlo „vše ovladatelné přes AI“ se
   týká příkazů do modelu.
2. V bezpečném režimu se nastavení rozhraní **nečte ani nezapisuje** (změny motivu se nezapamatují);
   „Pokračovat“ jen zavře hlášku a uložené nastavení nechá netknuté pro příští běžný start.
   „Obnovit výchozí rozhraní“ nastavení smaže a bezpečný režim ukončí (z adresy zmizí `?bezpecne`).
3. Bezpečný režim **neotevře ukázku ani 3D z adresy** (mohly být příčinou nedokončených startů); hláška řekne,
   co se neotevřelo.
4. Obnovit rozhraní běží **bez obnovení stránky** (rozpracovaný model zůstane) a s potvrzením; maže všechny
   klíče `bim-light.*` kromě `bim-light.project*` (budoucí projekty v prohlížeči).
5. Starý zápis bez obálky (před základem 35) se bere jako verze 0 a převezme se – uživatel o nastavení nepřijde.
6. Globální hláška chyby: stejná nejvýš jednou za 5 s; hlášení „ResizeObserver loop“ se ignoruje.
7. Hranice chyb je na úrovni lišt, panelů, oken a dialogů (ne jednotlivých polí info boxu).
8. Neznámá ukázka v adrese nově ukáže hlášku (dřív tiše prázdný projekt).
9. Testovací scéna v `samples/scenes.ts` se nepřidává (krok nemění model); vyzkoušet jde adresou `?bezpecne`
   a kombinací `?bezpecne&ukazka=dum` (ukázka se neotevře).

10. **Kontrola modelu při otevření (revize 02-1, 2026-12-03; vzor Revit Audit):** každý projekt otevřený ze
    souboru nebo z prohlížeče projde kontrolou celistvosti. S porušením (odkaz do prázdna, zdvojené id…) se
    **otevře** a nahoře je pruh „Kontrola modelu“ se seznamem; nic se nemaže ani neopravuje. Pruh zůstane, dokud
    ho uživatel nezavře; varování (neškodné zbytky) pruh nevyvolají.
11. **Poškozený tvar** – část modelu, která není objekt, nebo záznam, který není objekt – se **neotevře**
    (hláška jmenuje část); u projektu v prohlížeči se otevře předchozí čitelná verze. Dřív se kontrolovalo jen
    pět částí.
12. **Chybějící část modelu** se při načtení doplní prázdná (jinak by projekt nešel otevřít ani nakreslit)
    a je v seznamu porušení. Je to jediná změna, kterou načtení udělá samo; soubor se přepíše až uložením.
13. **Opravný příkaz zatím není** – oprava jen ručně (nápověda Kontrola modelu). Ukázky se při otevření
    nekontrolují (staví se příkazy a hlídá je test).

## Otevřené

- ~~Ukládání projektu do IndexedDB podle sekce 17a~~ – hotovo 2026-11-29, viz `docs/STAV-ukladani.md`.
- Hlášky (toasty) se kreslí v aktivním okně pohledu; když spadne právě to okno, jsou vidět jen hláška hranice
  chyb. Případně přesunout hlášky na úroveň aplikace.
- Galerie napojení (`#galerie`) nemá vlastní hranice chyb (vývojová stránka).
