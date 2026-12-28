# Stav – odolnost kresby a testy ukázek (opravy z revize, kolo 6)

Zdroj: `docs/revize/99-souhrn.md`. Hotovo 2026-12-04. Nálezy: 45-1, 47-1, 34-1, 48-1, 67-1, 68-1, 66-1, 71-3.
K vyzkoušení: `?ukazka=vikyr-strecha` (pohled Východní), nápověda Začínáme › Kontrola modelu (oddíly
Nevykreslené prvky a Export IFC s vadným prvkem). Uložený tvar modelu ani `SCHEMA_VERSION` se nezměnily.

## Co bylo špatně

- **45-1:** testy ukázky jen stavěly; nikdo je nekreslil. Pohled, který spadl při kreslení, našel až uživatel.
- **47-1:** ukázka `vikyr-strecha`, pohled Východní: sjednocení průmětů střechy spadlo (knihovna
  polygon-clipping). Příčina: z 1229 průmětů trojúhelníků bylo 835 „na hranu“ – plocha pod 1 mm².
- **34-1:** jediný vadný prvek (stěna bez typu, kóta navázaná na smazanou stěnu) zrušil kresbu celého podlaží
  nebo řezu – okno ukázalo jen chybu.
- **48-1:** export IFC na vadném prvku spadl celý; když prošel, neřekl, kolik prvků zapsal.
- **67-1:** prohlížečový test, který zrovna neověřoval dotčenou věc, prošel i s chybou na stránce.
- **68-1:** žádný test neotevíral ukázky v prohlížeči a nepřepínal jejich okna.
- **66-1:** záhlaví výkazu mělo pozadí z proměnné `--panel`, která neexistuje – bylo průhledné a při
  posunu jím prosvítaly řádky.
- **71-3:** série malých commitů pouštěla kontroly souběžně, sandbox se sestavoval dvakrát a po selhání
  e2e nebylo z čeho zjistit proč.

## Co je teď

**Test kresby ukázek (45-1)** – `samples/samples-draw.test.ts`: každá ukázka se postaví a vykreslí (všechny
půdorysy, řezy, pohledy); selže na výjimce i na neprázdném seznamu nevykreslených prvků. Běží asi 22 s.

**Průmět střechy (47-1)** – `roof/projection.ts` zaokrouhlí souřadnice průmětu na 0,001 mm a sjednocení dělá
`unionRings` (`covering/polygon.ts`): obrysy s plochou pod 1 mm² vynechá, sjednotí naráz; když to selže,
přidává po jednom a obrys, který přidat nejde, vrátí zvlášť.

**Nevykreslené prvky (34-1)** – složka `draw-guard/`:

- `SkipLog` + `each` / `group` (`skip-log.ts`): generátor kreslí každý prvek v zachycení chyby; vadný se
  přeskočí a zapíše (druh, id, důvod). Společný výpočet celého druhu se zapíše s id `null`.
- `drawableModel` (`drawable.ts`): stěny, které nejde spočítat (`wallDrawProblem`: chybí typ nebo pás,
  podlaží vazby výšky, souřadnice nejsou čísla), se najdou předem a kresba počítá z modelu bez nich a bez
  jejich napojení – napojení se totiž počítá ze všech stěn podlaží najednou.
- `Drawing.skipped` – seznam cestuje s kresbou (i přes mezipaměť kresby z kola 3). `drawView` i `drawSection`
  ho vracejí vždy; zdravý model = prázdný seznam.
- Okno půdorysu i řezu: hláška **Nevykresleno: N prvků** vlevo dole (`ui/SkippedNotice.tsx`), po kliknutí
  seznam s důvodem a tlačítkem Vybrat.
- AI: dotaz `drawing.skipped` (`queries/drawing-skipped.ts`) – všechny půdorysy a řezy, nebo jeden podle
  `viewId` / `sectionId`. Krok ve scénáři `ai/scenario-integrity.test.ts`.

