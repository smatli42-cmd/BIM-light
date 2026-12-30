# BIM-light – stav: materiály a priority spojování

Aktualizuje Claude Code. Souhrn je v `docs/STAV.md`; tady podrobnosti k materiálům.

## Hotovo

### Nástroj Materiály – záložka v Editoru typů, „…“ u výběru, λ ρ c μ, knihovna po skupinách, hromadné přidání, 2026-12-08 (rozhodnutí uživatele 2026-12-08; scéna `?ukazka=materialy`, nápověda `?napoveda=materialy`)

- **Záložka Materiály** (Editor typů, poslední záložka; Ardit seznam + detail, Revit Material Browser):
  vlevo materiály po kategoriích s náhledem šrafy a λ („bez λ“), hledání, **+ Nový**, **Načíst
  z knihovny…**; uprostřed náhled (šrafa, barva 3D, λ ρ c μ) nebo knihovna se zaškrtáváním; vpravo vlastnosti
  (`ui/materials/MaterialDetail.tsx`, sdílené s panelem Materiály), Použití, Duplikovat, Smazat s náhradou.
- **„…“ u každého výběru materiálu** – jedna komponenta `ui/materials/MaterialPicker.tsx` ve vrstvách
  (stěny, desky, střechy), u trámu, úpravy povrchu, podbití, schodiště (typ, nášlapy, schodnice, díly skladby),
  překladu okna a ve vrstvách vybrané stěny. Otevře záložku s materiálem a lištu **Použít / Zpět bez změny**;
  Použít zapíše stejnou funkcí jako výběr ze seznamu a vrátí okno (`session/material-pick.ts`). Esc = zpět.
- **Fyzikální vlastnosti** λ [W/(m·K)], ρ [kg/m³], c [J/(kg·K)], μ [–] (`MATERIAL_PHYSICS`, null = neurčeno,
  kontrola rozsahu ve schématu i v `putMaterial`); **migrace 76 → 77** (`material/migrate-v76.ts`).
- **Knihovna po skupinách** `material/library/*.ts` (zdivo, beton, izolace, dřevo, omítky, kovy a sklo,
  zeminy; nový materiál = řádek `lib(...)`), kontrola `materialLibraryErrors`, **katalog** všech knihoven
  (`material/catalog.ts`: základní, úpravy povrchů, střechy, trámy).
- **Příkazy** `material.createMany` (seznam, jeden krok Zpět, vše-nebo-nic, chyba s číslem položky),
  `material.load` (klíče z katalogu, kopie s odkazem na původ a šrafou); **dotaz** `material.library`;
  `material.list` vrací λ ρ c μ a `source`. Fronta **13-2** hotová: barva `#rrggbb` (schéma `pattern`).
- Panel Materiály: **+ Nový** a **Editor materiálů…**. Ukázkový dům: XPS a OSB z knihovny, Malba šalvějová.
- Testy: `material/library.test.ts`, `migrate-v76.test.ts`, `commands/material/many.test.ts`,
  AI `ai/scenario-materials.test.ts`, e2e `materialy-editor.spec.ts`.

### Priority spojování vrstev jako tabulka úrovní, 2026-11-28 (návrh schválil uživatel; scéna `?ukazka=priority-spojovani`)

- **Priorita = pořadí úrovně, ne číslo.** Projekt má `model.joinPriorities`: seřazené úrovně shora dolů
  (úroveň výš projede úroveň níž), výchozí úroveň každé kategorie materiálu (`categoryLevels`) a zásady řazení
  textem (`policy`). Materiál nese `joinLevelId` (null = podle kategorie, jinak výjimka).
- **Jedna funkce** `joinRank` (`join-priority/rank.ts`): pořadí úrovně zdola (horní = počet úrovní,
  neznámý materiál 0). Volá ji napojení stěn (`junction/frame.ts` → roh, T, kříž, víc konců) i uložení
  stropu (`junction/slab-wall.ts`); IFC priorita vrstvy = `joinRankPercent` (0–100).
- **Migrace 43 → 44** (`join-priority/migrate-v43.ts`): každé dosavadní číslo 0–999 dostane svou úroveň
  (výchozí úrovně mají „své“ číslo, cizí číslo přidá úroveň „Priorita N“ na správné místo), takže pořadí i
  shody zůstanou a spoje se nezmění – hlídá test (otisk geometrie stěn před a po, porovnání všech dvojic).
  Materiál v úrovni své kategorie dostane null.
- **Podezřelá místa** (`join-priority/check.ts`): `finish-over-core` = izolace / povrch (nikde jádro) nad
  jádrem nosné stěny nebo desky; `same-level-join` = dva různé materiály stejné úrovně v jednom spoji stěn
  (pokos); `implicit` = použitý materiál bez výslovné úrovně.
