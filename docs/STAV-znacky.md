# Stav – Značky 2D

Návrh `docs/navrh-znacky-2d.md` (schváleno s úpravami 2026-12-20). Etapa Z1 **schválena 2026-12-20** („Schvaluji Z1“),
sloučena do `main`, přepínač `znacky` zapnut natrvalo, náhledová větev smazána
(formát dat: `SCHEMA_VERSION` 136, `Block2D.category`, `model.symbolCategories`, `model.symbols`); rozhraní bez
přepínače, ukázka `?ukazka=znacky`, nápověda `docs/napoveda/anotace/znacky.md`.

## Rozhodl Code (k potvrzení)

1. Kategorie bloku je v typu nepovinná; bez ní platí „Vlastní“ podle jednotek bloku. Krok migrace 135 → 136
   jen doplní výchozí kategorie (`symbolCategories`), nic nepřevádí.
2. Kategorie grafiky je `symbol` (patro „vlastní grafika prvku“, nad tím kategorie Značky a styl).
3. Štafáž, Vegetace a Vozidla jdou do hladiny **Štafáž** – viditelná ve Studii, skrytá v Projektu. Šedá 50 %
   ve Studii zatím není (Z2).
4. Maska = bílá výplň obálky značky; zakryje vše nakreslené před ní včetně čar (plátno kreslí po úsecích
   mezi maskami). Značky se kreslí před kótami a popisy, takže je maska nezakryje.
5. Vlastník značky: podlaží (půdorys), řez / pohled, výkres. Nástroj myší v Z1 jen v půdorysu; do řezu
   a na výkres zatím přes AI (`symbol.place`).
6. Rozložit: měřítko z pohledu, jinak z řezu, jinak z prvního pohledu podlaží.
7. `block.delete` je zakázané, dokud blok používá nějaká značka.
8. Exportér IFC značky zatím nezapisuje (IfcAnnotation až později); do výkazů ani IFC prvků nejdou (testy).
9. Zmrazená předvolba stromu hladin `TREE_PRESETS_V98` značky nezná (stará data se nemění).
10. Bez klávesové zkratky (Shift+S patří Schodišti); nástroj je v paletě Dokumentovat › Popis › Značka 2D,
    Tab přepíná symbol.
11. Značka zatím není členem skupiny anotací; `symbolCategories` se nepřenáší se standardy (až knihovna, Z3).
12. Výběr klikem i oknem podle obálky značky.
13. Ukázkový dům dostal strom na terase (kontrola, že značky projdou celou sadou ukázek).
14. Zrcadlení značky jsou dvě nezávislé volby podle místních os (před natočením): **vodorovně** (podle svislé osy
    značky, `mirrorH`) a **svisle** (podle vodorovné osy, `mirrorV`); spolu dají otočení o 180°. Původní jeden
    příznak `mirror` zanikl bez převodu – Z1 není v main, SCHEMA_VERSION 136 zůstává. Zrcadlení výběru osou
    obrací jen `mirrorH`, svislé zůstává.
15. Vybraná značka (a každá vybíratelná anotace z registru, i značka řezu) se kreslí barvou výběru a tlustší
    (`render/marks.ts`); hlídá obecný test `marks.test.ts` přes druhy z registru, ne jen přes značky.
16. Nástroj Značka 2D je v paletě na konci skupiny Kreslit 2D (jen v hlavním okně), ne v Popisu: Popis má sudý počet
    nástrojů a další by přidal řádek a sbalil paletu (v 1000 px by zmizela Čára). Kreslit 2D má lichý počet.

## Z2 – okno Knihovna › Značky 2D (`?flags=znacky-menu`, 2026-12-21)

Rozhodl Code (k potvrzení):

17. Zkratka **Shift+Z** (Shift+S zůstává Schodišti); druhé Shift+Z při aktivní Značce otevře okno.
18. Rám okna je společná **Knihovna** s kartami Nábytek | Značky 2D (zadání); maketa A má hlavičku „Značky 2D“.
    Nábytek je zatím prázdný text, přijde v další etapě.
19. Naposledy použité jsou jen v paměti relace (nejvýš 8), neukládají se do projektu.
20. Zdroje Vestavěné a Kancelář jsou zatím prázdné (sada programu a kanceláře přijde se Z3); vše je „Projekt“.
21. „Upravit čáry a barvy…“ je zatím neaktivní, „Importovat DXF…“ viz Z4; přejmenování kategorie
    přes jednoduché zadání textu prohlížeče.
22. Nástroj zůstává na konci Kreslit 2D (shoda s maketou); ikona palety zůstává dosavadní.
23. Poměr / natočení / skupina v info boxu nástroje odloženy; info box má vzor ▾, naposledy použité a
    „Všechny značky…“.

### Maketa × program

