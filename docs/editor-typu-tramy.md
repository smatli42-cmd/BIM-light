# Editor typů – Trámy a Zábradlí: stav a rozhodnutí

Zadání `docs/maketa-editor-typu-ostatni.md`, oddíly 2.4, 2.5 a krok 3 z oddílu 6. **Schváleno
uživatelem 23. 12. 2026, zapnuto natrvalo**, starý formulář je smazaný. Ukázka `?ukazka=editor-typu-tramy`. Formát dat
151 má nová pole (jedno zvýšení `SCHEMA_VERSION`, bez převodu): u typu trámu `startCut`, `endCut`, `role`, `description`,
`ifcClass`, u typu zábradlí `description`.

## Kde co je

- `apps/web/src/ui/type-editor/member-types/` – okno v kostře `shell/`: `MemberShell.tsx` společný základ, `head.tsx`
  hlava a ⋯, `*-fields.ts` číselná pole, souhrny a věty, `*-views.ts` seznam a pohledy, `*-sections.tsx` sekce,
  `*-kind.tsx` popis druhu a Nový ▾.
- `apps/web/src/ui/beam-picture/`, `ui/railing-picture/` – kresby. Zakončení a prvky krovu kreslí panel trámu
  (`ui/beam-panel/`), druhé kresby nejsou.
- `packages/core/src/beam/type-defaults.ts` výchozí hodnoty nového trámu, `type-data.ts` hmotnost, třída a IFC,
  `type-holders.ts` kdo typ drží; `type-cut/railing.ts` vzorek zábradlí na schodech.
- Příkazy `beamType.*` a `railingType.*` (`duplicate` s kusy, `delete` s náhradou, `purgeUnused`).

## Co bylo ve starém formuláři × kde je teď

| Dřív | Teď |
| --- | --- |
| Seznam typů, hledání, počet použití | seznam vlevo se skupinami, miniaturou a počtem |
| Značka, název, Duplikovat, Smazat | hlava typu, mazání v ⋯ (použitý typ jde nahradit jiným) |
| Trám: nový podle vzoru z knihovny | Nový ▾ s obrázky; „vlastní 100 × 160“ bez vzoru |
| Trám: tvar profilu, šířka, výška, tloušťky | Průřez |
| Trám: materiál | Materiál, navíc třída a hmotnost |
| Trám: náhled průřezu | pohled Průřez; přibyl Z boku, V krovu a 3D |
| Zábradlí: nový z knihovny | Nový ▾ s obrázky |
| Zábradlí: profil madla, šířka, výška průřezu | Madlo; u trubky jediné pole Průměr |
| Zábradlí: profil sloupku, průřez, „0 = bez sloupků“, rozteč | Sloupky a kotvení |
| Zábradlí: kotvení, délka kotvení, místo na stupni | Sloupky a kotvení, dlaždice |
| Zábradlí: výplň, mezera, průřez, spodní mezera | Výplň |
| Zábradlí: přesah na začátku a na konci, zakončení | Konce madla |
| Zábradlí: náhled a obrázky voleb nad poli | pohledy Pohled, Řez, Na schodech, 3D |

Nové: materiál madla, sloupků a výplně, popis do výpisu, třída IFC trámu, kopie jen pro vybrané kusy, úklid.

## Rozhodl Code (schváleno s funkcí)

1. **Pořadí zakončení** nového trámu: zadané v příkazu > napojení na prvek, na kterém konec leží > výchozí z typu.
   Zakončení vázané na jiný prvek se hledá do 500 mm od konce; když tam nic není, konec je kolmý.
2. **Pod úhlem** má navíc pole „Úhel od kolmého řezu“ (výchozí 30°); maketa ho nekreslí.
3. **Prvek krovu** nemusí být zadaný – pak ho určuje nástroj Trám. Odkaz „Nechat na nástroji Trám“ volbu zruší.
4. **Třída IFC** je výchozí „podle prvku krovu“: krokev i vaznice jsou `IfcMemberType`, trám `IfcBeamType`.
   Maketa ukazuje `IfcBeamType` i u krokve a vaznice. U zábradlí je jediná možná, proto je jen napsaná.
5. **Materiál** se jmenuje podle knihovny programu („dřevo C24“), maketa píše „smrk C24“. Zábradlí má v knihovně
   „ocel“, ne nerez.
6. **Příčle nahoře a dole kolem prutů** nejsou: program je nekreslí ani ve výkresu a 3D, náhled je proto neukazuje.
7. **Vzorek schodů** má tolik stupňů, aby vyšly dvě pole podle rozteče; sloupek stojí na každém n-tém stupni a vždy na
   posledním, jako ve stavbě. Madlo má přesah i nahoře. Maketa má pět stupňů a horní přesah nekreslí.
8. **Délka kotvení** se měří od horní hrany podlahy, protože tak ji počítá program; v maketě začíná pod podlahou.
9. **Sloupky kotvené z boku** jdou v Pohledu přes čelo desky a nemají patku; maketa kreslí patku i u nich.
10. **Lanka v seznamu** jsou „lanka po 100“, ne počet: ten závisí na výšce kusu.
11. **Náhrada při mazání** se týká i sloupků schodiště a nastavení krovu; trámy z generátoru se s náhradou dál
    přepočítávají. Trám z generátoru, který dostane **kopii** typu, se zamkne, aby ho krov nevrátil.
12. **Skupina „Ostatní“** v seznamu trámů je pro jiné materiály než dřevo a ocel; prázdná se neukazuje.
13. **Věta o přesahu** v Koncích madla („platí na koncích na rameni schodů“) je navíc proti maketě.
14. **Nový typ zábradlí ze vzoru** je vždy čistý vzor z knihovny. Dřív se kopíroval typ v projektu i s úpravami;
    platí všude, příkaz je společný.
15. **Výchozí prvek krovu** převezme nástroj Trám, když typ vybereš v panelu nebo ho změníš v editoru.
16. **Obrázky voleb zábradlí** (`type-picture/railing-options.ts`) zmizely se starým formulářem; totéž ukazuje velký
    náhled se zvýrazněním. Schodiště je má dál.
