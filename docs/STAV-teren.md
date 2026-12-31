# STAV – terén

Návrh `docs/navrh-teren.md` a `docs/navrh-teren-zemni-prace.md`, maketa `docs/maketa-teren.md` (schváleno 2026-12-23).
Zapnuto natrvalo 2026-12-23, ukázka `?ukazka=teren&3d`, nápověda *Terén*.

## Hotovo – T1a terén z ČÚZK a 3D (2026-12-23, SCHEMA 153, schváleno 23. 12. 2026)

- **Data:** `Model.site` (`terrain/types.ts`): terén se seznamem zdrojů, parcely a snímky, vše v S-JTSK a Bpv. Výšky
  v centimetrech jako base64. Základ je připravený na body, hrany, úpravy a výkopy.
- **Služby ČÚZK:** `terrain/cuzk/` v jádře (adresy, čtení a kontrola odpovědí), stahování jen přes `Platform.download`
  (`apps/web/src/platform/download.ts`): pevný seznam adres, bez cookies, strop času a velikosti.
- **Průvodce:** `ui/terrain/wizard.ts` (stav bez obrazovky), okno `TerrainDialog.tsx`.
- **3D:** tvar `terrain/surface-3d.ts`, scéna `view3d/terrain-layer.ts`. Projekt bez terénu nemá ve scéně nic navíc.
- **Info box:** `ui/terrain/TerrainInfo.tsx`. **AI:** `terrain.*`, `view3d.setTerrain`, dotazy `terrain.heightAt`,
  `terrain.summary`, `site.parcels`, scénář `ai/scenario-terrain.test.ts`.
- **Průběžné ukládání:** snímek leží v prohlížeči jednou zvlášť (`persistence/archive-images.ts`), soubor `.bim` ho má celý.

**Naměřeno (200 × 200 m, 10 201 výšek, snímek 1200 × 1200):** projekt 101 kB → 130 kB s terénem → 656 kB se snímkem;
průběžné ukládání asi 5 ms a 130 kB na verzi; výpočet tvaru 21 ms (okolí 25 m) nebo 110 ms (celý terén, 20 800
trojúhelníků), počítá se jen po změně terénu, domu nebo polohy.

## Hotovo – export IFC (2026-12-24)

Terén, parcely a poloha v S-JTSK: `packages/ifc/src/site.ts` a `georef.ts`, testy `site.test.ts` (čtení zpět web-ifc).
Terén je `IfcGeographicElement` TERRAIN v `IfcSite`, poloha `IfcMapConversion` + `IfcProjectedCRS` EPSG:5514.

## Hotovo – T1b vrstevnice, řez, pohled a kóty (2026-12-25, SCHEMA 163, schváleno 25. 12. 2026, v `main`)

Náhled `nahledy/teren-t1b`, ukázka `?ukazka=teren-vykresy`, nápověda *Terén* a *Výškové kóty*.

- **Kresba:** `terrain/drawing/` (vrstevnice z `terrain/contours.ts` jako ve 3D a v situaci, řez, pohled, zemina).
  Řez a pohled volají jen `drawingTerrain`, půdorys `drawPlanTerrain`.
- **Styl:** položky `terrain.*` v `style/items`, skupina *Terén*; pera a barvy jen přes funkci grafiky.
- **Kóta RT:** `level-dim/rt-source.ts`. RT prázdné = z terénu, číslo = ručně. V řezu cíl `ground` = čára terénu.
- **AI:** `planLevelDim.update` s `rtSource`, `levelDim.terrain`, dotaz `terrain.profile`, kontrola modelu `terrainRt`.
- **Rozhraní:** `ui/terrain/TerrainDrawing.tsx`, výběr klikem na čáru `session/terrain-ui.ts`.

**Naměřeno** (ukázka `teren-vykresy`, 10 201 výšek, medián z 25 výpočtů bez mezipaměti): půdorys 32,5 ms (bez terénu
2,2), řez 18,2 ms (16,9), pohled 14,8 ms (11,5). Po změně stěny se vrstevnice berou z paměti: půdorys 4,6 ms, řez 14,8 ms.

## Hotovo – T1c zaměření geodeta (2026-12-25, SCHEMA 166, schváleno 25. 12. 2026, v `main`)

Náhled `nahledy/teren-t1c`, ukázky `?ukazka=teren-zamereni` (vložené zaměření) a `?ukazka=teren-zamereni-soubor` (průvodce
se zkušebními soubory), nápověda *Terén*.

