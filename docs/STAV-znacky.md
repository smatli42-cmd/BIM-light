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
