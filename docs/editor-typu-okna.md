# Editor typů – Okna a dveře (varianta A): stav a rozhodnutí

Zadání `docs/maketa-editor-typu.md`, varianta A. Schváleno a zapnuto natrvalo 2026-12-22 (starý formulář typů
oken a dveří smazán), ukázka `?ukazka=editor-typu-okna`. Změny jdou dnešními příkazy `windowType.*`; formát dat beze
změny. První část = celé okno kromě úpravy členění v náhledu a změny info panelu.

## Kde co je

- `apps/web/src/ui/type-editor/shell/` – kostra pro všechny druhy typů: seznam, hlava, pruh s počtem, náhled, přepis
  kóty, sekce. O druhu typu nic neví, dostane `TypeView`, `TypeSection` a `DimField` (`types.ts`).
- `apps/web/src/ui/type-editor/window-types/` – obsah pro okna a dveře. Tabulka „pole × klíč míry × pohled“ je
  `fields.ts`, věty pod náhled `help.ts`, souhrny `summary.ts`, sekce `sec-*.tsx`.
- `apps/web/src/ui/window-picture/` – kresby z dat typu (pohled, půdorys, řez, řez střechou, 3D, dlaždice).
- `apps/web/src/ui/field-picture/` – společné s panelem trámů; přibylo `box-order.ts` (přesné pořadí kvádrů).

## Rozhodl Code (k potvrzení)

1. **Šikmé ostění** jde vždy až k rámu, pole hloubky má jen zalomené (0 = k rámu). Bezrámové okno tvar ostění
   nepoužívá, místo voleb je věta.
2. **Dveře** v náhledu nemají spodní rám ani spáru u podlahy (jako jádro); vnitřní se kreslí v příčce 140 mm.
3. **Zvenku** je pohled zrcadlově, s vnějším parapetem a bez okenní kliky. V půdorysu a řezu přepínač strany
   vrátí Pohled.
4. **Záložka náhledu** se přepne i otevřením sekce; klik na díl sekci otevře bez přepnutí pohledu.
5. **Nabídka Nový** má všechny šablony programu (maketa 18, program 33 – hlavně rozměry střešních oken).
6. **Rozměrový kód** střešního okna vyplní i šířku a výšku otvoru (rám + 2 × spára); vlastní kód je jen text.
   Seznam ukazuje u střešního okna rozměr rámu.
7. **Vybrat kusy** okno nezavře, tlačítko pak ukazuje „Kusy vybrané“. Bez vybraných kusů je první volba kopie
   šedá s důvodem.
8. **Barva rámu**: šest pojmenovaných odstínů a vlastní; materiál a kód mají „Jiný…“ s textem. Nabídka klik podle
   druhu (okno / dveře), nastavená hodnota se ukáže vždy.
9. **Rozepsaná hodnota** se kreslí zkušebním během příkazu; nepovolená nechá poslední správný obrázek.
10. **Míra, kterou typ nepoužívá** (tloušťka plného křídla u prosklených dveří, závěsy kyvného okna), má pod polem
    větu proč a v náhledu se nezvýrazní.
11. **Ctrl+Z** v okně nevrátí nic staršího než jeho otevření; při psaní v poli vrací text pole.
12. **Tlačítko Hotovo a přepínač ⇄** v okně nejsou (změny platí hned); dovnitř grafického editoru vede *Upravit
    členění…*. Druhy typů, které se nevejdou do hlavy, jsou pod *Další ▾*.
13. **3D tvarovaných oken** (oblouk, kruh, šikmé) řadí plochy po kouscích, na hraně oblouku může být drobný zub;
    obdélníková okna jsou přesně.
14. **Zámek a samozavírač** jsou i u oken (dnešní formulář je tam také má).
15. **Popisky…** otevře výchozí typ popisky okna (*window.tag*) nebo dveří (*door.tag*) v editoru popisek.

## 2. část: členění v náhledu a info panel

Schváleno a zapnuto natrvalo 2026-12-23, ukázka `?ukazka=editor-typu-okna-2`; formát dat beze změny. Grafický
editor oken a starý formulář typu v info boxu jsou smazané; dvojklik, Ctrl+T a `app_editor` (`graphic`) otevírají
Editor typů na sekci Členění.

