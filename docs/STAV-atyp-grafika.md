# Stav: grafika na dílci (atyp A6)

Zadání `docs/navrh-atyp-nabytek-2.md` 3.12 a akceptační list A6. Přepínač `atyp-grafika`, ukázka
`?flags=atyp-grafika&ukazka=atyp-grafika`, nápověda `docs/napoveda/prvky/grafika-na-dilci.md`. Větev
`nahledy/atyp-grafika`, čeká na schválení.

## Hotovo (27. 12. 2026)

- **Jádro:** soubory `asset/` (SVG → plochy, PNG, písmo, piktogramy), grafika `cabinet/graphic*.ts`, příkazy
  `cabinet.addGraphic`, `updateGraphic`, `removeGraphic`, `asset.add`, `asset.remove`, dotaz `cabinet.graphics`.
- **Umístění rukou:** `board-job/graphic.ts` – náhled, klik i tah berou místo odsud; výběr pod kurzorem
  `item/editor-graphics.ts`.
- **Web:** skupina Grafika (`groups/graphics.tsx`, `targets-graphic.ts`), míry v ruce `graphic-job.tsx`, Nastavit
  `set-graphic.tsx`, nahrání `session/graphic-upload.ts`, tah `interaction/graphic-drag.ts`.
- **Výstupy:** 3D, obrysy ve výkresu kusu, řádek výpisu, IFC, balíček knihovny i s obrázky.
- **Testy:** `cabinet/graphic.test.ts`, `board-job/graphic.test.ts`, `asset/*.test.ts`, `ifc/graphics.test.ts`,
  `ai/scenario-grafika.test.ts`, `cabinet-menu/grafika*.test.tsx`, e2e `nabytek-grafika.spec.ts`.

## Co přepínač neschová

Přepínač schová jen přidávání v menu. Bez něj platí: formát dat (`assets`, kování druhu `graphic`), příkazy a dotaz pro AI,
položka kresby *Grafika na dílcích*, řádek výpisu, IFC, výběr, tah a Nastavit hotové grafiky a piktogram na skříňce pod
dřezem v ukázkovém domě s podkrovím.

## Rozhodl Code (k potvrzení)

1. Grafika se ukládá jako kování druhu `graphic` (návrh měl `Board.graphics`): přežije přestavbu skříně, zrcadlení, kopii
   i uložení do knihovny stejně jako úchytka.
2. Místo drží řídicí kóta od hrany nebo od osy. Při zrcadlení kusu se text ani logo nepřevrátí, jen se obrátí natočení.
3. Výchozí velikost: piktogram 120, text 80 (výška velkých písmen), logo šířka 300 mm, nejvýš 60 % plochy. Piktogram a text
   gravura, logo potisk. Plocha bez zadání = vnější líc; čelní deska vzadu na pultu ji má k návštěvníkovi.
4. Jedno písmo (Droid Sans Bold). Jiné písmo = nahrát jako SVG převedené na křivky.
5. PNG jde jen potisknout a nalepit. Sklo a zrcadlo nejde frézovat. Barvu má potisk, nálepka a písmena; gravura
   a frézování jsou tmavší odstín desky.
6. SVG se uloží jen jako plochy s barvou, původní text se zahodí. Stejný soubor je v projektu jednou, použitý nejde smazat.
7. Kresba se ořízne na svůj obsah: prázdný okraj souboru do rozměru nepatří.
8. Obrysy ve výkresu zapíná položka kresby `cabinet.viewGraphics` (zapnutá ve všech podrobnostech). V půdorysu podlaží
   se grafika nekreslí.
9. Ve 3D je gravura a frézování jen odstínem, bez skutečného zahloubení; nalepená písmena tloušťku mají.
10. IFC: anotace přiřazená kusu a sada `BIMlight_Graphic` (předpona `Pset_` je vyhrazená normě).
11. V menu samostatná skupina **Grafika** za Doplňky; obrázky dopočítané ze vzoru makety (šedá deska, modře co přibude).
12. Tah a klik mimo přichycení jdou po celých milimetrech od té hrany, od které vede kóta.
13. V pohledu jde vybrat jen grafika, kterou je vidět zepředu; na skryté ploše ji ukáže rozvinutá deska.
14. Velká kresba editoru kreslí skutečné obrysy v čele, řezu i půdorysu; malé obrázky v menu grafiku neukazují.
15. Příliš složité SVG (tisíce překrytých nebo křížených tvarů, `asset/limits.ts`) se odmítne s radou zjednodušit ho; jinak
    by jeho výpočet program zastavil na minuty.
16. Logo použité v uloženém typu skříně nejde smazat a s převzatým typem přejde do druhého projektu.
17. Háčky a dolní tahy písmen se musí vejít na desku, i když výška textu je výška velkých písmen.

## Zbývá

- Zdroj *2D kresba z Editoru 2D* (návrh 3.12, v akceptačním listu není); zatím jde kresbu nahrát jako SVG.

- **Číslo formátu při cestě do `main`:** `main` má od 27. 12. formát 179 (podhledy), náhled výkresu kusu i tahle větev
  svůj 179 také. Až půjde výkres kusu do `main`, zvedne se společný krok (výkres kusu i `assets`) na 180 v jediném
  commitu a přepočítají se `persistence/vzory/otisky-migraci.json`. Zkušební sloučení má konflikty jen v
  `migrations-dev.ts`, `otisky-migraci.json`, `section/draw.ts` a `ifc/export.ts`.
- Soubor uložený z náhledu `vykres-linky` před touto změnou při otevření ohlásí chybějící část `assets` a doplní ji
  prázdnou. Souborů z hlavního programu (formát 178) se to netýká.

## Maketa × program

V maketě menu grafika není, řádek je dopočítaný ze skupin Čalounění a Doplňky.

| Vzor v maketě | Program | Shoda |
| --- | --- | --- |
| Skupina v přehledu: dlaždice s obrázkem a názvem | Grafika za Doplňky, obrázek dvou piktogramů na desce | ano |
| Stránka skupiny: šipka zpět, nadpisy oddílů, dlaždice po třech | Piktogramy tříděného odpadu, Text a logo, Soubory v projektu | ano |
| Karta nástroje: jméno, co dělá klik, křížek | stejná karta, míry pod ní | ano |
| Náhled pod kurzorem s mírami od hran | obrys skutečné kresby, míry zleva a shora | ano |
| Po kliku vybráno v Nastavit | Piktogram, Rozměry, Provedení, Kde je | ano |
| Volby obrázkem, levým klikem | provedení pěti dlaždicemi, piktogram dlaždicemi | ano |
| Výběr desky nabízí, co na ni jde | skupina Grafika u desky, police, příčky, boku a čela | ano |