- **Příkazy:** `material.setPriorities` (celá tabulka + kategorie + přiřazení + zásady, jeden krok Zpět;
  úroveň bez id = nová, odkaz id nebo názvem), `material.addPriorityLevel`, `renamePriorityLevel`,
  `movePriorityLevel`, `deletePriorityLevel` (neprázdná jen s `moveTo`), `setJoinLevel`, `setJoinPolicy`.
  `material.create / update` berou `joinLevelId`.
- **Dotazy:** `material.priorities` (úrovně s pořadím, materiály – výslovně / podle kategorie, skladby,
  počet prvků –, kategorie, zásady, podezřelá místa); `material.list` vrací `joinLevelId`, `joinRank`.
- **Sandbox:** horní lišta **Nastavení ▾ → Priority spojování…**: vlevo úrovně (pořadí, název k přepsání,
  ↑ ↓, tažení za ⠿, Smazat… s přesunem, + Úroveň), pod úrovní materiály (šedě = podle kategorie; volba
  úrovně nebo tažení do jiné úrovně), kategorie úrovně; vpravo živý náhled (`joinPreviewModel` v jádře:
  půdorys domu tvaru L z typů projektu – vnější rohy, vnitřní roh zateplené stěny × nezateplené zdi,
  T příčky; detail vnitřního rohu; řez stropem na obvodové zdi), podezřelá místa, zásady řazení. Ctrl+Z
  v okně vrací. Panel Materiály: místo čísla „Priorita protínání“ volba „Priorita spojování“ (podle
  kategorie / úroveň) a tlačítko na okno.
- Testy: `join-priority/priorities.test.ts`, `preview.test.ts`, AI `ai/scenario-priorities.test.ts`,
  e2e `priority.spec.ts`.

## Rozhodl Code – nástroj Materiály 2026-12-08 (k potvrzení)

1. **λ, ρ, c, μ jsou pole s null** (neurčeno), ne chybějící klíče – jeden tvar dat, migrace 76 → 77 je doplní
   všem materiálům.
2. **Rozsahy** (mez fyziky, ne praxe): λ 0,001–500, ρ 1–25 000, c 1–10 000, μ 1–10 000 000.
3. **μ kovů a skla = null** (ČSN uvádí „nekonečno“, parotěsné); výpočet kondenzace je bude brát jako parotěsné.
4. **Orientační hodnoty** obecných druhů podle ČSN 73 0540-3 / EN ISO 10456 (např. Zdivo keramické 0,45 /
   1400 / 960 / 8, EPS 0,039 / 20 / 1270 / 40, Železobeton 1,58 / 2400 / 1020 / 29); u úprav povrchů jen
   omítka, stěrka, keramika a SDK, malby, vinyl a kazety neurčeno. Žádná data výrobců.
5. **Migrace doplní hodnoty i starým projektům** u materiálů z knihovny (zmrazená tabulka v migraci, vlastní
   materiály null, existující hodnota zůstane). Staré kroky 26, 41, 46, 50 berou dnešní knihovny – obalené
   `beforePhysics`, aby jejich výsledek (otisky revize 03-3) zůstal stejný.
6. **Nový projekt dostane jen základní sadu 15** (`NEW_PROJECT_KEYS`, pevné pořadí – id nových projektů
   a scén se neposunou); knihovna má navíc 10 obecných materiálů (Pórobeton, Zdivo vápenopískové,
   Cementový potěr, XPS, Dřevovláknitá izolace, Hydroizolace asfaltová, Deska OSB, Omítka vápenná, Hliník,
   Kámen přírodní). Revit: knihovna ≠ materiály projektu.
7. **Načíst z knihovny** sjednocuje 4 knihovny (základní, úpravy povrchů, střechy, trámy); stejný název = jeden
   záznam (základní vyhrává). Materiál je „v projektu“ při stejném původu nebo názvu (jako načtení typů úprav a
   střech) – takový se v knihovně neukáže a `material.load` ho odmítne (žádná kopie „(knihovna)“).
   Knihovny úprav, střech a trámů mají pevná id – použijí se, jsou-li volná.
8. **Nový materiál** = „Nový materiál“ (jedinečný), kategorie vybraného materiálu, šedá `#c8c8c8`, bez šrafy
   (Revit Default New Material); kopie vybraného je tlačítko Duplikovat (Archicad).
9. **Záložka Materiály je poslední** v Editoru typů; přepnutí záložky nebo zavření okna výběr přes „…“ zruší;
   potvrzení stejného materiálu nic nezapíše; Esc při výběru = zpět bez změny (jinak zavře okno).