- **Čtení:** `terrain/survey/` – seznam bodů (`table.ts`), výkres přes `dxf/` (`dxf-content.ts`), párování bodu s výškou,
  kontroly a `decide`. Síť se zaměřením `surface.ts`, řez hranicí `edge-section.ts`.
- **AI:** `terrain.importSurvey`, `terrain.addSource`, `terrain.setPointHeight` / `acceptPoints` / `excludePoints`,
  `terrain.setSurveyBoundary`, `terrain.shiftSource`, dotazy k zaměření, most `terrain_importFile`.
- **Rozhraní:** `ui/terrain/survey-work.ts` (stav bez obrazovky), okno `SurveyDialog.tsx`, info box `SurveyInfo.tsx`.

## Hotovo – T2 terénní hrany, zídky a obrubníky (2026-12-25, SCHEMA 172, schváleno 26. 12. 2026, v `main`)

Náhled `nahledy/teren-t2`, ukázka `?ukazka=teren-hrany`, nápověda *Terén*.

- **Hrany:** `terrain/survey/edges.ts` (výšky z bodů na čáře), `edge-net.ts` (křížení a rozdělení), `tin.ts` (povinné hrany
  v síti), `edge-lines.ts` (čáry a kódy ze souboru), `edge-carry.ts` (Načíst znovu). Uložená je jen čára a rozhodnutí,
  výšky se počítají. Všechny výstupy je berou z jedné sítě terénu.
- **Čtení:** skutečné Z (`dxf-heights.ts`), atribut u své značky, zrcadlený výkres (`coords.ts`), rada u DWG.
- **Podle prvního skutečného zaměření:** kódy bodů `codes.ts` (stavba, hrana, katastr), body na stavbě bez kódu
  `raised.ts`, podezřelé výšky `checks.ts`, hrany z kódů `code-edges.ts`, okno `SurveyCodes.tsx`. Čtvrtý zkušební soubor
  v `?ukazka=teren-zamereni-soubor`, vymyšlený.
- **AI:** `terrain.addBreakline`, `terrain.setBreaklineHeights`, `terrain.removeBreaklines`, dotaz `terrain.breaklines`.
- **Rozhraní:** záložka `EdgesTab.tsx`, info box `EdgesInfo.tsx`, stejné volby `EdgeOptions.tsx`.

## Rozhodl Code (k potvrzení)

1. **Po Enter se rovnou stáhne okolí 500 × 500 m** prvního nalezeného místa. Posun rámečku a jeho velikost pak už nic
   neposílají a náhled i čísla se mění hned. *Stáhnout* dotáhne jen ostřejší snímek rámečku.
2. **Projekt s polohou:** rámeček začíná na domě a přesná poloha projektu se nezmění, dokud rámeček nepřetáhneš.
3. **±0,000** zůstane, jaké projekt má, i když rámeček posuneš. Na místě vybraném hledáním ho průvodce navrhne podle
   terénu uprostřed domu na 0,1 m.
4. **Dva kroky, Odkud a Poloha.** Prostřední *Co jsem přečetl* patří k DXF (T1c). Volby *Ze zaměření* a *Ručně* se
   neukazují, stejně jako *Pokračovat bez výšek*; bez výšek terén nevznikne.
5. **Parcely nebo snímek smí selhat**, terén vznikne i bez nich a okno to řekne.
6. **Natočení** se měří od severu souřadnicové sítě S-JTSK, odchylka od zeměpisného severu se neřeší. Výjimka
   (schválil uživatel 30. 12. 2026, návrhy B6): slunce 3D pohledu podle data a času vychází ze skutečného severu a
   o odchylku sítě v místě stavby se otočí. Severka, situace, terén, `TrueNorth` a ručně zadaný azimut zůstávají v síti.
7. **Věta o zdroji** je u snímku ve 3D, v info boxu a ve výkresech situace. Půdorys a řez ji nemají.
8. **Klik ve 3D** vybere terén, jen když je blíž než prvek stavby. Kreslicí nástroje ho neberou. Vybraný terén se
   nezvýrazňuje, stejně jako v maketě.
9. **Okolí ve 3D** má volby 10, 25, 50, 100 m a celý terén. Kamera a stíny počítají s domem a jeho okolím.
10. **Šablona projektu terén nenese.**
11. **Ztracený snímek** v úložišti prohlížeče nezabrání otevření projektu, terén se ukáže bez něj.
12. **Načíst znovu** obnoví jen to, co v projektu je: parcely ani snímek, které jsi nevložil, nepřidá.
13. **Export IFC, terén:** zapíše se celý rostlý terén bez otvoru pro dům a bez zemních boků, takže vede i skrz suterén.
14. **Export IFC, parcely:** každá je dílčí `IfcSite` (PARTIAL) pod pozemkem projektu: číslo v `LandTitleNumber`, obrys jako
    čára v úrovni ±0,000, plocha obrysu v `Qto_SiteBaseQuantities`, výměra z katastru, kód území a vztah ke stavbě v
    `BIMlight_Parcel`. Vlastník ani letecký snímek se nezapisují, snímky zpráva o exportu spočítá.