- `ui/type-editor/window-types/grid/` – nástroje, vrstva nad obrázkem (`Overlay`), myš a klávesy (`use-stage.ts` přes
  službu `interaction`), dělení (`divide.ts`), převod obrazovka × typ i pro pohled zvenku (`stage-map.ts`), sekce.
- `ui/window-panel/` – info panel: `pieces.ts` (vybrané kusy a společné hodnoty), `SelectedPanel`, `NewPanel`, sekce.
- Jádro: `windowType.setSplit` má `part`, cíle přichycení `divideTargets`; `roofWindow.update` a `fitRafters` berou
  `ids`, `update` i `status`; `opening.setTag` a `opening.renumberTags` platí i pro střešní okna.
- Společný info box (smíšený výběr s jinými prvky, celá skupina) dál ukazuje hodnoty kusu z
  `infobox/WindowInfo.tsx` a `roof-window/RoofWindowInfo.tsx`; panel `window-panel/` je jen pro samotná okna a dveře,
  nebo samotná střešní okna.

### Rozhodl Code (k potvrzení)

16. **Strana pohledu** se při otevřeném členění přepíná klikem na popisek „pohled zevnitř ⇄“ v rohu obrázku;
    místo přepínače v liště jsou nástroje.
17. **Číslo při tahu** = velikost dílu vlevo (nahoře) tak, jak je vidět. Myší je nejmenší díl 150 mm, číslem 50 mm;
    co se nevejde, se nezapíše a program řekne proč.
18. **Velikost dílu** v poli je stejné číslo jako v kótě: krajní díl od hrany otvoru, vnitřní od osy k ose. Platí
    to i u dělení uvnitř jiného dílu. Obrázek počítá díly stejně jako jádro (rám přímo na ostění, bez spáry), takže
    kóta v okně sedí s půdorysem; O4 má proto 723 / 653 / 723 (maketa 727 / 647 / 727). Platí i bez přepínače.
    Pole uvnitř dvojího dělení (sloupky pod nadsvětlíkem) má v sekci šířku i výšku číslem; maketa ukazuje jen šířky.
    Nízké pole (do 700 mm) nad zbytkem se v souhrnu jmenuje nadsvětlík, vyšší jen „2 díly nad sebou“.
19. **Delete** v okně zruší vybraný díl a jeho místo dostane soused; ze dvou dílů zbude první. Prvky v půdorysu nesmaže.
    **Další sloupek** v řadě přidá díl vedle, ne díl v dílu; stejně široké díly jsou „zbytek“ a drží se stejné i po
    změně šířky okna (příkazy `splitPanel` s `inRow`, `mergePanel` s `part`; bez nich se chovají jako dřív).
20. **3D** v okně se otáčí tahem a přibližuje kolečkem; nahrazuje prostorový náhled grafického editoru.
21. **Převzít členění** nabízí všechny typy projektu, stejný druh první.
22. **Levé / pravé** obrátí jen kusy, které tu stranu nemají. Dvoukřídlé okno není levé ani pravé (tak to počítá
    i jádro), dlaždice proto ukazují celé okno *jako typ* a *zrcadlově*; maketa má u O2 „levé / pravé“.
    *Obrátit* = otevírání na druhou stranu stěny.
23. **Podlaha a tvar otvoru** (dřív Podlaha a ostění) je sekce navíc (maketa ji nemá): výška dveří nad podlahou, podlaha v otvoru, ostění
    a parapety v obloukové stěně. Ukáže se jen, když je co nastavit.
24. **Zobrazení** má navíc *Seskupit* a *V půdorysu* – oboje umí dnešní info box, jinde by chybělo.
25. **Různé typy ve výběru:** místo náhledu obrázky typů s počty (jako u trámů), klik nechá vybrané jen kusy typu.
    Okna a dveře najednou typ nemění.
26. **Nové kusy:** parapet z panelu platí do změny typu; nový typ vrátí parapet podle typu. Šablona, ze které
    už v projektu typ je, se ukáže jako tento typ.
27. **Kopie typu** z panelu editor neotevře; kusy ji hned mají.
28. **Mezerník** ve Výběru přehodí levé a pravé u vybraných oken a dveří (dřív nedělal nic).
29. **Střešní okna** sdílejí řadu značek O s okny; dvě stejná označení už nejdou zadat a přečíslování je bere také.
30. **Enter nebo volba z nabídky** v panelu vrátí klávesy výkresu, takže mezerník a Ctrl+Z fungují hned.
