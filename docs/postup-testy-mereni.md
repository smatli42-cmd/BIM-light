# Postup: souběh bez kolizí, testy vlastností a měření

Zavedení kroků 3 a 5 ze zprávy `docs/vyzkum-postup-ai.md` (části 4.3, 4.6, 4.9), 2026-12-09, se souhlasem
uživatele. Úklid worktree a větví dělá koordinátor; CI, přepínače a karanténu flaky testů session B.

## Co se změnilo

| Co | Dřív | Teď |
|---|---|---|
| Seznam testovacích scén | ruční seznam v `samples/scenes.ts` (import + řádek nahoře, píše každá session) | `samples/scenes-*.ts` = jedna oblast; seznam souborů generuje `npm run scenes` do `scenes-moduly.gen.ts` (řádek na soubor, abecedně); pořadí podle `date` |
| Zlaté snímky kresby | jeden soubor `tools/vzory/zlate-snimky.json` (~123 KB, 1 699 otisků) | `tools/vzory/zlate-snimky/<klíč ukázky>.json` (164 souborů) |
| Port mostu v e2e | 17335–17340 podle souběžného běhu, stejný ve všech worktree | 17330–17340 podle cesty worktree + souběžného běhu (`e2e/worktree-port.ts`) |
| Geometrie napojení a desek | příkladové testy; regrese našel uživatel očima | testy vlastností (fast-check) nad náhodně natočenými a velkými místnostmi |
| Měření | ruční `modely-chybovost.md` | `npm run lead-time` z GitHub Actions a gitu |

## Jak na to (pro sessions)

- **Nová scéna:** nový soubor `packages/core/src/samples/scenes-<oblast>.ts` s exportem ukázky (nebo pole
  ukázek), pak `npm run scenes`. Do existujícího souboru oblasti stačí přidat položku – `npm run scenes` netřeba.
  Nahoře v nabídce je scéna s nejnovějším `date`. Zapomenutý `npm run scenes` hlídá `tools/scenes-index.test.mjs`.
- **Změna kresby ukázky:** `ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings -t "<klíč>"` přepíše jen
  soubor té ukázky; v rozdílu zkontrolovat, že se změnily jen čekané řádky.
- **Testy vlastností:** `packages/core/src/wall/joins.property.test.ts`, `slab/follow.property.test.ts`,
  pomocníci `testing/prop-room.ts`. Běží v běžné sadě (~2,5 s, 60/40 náhodných případů). Při pádu vypíše
  protipříklad (natočení, rozměry, posun) – z něj udělat příkladový test a opravit.
- **Lead time:** `npm run lead-time` (posledních 7 dní), `npm run lead-time -- --dni 14`. Bez tokenu 1–3
  dotazy na API; `GITHUB_TOKEN` / `GH_TOKEN` se použije, je-li nastaven.

## Testy vlastností: co hlídají

| Vlastnost | Hlídá chybu |
|---|---|
| Po odsazení libovolné stěny místnosti se rohy potkají, napojení zůstanou, protější stěna stojí, směry stěn se nemění | rohy ATSTART/ATEND (základ 24, 25) |
| Příčka T s ATPATH na obou koncích se s posunutým hostitelem prodlouží / zkrátí a zůstane na něm | ATPATH (základ 24) |
| Otočení celé místnosti o libovolný úhel zachová napojení a rohy | napojení nezávislé na natočení |
| Deska po ose stěn (walls.loopOf) = obdélník os i po 1–3 posunech stěn | deska sleduje stěny (návrh 3.2) |
| Deska po vnitřních lících (vazba dotykem) má 4 vazby a jde s posunutou stěnou | vazba dotykem (návrh 3.2 bod 3) |
| Nosná deska po ose nebo po lících (−300…0) nemění spodek ani vršek stěn | oprava `1b5b30e2` (hlášení 2026-12-09) |
| Posun desky po lících o < půl tloušťky stěny nemění spodek ani vršek stěn | posun desky × výška stěny |
| Deska po ose nemá v půdorysu viditelnou hranu; deska po lících má celý obvod | oprava `31ec9dc5` (hlášení 2026-12-09) |

Ověřeno: po dočasném vrácení oprav `1b5b30e2` a `31ec9dc5` příslušné vlastnosti spadnou hned (protipříklad
místnost 2 × 2 m). Novou chybu testy nenašly.

## Známé náhodně padající testy (pro karanténu, session B)