15. **Export IFC, poloha:** mapa je v metrech, soubor v milimetrech, proto `Scale` 0,001. `TrueNorth` je sever sítě S-JTSK
    (jako bod 6). Projekt bez polohy ji nemá; terén a parcely se pak vynechají a zpráva to řekne.
16. **Export IFC, pozemek:** projekt s terénem nebo parcelami má `IfcSite` s GlobalId z modelu, ostatní odvozené jako dosud.

### T1b (2026-12-25)

17. **Rostlý terén bez úprav se kreslí plně a silně**, čárkovaně jen přes dům. Maketa ho má čárkovaně, protože vedle něj
    ukazuje upravený; ten přijde v T3.
18. **Půdorys:** vrstevnice jen v podlaží nejblíž ±0,000 a do 25 m od domu, pod domem ne. Volbou položky jde zapnout
    všechna podlaží. Na výkrese terén rámeček kresby nezvětší víc než o 15 mm.
19. **Popis vrstevnice** se čte zdola nebo zprava, i když tím hlava čísla nesměřuje do svahu.
20. **Zemina v řezu** je pruh 5 mm na papíře. Pod domem není žádná, ani pod deskou a pasy; dvůr uvnitř domu patří k domu
    jako ve 3D. Pruh poslouchá vrstvu Šrafy řezu.
21. **Pohled:** pod terénem čárkovaně stěny i základy. Kde ve svahu základ vyčnívá nad terén, kreslí se plně, jinak by
    pod stěnou zůstala mezera.
22. **Řez počítá výšku stejně jako dotaz**, vrstevnice z trojúhelníků jako 3D. Mezi body sítě se liší nejvýš o pár cm.
23. **RT z terénu bez zadaného UT** nekreslí „UT=?“. Ruční RT lišící se o víc než 5 cm hlásí kontrola modelu.
24. **Terén u domu** bez kót v půdorysu vloží RT na čáru 6 mm na papíře od domu, s kótami v půdorysu použije je.
25. **Volby v info boxu mění styl pohledu.** Má-li pohled u položky vlastní úpravu, mění se v něm.
26. **Řezy nábytkem a výkresy místností** terén nemají. Délková kóta se čáry terénu v řezu nechytá.

27. **Garáž pod zahradou:** uvnitř zemina není, nad stropem ano a čára terénu nad ní je plná.
28. **Fáze:** bouraný dům má v terénu místo jen ve výkresech, které ho kreslí; v novém stavu jde terén přes něj.
29. **Smazání terénu** smaže i kóty RT na jeho čáře v řezech a pohledech (Zpět je vrátí). Výměna podkladu je nechá.
30. **Text v liště** proti maketě říká „klikem na vrstevnici nebo na čáru terénu“, protože okraj terénu se v půdorysu
    nekreslí.

### T1c (2026-12-25)

31. **Terén se zaměřením je jedna síť trojúhelníků.** Uvnitř hranice platí jen geodet, i kde okolí má hustší síť. Víc
    zaměření se slévá do jednoho. Terén jen z ČÚZK se nezměnil.
32. **Přechod na okolí** končí přesně v zadané vzdálenosti, za ní platí ČÚZK. Přechod 0 = schod na hranici.
33. **Zkrácené výšky** (medián pod 115 m) se doplní podle okolí po stovkách, i když pozemek stovku přechází. Bez okolí
    se program zeptá, kolik přičíst, a dřív dál nepustí.
34. **Bod mimo** se pozná proti ČÚZK podle odchylky od sousedních rozdílů, bez okolí podle šesti sousedů. Opravu program
    navrhne jen u rozdílu 10 nebo 100 m.
35. **Odsunutý text** do terénu bez potvrzení nevstoupí, stejně jako všechny body v *K vyřešení*. Zůstanou uložené
    u zaměření a řeší se v info boxu. V situaci se zatím nekreslí.
36. **Načíst znovu** páruje body podle čísla a polohy a zachová význam sloupců a hladin, opravy, vyřazení i posun.
37. **Nad 40 000 bodů** se zaměření zředí tak, aby se terén nezměnil o víc než 2 cm; okno to řekne.
38. **Skutečné Z a atribut bloku** se čtou, když v souboru není lepší text. Plná podpora patří do T2.
39. **Okolí** se stahuje tlačítkem v kroku 2 nebo 3, velikost 100, 200, 300 m podle zaměření, nejvýš 390 m. Větší
    zaměření okolí celé nepokryje. Bez okolí jde terén vložit.
