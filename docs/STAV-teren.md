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
7. **Věta o zdroji:** maketa slibuje, že se zdroj doplní na výkres. Terén na výkrese zatím není, proto okno píše, že je
   u snímku ve 3D a v info boxu.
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

## Z T1b hotovo v situaci S2 (2026-12-24)

Jen vrstevnice pro výkres C.3: `terrain/contours.ts` je počítá z trojúhelníků terénu, každá pátá je silnější a má výšku.
Rozteč 0,5 až 5 m má pohled Situace. Zbytek T1b hotový není.

## Zatím nejde

- Terén v půdorysu, řezu a pohledu (T1b), zaměření a DXF (T1c), úpravy a výkopy.
- Stažení z ČÚZK přes most k AI (`packages/mcp`); AI vloží výšky, které dostane.