| Test | Soubor | Příznak | Stav | Zdroj |
|---|---|---|---|---|
| Most naživo – připojení stránky | `e2e/most-nazivo.spec.ts` | stránka most nenašla (Chromium zdržuje WebSocket až 5 s), CI #455, #467 | opraveno 2026-12-09 (`ed897119`), sledovat | fronta DS2-6, DS2-7, STAV-ai 60 |
| Lišta na řádek (1366×768, medium) | `e2e/lista-radek.spec.ts` | jednou spadl v plné sadě lokálně, samostatně 6/6; měří hned po změně okna | **otevřené** – kandidát do karantény | fronta DS2-5 |
| 3D lišta – procházka, W jde vpřed | `e2e/nahled-3d-lista.spec.ts` | posun 0,1999 m < práh 0,2 m (CI #366) | opraveno (`b131665a`, čeká dotazem) | fronta R1206-1 |
| Nasazení webu – první pokus `deploy-pages` | `.github/workflows/pages.yml` | „No artifacts named github-pages“, druhý pokus projde | obejito druhým pokusem | fronta R1209-3 |
| Opakování v CI bez hlášení | `playwright.config.ts` (`retries: 1`) | flaky test projde napodruhé a nikdo se nedozví | **otevřené** – patří ke karanténě | fronta 70-1 |

## Zjištění pro session B (porty)

- `playwright.config.ts`: náhled běží vždy na portu 4317 s `reuseExistingServer: true` mimo CI – druhá
  worktree, která pustí e2e zároveň, **použije cizí sestavení** (testuje kód jiné session). Port odvodit z
  worktree: `portFor(ROOT, 0, …)` z `apps/web/e2e/worktree-port.ts` je připravený (i pro dev server 5173).

## Lead time (snímek 2026-12-09 23:50)

```
den         commitů  medián    p90       úkol*      nasazení  CI ok/zrušeno/chyba
2026-12-03       70  19 min    34 min    29 min            9  9/0/0
2026-12-04       84  20 min    41 min    16 min           17  17/6/0
2026-12-05        3  10 min    29 min    19 min            2  2/0/1
2026-12-06       23  16 min    39 min    14 min            9  9/0/0
2026-12-07      139  23 min    1 h 02    28 min           18  18/12/1
2026-12-08      109  27 min    50 min    36 min           18  18/7/0
2026-12-09       86  29 min    53 min    18 min           33  23/4/2
celkem          514  23 min    49 min    24 min          106  96/29/4
* úkol = medián doby od nejstaršího commitu dávky (≈ první commit větve) po její nasazení
```

Zpráva odhadla ~60 min na krok; měří ale od začátku práce, skript od prvního **commitu** (práce před ním
není vidět). Sledovat hlavně trend a zrušené běhy CI (29 za týden = souběh pushů).

## Rozhodl Code

1. **Seznam scén z generovaného souboru, ne `import.meta.glob`:** jádro běží i v mostu (tsx) a v nástrojích
   Node, kde glob není; jádro nesmí číst soubory (základ 9). Generovaný soubor má řádek na soubor abecedně,
   takže dvě nové scény v různých souborech se v gitu sloučí samy.
2. **Pořadí scén:** podle `date` (novější výš); v rámci dne nové scény podle klíče nad staršími, starší drží
   zmrazené pořadí z ručního seznamu (`samples/poradi-scen.ts`, nedoplňuje se) – nabídka je beze změny.
3. **Zlaté snímky:** soubor na ukázku; zápis píše jen soubory ukázek, které běžely, a maže soubory zaniklých.
4. **Port mostu:** zůstává v rozsahu, který stránka zkouší (17321–17340), proto jen 11 portů; srážka dvou
   worktree je možná, ale vzácná, a stávající kontrola „port drží cizí most“ ji pozná.
5. **Lead time podle DORA (commit → nasazení)** z autorského data commitu a prvního úspěšného nasazení, které
   commit obsahuje; „úkol“ = nejstarší commit dávky jednoho nasazení. Před 2026-12-09 19:00 nasazovala web
   úloha v CI, tam se počítá úspěšná CI. Data z veřejného API bez tokenu (gh v tomto prostředí není).
6. **Testy vlastností:** místnost po ose ze `wall.chain` (libovolné natočení, 2–12 m), posuny jen tak velké,
   aby se místnost nezavřela; tolerance 0,001 mm u napojení, 1 mm u kresby; plocha desky podle obvodu (deska ignoruje změnu pod
   0,01 mm, `slab/link.ts`) – pevná 1 mm² v CI 2026-12-10 náhodně spadla (protipříklad je teď pevný příklad).