**Export IFC (48-1)** – `packages/ifc/src/report.ts`: `exportIfcReport` vrací `{ text, written, skipped }`,
každý prvek se zapisuje přes `report.attempt`. Hlášku skládá UI (`ui/export-ifc-message.ts`):
„Exportováno 126 prvků: dům.ifc“ nebo „…, 2 vynechány: Stěna – důvod“ s tlačítkem Vybrat vynechané.
`exportIfc` (jen text) zůstal.

**Hlídač chyb v e2e (67-1)** – `apps/sandbox/e2e/base.ts`: všechny testy berou `test` odtud. Po každém
testu selže, když stránka ohlásila nezachycenou chybu (`pageerror`), část rozhraní spadla do hranice chyb,
nebo je vidět hláška „Nastala chyba“. Test, který chybu vyvolává schválně, ji povolí:
`pageErrors.allow(/vzor/, 'proč')`. `tools/e2e-base.test.mjs` hlídá, že žádný test základ neobchází.

**Test všech oken ukázek (68-1)** – `e2e/ukazky-vsechna-okna.spec.ts`: 95 ukázek, v každé se z Obsahu otevře
každé podlaží, řez a pohled. Lokálně 25 s (8 vláken), na CI asi 70 s navíc, proto zůstal v hlavní sadě.

**Záhlaví výkazu (66-1)** – `--surface`; `tools/css-vars.test.mjs` hlídá, že každá proměnná CSS použitá bez
náhradní hodnoty je definovaná. Ověřeno v náhledu: světlý motiv `#f8f9fb`, tmavý `#161a21`.

**CI (71-3)** – novější push zruší rozběhnuté kontroly staršího (nasazení má vlastní skupinu a neruší se),
sandbox se sestaví jednou a e2e běží proti němu (`E2E_PREBUILT`), při selhání e2e se nahraje artefakt
`playwright-report` (zpráva HTML, snímek obrazovky, záznam prvního opakování; 7 dní).

**Doba CI (změřeno 2026-12-04, běh commitu `108e33a`):** kontroly 12 min 19 s, před kolem 11 min 39 s.
Testy v prohlížeči 6 min 51 s (543 testů; před kolem 5 min 41 s se 448 testy a sestavením uvnitř), testy
jádra 3 min 47 s (před kolem 3 min 55 s). Kolo tedy přidalo asi 40 s.

## Co odhalil hlídač 67-1

Z 448 stávajících testů žádný; chybu měl jen nový test tohoto kola. **Vybraná stěna bez typu** házela
chybu při každém překreslení (úchyty, značky napojení) a shodila Info box. Opraveno:

- `allWallGeometry`, `wallGeometry` a `endJoinInfo` počítají z modelu bez vadných stěn (`usableModel`) –
  vadná stěna nemá geometrii a z napojení sousedů vypadne;
- vadná stěna nemá úchyty ani značky napojení; Info box místo vlastností ukáže důvod a tlačítko Smazat
  (`ui/infobox/BrokenWalls.tsx`).

Dva testy odolnosti (`odolnost.spec.ts`: chyba v panelu, chyba mimo vykreslování) mají výslovnou výjimku.

## Rozhodl Code (k potvrzení)

1. **Průměty pod 1 mm² se nekreslí** (47-1). Na papíře nejsou vidět ani v měřítku 1 : 1.
2. **Vadná stěna vypadne i z napojení sousedů** (34-1) – sousední stěny se nakreslí, jako by na jejím konci
   napojené nebyly. Jinak by jedna vadná stěna zrušila všechny stěny podlaží.
3. **Vadná kóta v zarovnané řadě vynechá celou řadu** – řada se rozvrhuje společně. Samostatná kóta
   vynechá jen sebe.
4. **Hláška Nevykresleno je vlevo dole v okně, sbalená**; okno zůstává použitelné a hláška nepřekrývá
   výkres.