| Prvek makety A | Kde v kódu | Shoda |
| --- | --- | --- |
| Hlavička s názvem, nápověda kliku, ✕ | `ui/library/LibraryDialog.tsx` | ano (název „Knihovna“ + karty, viz 18) |
| Hledání značek | `kit.tsx › SearchBox` | ano |
| Naposledy použité s počtem | `SymbolsTab.tsx › Side` | ano |
| Oddíl Výkresové / Modelové s ikonou, popisem a počtem | `kit.tsx › SideSection` | ano |
| Kategorie s počty, výběr zvýrazněný | `kit.tsx › CategoryRow`, `library.css` | ano |
| + Nová kategorie | `SymbolsTab.tsx › NewCategory` (`symbolCategory.create`) | ano |
| Záhlaví „Výkresové značky · N značek · pevná velikost“ | `SymbolGrid.tsx` | ano |
| Segment Vše / Vestavěné / Projekt / Kancelář | `SymbolGrid.tsx` | ano (obsah jen Projekt, viz 20) |
| Malé / velké dlaždice | `SymbolGrid.tsx`, `library.css` (velké 4 sloupce při ≥ 1600 px) | ano |
| Skupiny po kategoriích s počtem | `SymbolGrid.tsx › groups` | ano |
| Dlaždice: náhled 4 : 3, název, rozměr, zdroj, ⋯ | `kit.tsx › Tile`, `SymbolPreview.tsx`, `SymbolMenus.tsx` | ano |
| Kresby náhledů (plné šipky, texty) | ukázková data | ne – ukázka má jednodušší vymyšlené značky |
| Patička: Importovat DXF…, Nová značka…, nápověda ⋯, Zavřít | `LibraryDialog.tsx › Foot` | ano (DXF neaktivní) |
| Tmavý vzhled | téma programu | podle nastavení motivu |
| Info box nástroje (maketa kap. 2) | `ui/infobox/NewSymbolInfo.tsx` | částečně (viz 23) |

Snímky programu: `docs/znacky-z2-snimky/Z2-okno-1920.png`, `Z2-okno-1366.png`, `Z2-menu-*.png`,
`Z2-nastroj-*.png`; maketa: `A-1920.png` ve složce makety.

**Schváleno 2026-12-21 („Z2 OK“):** přepínač `znacky-menu` je výchozně zapnutý (`defaultOn` ve `flags.ts`); kód přepínače se odstraní později.

## Z3 – předměty po J8 (náhled `nahledy/znacky-z3`, 2026-12-21)

Akceptační list (`docs/navrh-znacky-2d.md` kap. 13):

1. Šablony umyvadlo, WC, vana: funkce zařizovací předmět, IfcSanitaryTerminal, výkaz Zařizovací předměty.
2. Osa odpadu se ve výchozím stavu nekreslí (pokyn uživatele 2026-12-22). Zapnutá v nastavení zobrazení je v řezu
   a pohledu čerchovaně ve výšce `drain` (550) a změna `drain` ji posune; v půdorysu ani u židle osa není.
3. Info box typu › Upravit v Editoru 2D otevře blok značky (jen shora) s podkladem; Hotovo uloží vlastní značku,
   Obnovit generovanou ji vrátí. Malý editor značek zrušen.
4. Nástroj Předmět: šablony ve skupinách Nábytek / Zařizovací předměty / Doplňky a spotřebiče / Vlastní.
5. AI: `itemType.editSymbol` → `draft.*` → `itemType.applySymbol` (scénář `scenario-znacky-z3`).

Rozhodl Code (k potvrzení):

24. Bez přepínače (je jich už 5 a SCHEMA 139 ho stejně neschová); bránou je náhled.
25. Osa odpadu se počítá z parametru předmětu `drain`, ne ze značky; jen předměty s funkcí zařizovací předmět
    a číselným `drain` (radiátor má funkci, ale osu ne).
26. Značka typu jen pohled shora (`planSymbols` zůstává); značky po směrech, štafáž a vrstva Doplňky z J8 nepřeneseny.
27. Skupina šablony podle její funkce; „Doplňky a spotřebiče“ = vše, co není nábytek ani zařizovací předmět.
28. Hotovo v Editoru 2D zruší výběr ve výkresu (jako u ostatních bloků).

### Z3 opravy – přichytávání předmětů (připomínka uživatele 2026-12-21)

Akceptační list (testy `packages/core/src/item/snap.test.ts`, e2e `apps/web/e2e/predmety-prichyceni.spec.ts`):

1. WC odtažené od stěny a přetažené zpět (puštěné 30 mm před lícem) dosedne zády na líc; podél stěny jde
   volně (e2e v ukázce `zarizovaci-predmety`, test 1).
2. Nástroj Předmět: umyvadlo vkládané 50 mm od líce se posune zády na líc (test 2).
3. Předmět u jiného předmětu se přichytí bokem k boku a zarovná (test 3); stejně ke skříni.
4. Skříň se přichytí i k boku volně stojícího předmětu (hrany předmětů jsou ve společných hranách, test 4).
5. Daleko od hran se posun nemění; Alt přichycení vypne (test 5).

