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

## Záznam kroků a hlášení po pádu (2. 1. 2027, pokyn uživatele „Přidat záznam“)

Podnět: program 2. 1. ve vydání 7 spadl a příčina se zpětně nedala zjistit (`STAV-vykon.md`). Scéna `?ukazka=zaznam-padu`.

- **Záznam** (`apps/web/src/session/step-log/`, zápis `platform/step-log-store.ts`): posledních 50 kroků – příkaz, kdo ho
  spustil, začátek, délka výpočtu a kreslení, paměť, druh pohledu, počet záznamů modelu, sestavení. Krok se zapíše před
  spuštěním. K tomu chyby programu a zablokování nad 5 s. Běží vždy, bez přepínače.
- **Lišta „Program minule skončil nečekaně“** (`ui/safe/CrashBanner.tsx`): uživatel schválil 2. 1. 2027, zapnuto
  natrvalo bez přepínače. Uložený soubor nese místní čas pádu, stejný jako lišta.
- **AI:** `app_log` čte záznam pádu i tohoto běhu, `app_state › lastCrash` upozorní. Most si pamatuje, kdy se stránka
  odpojila, při jakém volání a jak dlouho čekalo: `disconnects` v `app_list`, `app_state` a `app_log`.
- **Testy:** `step-log/*.test.ts`, `live-log.test.ts`, `commands/watch.test.ts`, `late-calls.test.ts`, e2e
  `zaznam-padu.spec.ts` (proces stránky se opravdu ukončí).
- **Rychlost** (ukázkový dům, procesorový čas stránky, 6 dvojic bez / se záznamem): tažení stěny 200 pohybů medián
  17,5 / 17,3 s, nejméně 8,6 / 8,2 s; 60 kót 3,3 / 3,6 s, nejméně 1,50 / 1,51 s. Počítač byl vytížený, rozdíl je menší
  než rozptyl. Jeden zápis (7 KB) trvá 0,04 ms.

Rozhodl Code (k potvrzení):

1. **Co je pád:** běh, který se neoznačil za zavřený a jehož kartu už nikdo nedrží (zámek prohlížeče). Výjimky: skrytá
   karta aspoň minutu bez práce (prohlížeč ji uspal) a viditelná aspoň 10 minut bez práce (vypnutý počítač). Nedoběhlý krok
   je pád vždy. Vypnutí počítače do 10 minut po práci se proto může ohlásit jako pád.
2. **Myš:** zapisují se příkazy, Zpět / Znovu a tažení (celé tažení jeden krok). Dotazy rozhraní jen nad 200 ms, kreslení
   jich dělá stovky. Posun výřezu a přibližování se nezapisují.
3. **Chyba se zapíše bez textu,** jen druh a místo v kódu: text chyby mohl nést název místnosti nebo popisek.
4. Drží se jeden, nejnovější pád, nejdéle 14 dní. Zavřít schová lištu natrvalo, AI záznam přečte dál. Obnovit rozhraní ho
   smaže.
5. Odpojení si most pamatuje, dokud běží okno Claude Code; do souboru ho nepíše.
6. Zablokování a paměť hlásí jen Chrome a Edge.
7. Spuštění programu a otevření projektu jsou také kroky, takže zůstane i pád při otevírání.
8. Když se záznam do úložiště nevejde, smaže se: chybějící záznam je lepší než falešné hlášení o pádu. Chyba záznamu
   nikdy nezruší příkaz ani odpověď AI.

## Otevřené

- ~~Ukládání projektu do IndexedDB podle sekce 17a~~ – hotovo 2026-11-29, viz `docs/STAV-ukladani.md`.
- Hlášky (toasty) se kreslí v aktivním okně pohledu; když spadne právě to okno, jsou vidět jen hláška hranice
  chyb. Případně přesunout hlášky na úroveň aplikace.
- Galerie napojení (`#galerie`) nemá vlastní hranice chyb (vývojová stránka).