5. **Ukázka nesmí mít žádný nevykreslený prvek** – test 45-1 i e2e 68-1 na něm selžou.
6. **Export IFC vynechaný prvek nevrací zpět** – co stihl zapsat před chybou (např. umístění), v souboru
   zůstane bez prvku. Soubor je platný; hláška s vynechaným prvkem je červená.
7. **Hlídač e2e sleduje jen chyby stránky a hranice chyb**, ne každý zápis `console.error` (knihovny píší
   i neškodná varování).
8. **Vadnou stěnu jde jen vybrat a smazat** – žádné úchyty, vlastnosti ani volby napojení. Oprava typu je
   přes soubor nebo Kontrolu modelu.
9. **Test všech oken ukázek je v hlavní sadě e2e**, ne ve zvláštní. Nepokrývá 3D okna, výkazy a pohledy
   uložené v záložce Pohledy.
10. **`paths-ignore` pro `docs/` se nezavedlo.** `docs/napoveda/` se přibaluje do aplikace, `check:size`
    hlídá velikost dokumentů a `CLAUDE.md`, a pravidlo „po pushi ověř běh CI posledního commitu“ by u pushů
    jen s dokumenty nemělo co ověřit. Zbytečné běhy řeší rušení staršího běhu. Věta v `CLAUDE.md`
    „CI běží při každém pushi“ proto platí dál.
11. **Časový limit úloh CI** (kontroly 30 min, nasazení 10 min). Při ověřování kola uvázl běh commitu
    `29ce843` 14 minut na stažení prohlížeče (výpadek běhounu GitHubu, ne chyba kódu); bez limitu by visel
    až 6 hodin. Nový push zaseknutý běh zruší.
12. **Bez ukázkové scény.** Vadný model nejde postavit příkazy (ty odkazy uklízejí), vzniká jen ze
    souboru. Stačí testy a stávající `vikyr-strecha`.

## Testy

- Jádro: `samples/samples-draw.test.ts` (45-1), `covering/polygon.test.ts` (47-1),
  `draw-guard/skipped.test.ts` (34-1, 67-1), `ai/scenario-integrity.test.ts` (dotaz `drawing.skipped`).
- IFC: `packages/ifc/src/report.test.ts` (48-1). Sandbox: `ui/export-ifc-message.test.ts`.
- Nástroje: `tools/e2e-base.test.mjs` (67-1), `tools/css-vars.test.mjs` (66-1).
- e2e: `nevykreslene.spec.ts` (34-1, 48-1, 67-1), `ukazky-vsechna-okna.spec.ts` (68-1), `odolnost.spec.ts`.
- Postup: u 34-1 byla chyba napřed ukázaná zkouškou a testy napsané až s opravou; u 48-1 testy až po
  opravě. U 45-1, 47-1, 66-1 a 67-1 test napřed.

## Otevřené

- ~~28-1~~ – hotovo v kole 8 (`docs/STAV-chyby-prikazu.md`): vadná kóta se měří jako „nelze“ a z řady vypadne
  jen ona (tím se mění bod 3 v Rozhodl Code výše).
- **3D okno a výkazy s vadným prvkem** nebyly ověřeny – nález 34-1 se týkal půdorysu, řezu a pohledu.
- **Jiné druhy než stěna** (deska, střecha, schodiště…) se při kresbě přeskočí, ale výběr, úchyty a Info
  box na nich ověřené nejsou; vlastní panel jako stěna nemají.
- ~~Druh se společným výpočtem~~ – hotovo (K6-3): vadná místnost má stav `invalid` („vadné údaje“) a ostatní
  zůstanou v kresbě, výběru, výkazu i IFC; kresba a IFC ji zapíšou s id a důvodem, výkaz ve sloupci Kontrola. Test `room/broken-room.test.ts`.
- **Export IFC:** zbytky po vynechaném prvku v souboru (viz rozhodnutí 6).
- **Opravný příkaz na sirotky** je dál v `docs/STAV-celistvost.md` (Otevřené).