40. **Vlastní hranice** = klikání na body zaměření po obvodu. Volně kreslená čára by neměla výšku.
41. **Dům jde na mapě táhnout**, jen když projekt nemá polohu. Jinak se poloha nemění.
42. **Proti maketě chybí:** *Ručně*, hrany a zídky (T2), „na trávníku“ (program z mapy nepozná) a zkoušení tří případů, které
    bylo jen v maketě. *Kódy, které jsou hrana* nahradily *Kódy, které patří do terénu*. Řez hranicí je skutečný.

### T2 (2026-12-25)

43. **Druh hrany** program odhadne z názvu hladiny (zídka, zeď, opěrná = zídka; obrub… = obrubník; jinak hrana svahu).
    Změníš ho jedním výběrem.
44. **Dvě výšky u bodu na zídce** platí obě, horní je hlava a dolní pata. U jiné čáry bod čeká v *K vyřešení*.
45. **Dvě čáry vedle sebe** do 60 cm, jedna pořád výš, jsou jedna zídka; do rozdílu 25 cm obrubník.
46. **Zídka v síti** má hlavu a patu 2 cm od sebe, svisle nad sebou síť dvě výšky mít nesmí.
47. **Konec bez výšky** není předem vybraný (maketa ukazuje zvolené *Uříznout*). Dokud nerozhodneš, hrana končí u
    posledního bodu a záložka má číslo.
48. **Čáry bez jediné výšky** v seznamu nejsou, jinak by v něm byla každá šrafa svahu.
49. **Zkřížené hrany** dostanou v místě křížení průměr výšek; proti zídce platí výška zídky.
50. **Podezřelá výška** se u bodu na hraně porovnává jen podél ní, u volného bodu ne přes hranu.
51. **Plochý výkres s jednou výškou** pro všechny čáry se bere jako výkres bez Z.
52. **Hrana z kódů** v seznamu bodů se přeruší, když jsou body dál než 30 m od sebe.
53. **Hrana smazaná příkazem** se po *Načíst znovu* vrátí. Natrvalo ji vypne *jen podklad*, proto info box u hran ze
    souboru mazání nenabízí.
54. **Ruční kreslení hrany myší** v programu není, umí ho příkaz `terrain.addBreakline`. Body zaměření se v půdorysu
    nekreslí, nebylo by čeho se chytit.
55. **Hrany se v půdorysu nekreslí** jako čáry, je vidět zlom vrstevnic.

### T2 – první skutečné zaměření (2026-12-25)

56. **Body na stavbě** se poznají podle slova v kódu (střecha, hřeben, okap, římsa, atika, komín, strop, balkon…) a do
    terénu předem nejdou. Vrácené body projdou kontrolou výšek jako ostatní.
57. **Bez kódů** čeká v *K vyřešení* skupina bodů o metry výš než okolí a bod víc než 2,5 m nad ČÚZK. Strmý svah
    s řadou bodů se tím nezachytí, skupina větší než třetina zaměření také ne.
58. **Podezřelá výška** se porovnává jen s body, které samy sedí. Bod u rohu domu tak nepokazí sousedé ze střechy.
    U bodu s kódem hrany nebo zídky se skok výšky čeká.
59. **Hrana ze souboru** vznikne sama, jen když má aspoň dvě výšky a 0,3 m. Křížky bodů, katastr a hladiny čar mimo
    body jsou *jen podklad*.
60. **Hrany z kódů** se jen nabízejí, a to když jejich čára ve výkresu není. Body se spojují podle čísel.
61. **Formát** zůstal jeden (po sloučení s `main` 172), role *kódy bodů* i volba vracení bodů se do něj vešly.

## Zatím nejde

- Hlava zídky, jejíž body nemají čísla po sobě, se z kódů nespojí. *Načíst znovu* u zaměření vloženého dřív nechá
  hladinám jejich starý význam.
- Výška rozdělená na dva texty (metry a centimetry) a umístění výkresu dvěma body: samostatný úkol. Upravený terén,
  výkopy a stavební jáma (T3).
- **T3 je odložený** (26. 12. 2026): přednost má nábytek.
- Čtení DWG. Skutečné zaměření je vyzkoušené jedno, převedené z DWG do DXF.
- Stažení z ČÚZK přes most k AI (`packages/mcp`); AI vloží výšky, které dostane.
