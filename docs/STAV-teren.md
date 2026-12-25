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

## Rozhodl Code (k potvrzení)

1. **Po Enter se rovnou stáhne okolí 500 × 500 m** prvního nalezeného místa. Posun rámečku a jeho velikost pak už nic
   neposílají a náhled i čísla se mění hned. *Stáhnout* dotáhne jen ostřejší snímek rámečku.
2. **Projekt s polohou:** rámeček začíná na domě a přesná poloha projektu se nezmění, dokud rámeček nepřetáhneš.
3. **±0,000** zůstane, jaké projekt má, i když rámeček posuneš. Na místě vybraném hledáním ho průvodce navrhne podle
   terénu uprostřed domu na 0,1 m.
4. **Dva kroky, Odkud a Poloha.** Prostřední *Co jsem přečetl* patří k DXF (T1c). Volby *Ze zaměření* a *Ručně* se
   neukazují, stejně jako *Pokračovat bez výšek*; bez výšek terén nevznikne.
5. **Parcely nebo snímek smí selhat**, terén vznikne i bez nich a okno to řekne.
6. **Natočení** se měří od severu souřadnicové sítě S-JTSK, odchylka od zeměpisného severu se neřeší.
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

## Zatím nejde

- Zaměření a DXF (T1c), upravený terén, výkopy a stavební jáma.
- Stažení z ČÚZK přes most k AI (`packages/mcp`); AI vloží výšky, které dostane.