10. **Seznamy materiálů podle abecedy** (dřív v pořadí vzniku), v záložce po kategoriích v pořadí kategorií
    Arditu.
11. **`material.createMany`**: nejvýš 500 položek, vše-nebo-nic; λ ρ c μ volitelně (výchozí null).
12. **Barva** se kontroluje i při uložení z knihovny a z kopie (`putMaterial`), včetně přepsaných 2D barev.
13. Podbití střechy má popisek „Materiál podbití“ (dřív „Materiál“).
14. **Materiál, který si jádro hledá samo** (beton patky schodiště, ocel tyče, dřevo krokví, ŽB překladu, SDK obložení)
    úklid nechá. Ručně smazat jde, příkaz k tomu napíše, z čeho byl (revize 2026-12-30).

## Rozhodl Code – potvrzeno uživatelem 2026-11-28

Potvrzeno uživatelem 2026-11-28 (priority spojování nechal na Code): vše níže platí.

- **Výchozí úrovně (12, shora):** Ocel a kovy · Nosný železobeton · Beton prostý a cementové potěry ·
  Anhydritové potěry · Zdivo · Dřevo a dřevěné konstrukce · Ostatní, sklo a krytiny · Hydroizolace a fólie ·
  Tepelná izolace · Sádrokarton a desky · Omítky a malby · Zemina a sypaniny. Pořadí drží dosavadní čísla
  (Kov 80, ŽB 70, Beton 60, Anhydrit 55, Zdivo 50, Dřevo 40, Ostatní 30, Izolace 20, SDK 15, Omítky 10,
  Zemina 5), aby se spoje v existujících projektech nezměnily; proto je jich 12, ne 8–10, a beton / potěry
  jsou nad zdivem (v zadání byly potěry pod zdivem – změna by posunula uložení stropů). Kdo chce méně
  úrovní, sloučí je smazáním s přesunem.
- **Hydroizolace a fólie** je nová úroveň nad tepelnou izolací (fólie má být souvislá, Archicad to tak má);
  v knihovně ji mají jen fólie střech (pojistná hydroizolace, parozábrana) u nových projektů. Ve starých
  projektech zůstanou fólie v úrovni Izolace (výsledek se nemění).
- **Kategorie → úroveň:** Kov → Ocel a kovy, Beton a potěry → Beton prostý…, Zdivo → Zdivo, Dřevo → Dřevo…,
  Sklo i Ostatní → Ostatní…, Izolace → Tepelná izolace, Omítky → Omítky a malby, Zemina → Zemina. Výjimky
  v knihovně: Železobeton, Anhydrit, Sádrokarton.
- **Podezřelé „izolace nad nosnou“** se počítá jen proti jádru nosných typů stěn a desek (příčky SDK mají
  minerální vatu jako jádro, střechy se podle priorit nespojují – jinak by hlášení bylo plné šumu).
- **Náhled** staví vlastní malý model z typů projektu (první obvodový zateplený typ, první nosný bez izolace,
  první příčka, první nosná deska), ne výřez z výkresu: jde vidět vždy, i v prázdném projektu.
- U vypouklého rohu dvou zateplených stěn se posun izolace nad zdivo neprojeví (izolace obtéká roh v obou
  případech); projeví se u vnitřního rohu zateplené stěny a nezateplené zdi – proto je v náhledu i ve scéně.
- Okno je v novém menu **Nastavení ▾** v horní liště (Ardit samostatné okno priorit nemá – jen pole
  u materiálu; menu připravené pro další nastavení projektu).
- Tažení úrovní a materiálů je událostmi ukazatele (pointer), ne HTML5 drag & drop (ten se v Chromiu
  nad plátnem aplikace nespouštěl).

## Otevřené

- **Výjimka priority u vrstvy skladby** (vrstva typu jinak než její materiál) – teď se nedělá (pokyn
  uživatele 2026-11-28).
- Podezřelé „stejná úroveň ve spoji“ hlídá jen spoje stěn, ne uložení stropu na stěně.
- Náhled zatím neumí vybrat jiné typy stěn / desek (bere první vhodné z projektu).
- **Etapa výpočtů (rozhodnutí uživatele 2026-12-08, zatím nedělat):** uhlíková stopa GWP s napojením na
  dataLCA a konec životního cyklu, cena v konstrukci [Kč/m³], vzduchová vrstva (R podle ČSN EN ISO 6946);
  výpočet U a kondenzace skladby z λ, ρ, c, μ.
- Hodnoty výrobců (knihovny výrobců) a hromadné doplnění materiálů ze snímků Arditu (uživatel dodá snímky,
  AI je přepíše přes `material.createMany`).
- Šrafa povrchu zvlášť od šrafy řezu (katalog šraf a materiálů) – zatím ne.
