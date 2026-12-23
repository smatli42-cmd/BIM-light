# Editor typů – Schodiště a Vikýře: stav a rozhodnutí

Zadání `docs/maketa-editor-typu-ostatni.md`, oddíly 2.6, 2.7 a krok 5 z oddílu 6. **Schváleno 23. 12. 2026,
zapnuto natrvalo**, staré formuláře jsou smazané. Ukázka
`?ukazka=editor-typu-schodiste`. Formát dat 154 má jedno nové pole bez převodu: `description` (popis do výpisu) u typu
schodiště a vikýře.

## Kde co je

- `apps/web/src/ui/type-editor/stair-types/` – schodiště v kostře `shell/` a `member-types/`: `part-rows.ts` díly jako
  řádky (typ se skladbou i bez ní) a příkaz pro každé pole, `stair-fields.ts` číselná pole, souhrny a věty,
  `PartList.tsx`, `PartDetail.tsx`, `ends-section.tsx`, `stair-sections.tsx`, `pick-part.ts` vybraný díl.
- `apps/web/src/ui/type-editor/dormer-types/` – vikýř: `TypeCard.tsx` karta typu, `pieces.ts` typy dílů a souhrny.
- `shell/type-return.ts` cesta zpět z typu stěny nebo střechy, `shell/rows.tsx` řádky skladby společné se stěnami.
- `apps/web/src/ui/stair-picture/`, `ui/dormer-picture/` – kresby. Tvar počítá jádro: `packages/core/src/type-cut/`
  `stair.ts`, `stair-plan.ts`, `dormer.ts`, `dormer-solids.ts` nad vzorovým schodištěm a vikýřem.
- Příkazy: `stairType.duplicate` a `dormerType.duplicate` s kusy, `delete` s náhradou, `purgeUnused`,
  `stairType.setStructure`, `splitParts`, `movePart`, `copyPart`.

## Co bylo ve starém formuláři × kde je teď

| Dřív | Teď |
| --- | --- |
| Seznam typů, značka, název, Duplikovat, Smazat | seznam vlevo, hlava typu, mazání v ⋯ i s náhradou |
| Nový typ z knihovny | Nový ▾ s obrázky, skupiny „Po dílech“ a „Jednoduché“ |
| Schodiště: konstrukce, tloušťka desky | Konstrukce a díly, dlaždice a řádek dílu |
| Schodiště: nášlapy (otevřené, tloušťka, přesah, materiál) | řádky Stupnice a Podstupnice |
| Schodiště: schodnice (uspořádání, tvar, odsazení, plech) | řádek Schodnice |
| Schodiště: podesta deska / rám | řádek Podesta, u skladby díl Podesta nebo „Pokračuje na podestách“ |
| Schodiště: skladba z knihovny, díly, přidat, odebrat | Ze vzoru…, Přidat díl, Smazat; navíc pořadí a kopie |
| Schodiště: zakončení dole a nahoře | Uložení dole a nahoře |
| Schodiště: pravidla, max. výška, min. hloubka | Stupně |
| Schodiště: zobrazení v půdorysu | Kresba v půdorysu |
| Schodiště: materiál typu | Vlastnosti a výpis |
| Schodiště: obrázky voleb | pohledy Řez, Stupeň, Půdorys, 3D |
| Vikýř: tvar, typ stěny čela a bočnic, typ střechy | Tvar, Stěny, Střecha vikýře |

## Rozhodl Code (k potvrzení)

1. **Typ bez skladby** ukazuje řádky dílů své konstrukce a úpravy zapisuje do dosavadních polí, takže se nakreslená
   schodiště samovolně nezmění. Deska tak vyjde jako jeden díl Těleso podle zadání; schodnicový typ má navíc řádek
   Podesta. Ostatní pole přidá „Rozložit na díly“.
2. **Kopírovat** jde jen schodnice, ostatní díly by ležely na sobě.
3. **Vřetenový typ** nemá zvýrazněnou dlaždici konstrukce, stupně nese vřeteno. Řez, půdorys a 3D ukazují celé
   vřetenové schodiště, Stupeň rovný vzorek.
4. **Výběr dílu** přepne náhled na pohled, kde je díl vidět; klik na díl v náhledu vybere jeho řádek.
5. **Hloubka pod podlahou** „podle skladby“ ukazuje číslo z prvního schodiště typu, bez schodiště 120 mm. Záložní
   číslo pro místo bez nosné desky se zadá přepnutím na vlastní hloubku a zpět.
6. **Úhel čáry řezu** je odklon od kolmice k rameni, jak ho ukládá program; maketa píše 67° od ramene. Platí i bez
   čáry řezu, protože dělí plnou a čerchovanou část.
7. **Rovina řezu** má dvě volby: jako pohled, nebo vlastní výška.
8. **Pole navíc proti maketě:** název dílu, materiál typu ve Vlastnostech, strana bočních schodnic.
9. **Počet a horní hrana** jsou jen u schodnic pod stupni, boční schodnice má program vždy po jedné na stranu.
10. **Kresba podle jádra:** dolní líc desky má skutečný sklon a boční schodnice je v řezu za rovinou řezu. Léta dřeva se
    nekreslí, výkres je také nemá.
11. **Vikýř v náhledu** má vzorové rozměry; střecha „jako hlavní“ je ze střechy, na které stojí první vikýř typu. Se
    silnějším čelem má vzorek vyšší parapet, případně vyšší čelo, aby se okno vešlo.
12. **Karta typu:** obrázek otevře typ, název nabídne jiný. Návrat je tlačítko „‹ Zpět na VK1“ v hlavě okna; platí,
    dokud je otevřený typ, na který karta vedla.
13. **Povrch v kartě stěny** („vně omítka“) je poslední vrstva typu, jako u každé stěny.
14. **Stěna vikýře z knihovny** dostala v projektu uloženou skladbu; bez ní její vrstvy v Editoru typů nešly upravit.

15. **Rozložení typu s deskou podesty** ji nechá jako samostatný díl Podesta, takže se nakreslené podesty nezmění.
16. **Nový typ ze vzoru** (`stairType.create` s `from` nebo `assembly`) je vždy čistý vzor z knihovny. Dřív se
    kopíroval typ v projektu i s úpravami. Příkaz je společný, platí to všude; stejně to má zábradlí.
17. **Vybrat kusy** u vikýře vybere jeho stěny a střechu, protože vikýř se v modelu vybírá svými díly.
18. **Obrázky voleb schodiště** (`type-picture/` v jádře) zmizely se starým formulářem; totéž ukazuje velký náhled.
    Pole typu v info boxu schodiště zůstala, obrázky tam nebyly.

## Vrstvy stěny vikýře (opraveno 2026-12-23)

Stěna vikýře má vrstvy **zevnitř ven** jako každá jiná: běžná obvodová stěna v čele i bočnici má izolaci venku.
Referenční čára zůstala na vnějším líci (`opp-face`). Vikýř uložený dřív má typ stěny v opačném pořadí; po první
změně se přestaví s omítkou uvnitř a oknem otočeným ven. Vývojová fáze, bez převodu: založ vikýř znovu.