Rozhodl Code (k potvrzení):

- Předměty používají tentýž mechanismus jako skříně (`cabinet/snap.ts`, STAV-nabytek 5 a 19): hledá se
  rovnoběžná hrana stěny, skříně nebo volného předmětu do 12 px, přichytí se jen **posunem**. Předmět uložený
  ve skříni nebo na ploše se nepřichytává a není hranou pro ostatní (stojí na hostiteli).
- **Natočení se při přichycení nemění** (Archicad: objekt drží úhel z info boxu, „Magic Wand“/natočení je
  samostatný krok; Revit natáčí jen hostované rodiny na plochu). U šikmé stěny uživatel natočí předmět
  v info boxu nebo mezerníkem, pak se přichytí; automatické natáčení by nečekaně měnilo zadaný úhel.
- Nástroj Předmět: přednost má přichycení k hraně (záda na líc, bok k boku); když žádná hrana blízko není,
  bod chytí běžné body přichycení (osnap). Popisek u kurzoru „Přichyceno k hraně“.
- Ukázka `zarizovaci-predmety`: předměty stály zády na ose zdi (v ní); nově stojí na vnitřním líci, vana
  zády ke stěně (natočení 270°).

### Z3 schváleno (2026-12-21)

Uživatel: „zařizovací předměty asi ok, jenom je potřeba, aby se přichytávaly“; po opravě přichytávání:
„zařizovací předměty se zachytávají“. Náhled `nahledy/znacky-z3` sloučen do main (SCHEMA_VERSION 139).

## Z4 – import DXF (schváleno 2026-12-22, zapnuto natrvalo)

Formát dat se nemění. Čtečka `packages/core/src/dxf/` (bez závislostí), příkaz `dxf.import`, dotaz `dxf.inspect`,
most `dxf_importFile`, dialog `apps/web/src/ui/library/dxf/`, ukázka `?ukazka=znacky-dxf`.

Akceptační list (`docs/navrh-znacky-2d.md` 9.1, 9.3, 14; `docs/navrh-editor-2d-1.md` část 7):

1. Soubor výrobce s bloky WC (půdorys, pohled, bok) → zaškrtnuté bloky = samostatné značky ve zvolené kategorii,
   směr odhadnutý z názvu, čáry s pery a barvami.
2. Jednotky z hlavičky, jinak odhad; dialog je umí změnit a velikost se hned přepočte.
3. Barvy ACI i true color, hladina × barva → pero, barva, typ čáry, vynechat; „vše černě“; jedna tloušťka pro vše.
4. Oblouky z `bulge`, elipsy a splajny; vložené bloky s měřítkem, zrcadlením a otočením i vnořené.
5. Čeština: `$DWGCODEPAGE` (1250), UTF-8 i `\U+XXXX`.
6. Co se nenačte (kóty, 3D, obrázky, vypnuté hladiny), je vypsané s počty.
7. DWG, binární, poškozený nebo příliš velký soubor → srozumitelná hláška, model beze změny.
8. AI udělá totéž příkazem (scénář `scenario-znacky-dxf`); jeden krok Zpět.

Rozhodl Code (k potvrzení):

29. Kódování: platné UTF-8 má přednost, jinak kódová stránka z hlavičky.
30. Pero podle tloušťky čáry ve zdroji (nejbližší ze 7), bez údaje 0,25 mm.
31. ACI 7 a bílá = černá; „Vše černě“ nechá barvu výplní.
32. Výška textu na papíře = výška ve výkresu v 1 : 50 (jen modelové, 1–20 mm); natočení textu se nepřenáší.
33. Elipsy a splajny se převedou na navazující oblouky; vzor šrafy na nejbližší šrafu podle úhlu.
34. Bez jednotek v hlavičce: rozměr do 10 = metry, do 300 = centimetry, jinak milimetry; do 300 mm = výkresová.
35. Bod vložení: počátek bloku; leží-li daleko od kresby, střed dole (pohled zepředu) nebo střed (ostatní).
36. Cílový rozměr jen u jedné značky, u více platí společný poměr.
37. Obsahuje-li výkres jen vložené bloky, předvyberou se bloky a měřítko vložení se ignoruje; shodné čáry se zahodí.
38. Vypnuté a zmrazené hladiny a Defpoints se nenačítají (jsou ve výpisu).
39. Meze: 20 MB, 5 000 prvků a 60 000 bodů na značku, 60 000 prvků na celý soubor, vnoření 16, 2 000 obrysů
    jedné šrafy.
40. Název jediné značky: jméno bloku, u celého výkresu jméno souboru; směr se bere ze jména bloku.
41. Dialog nemá maketu od Fable – rozvržení podle okna Knihovna; „Zkušební soubor DXF“ je jen v ukázce.
