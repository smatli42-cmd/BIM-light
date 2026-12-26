# Katalog – okna a dveře (etapa 4)

Rozhodnutí, datový tvar a fáze oken a dveří. Rozbor jiných programů a českých zvyklostí je
v `docs/okna-dvere-rozbor.md`; stav práce v `docs/STAV-okna-dvere.md`. Vychází z rozhodnutí sekce 2
(`rozhodnuti-koncepce-model-zobrazeni.md`), základů 4, 5, 11, 16, 18, 19, 21 a z okna nastavení složitého
prvku (`koncepce-rozhrani.md`, část 1 bod 3). Body označené **[Code]** rozhodl Claude Code podle Revitu /
Archicadu – k potvrzení uživatelem.

## 1. Model

1. **Okno a dveře = výplň otvoru** (základ 19, IFC IfcRelFillsElement). Otvor (`opening`) zůstává jediným
   prvkem, který stěnu vyřízne; výplň se ukládá u otvoru jako `opening.fill` = { typ, strana otvírání,
   zrcadlení }. Otvor bez výplně je dál prázdný otvor / nika. **[Code]** Proč ne samostatný prvek: otvor už
   umí posun se stěnou, kopie, skupiny, výběr, kóty a podlahu pod dveřmi – výplň to zdědí. V IFC se z otvoru
   s výplní vyexportují dva objekty (IfcOpeningElement + IfcWindow / IfcDoor) s odvozeným GlobalId.
2. **Typ okna / dveří** (`model.windowTypes`, IfcWindowType / IfcDoorType) = sada parametrů se značkou
   (O1, D1…): druh (okno / dveře), rozměr stavebního otvoru, připojovací spára, tvar, rám, křídlo,
   mřížka polí s otevíráním, osazení, ostění, parapety, nadpraží, překlad, práh, zábradlí, vlastnosti
   (Pset), zobrazení. Typ je kopie šablony s odkazem na původ (základ 21, `library`).
3. **Instance** = otvor: poloha po stěně, parapet (spodní hrana nad spodkem stěny), stav, varianta;
   u výplně navíc **strana otvírání** (`openSide`: referenční / protilehlý líc stěny – Revit Flip Facing)
   a **zrcadlení** (`mirror`: levé ↔ pravé – Revit Flip Hand).
4. **Rozměry: typ určuje stavební otvor.** Šířka a výška otvoru se při přiřazení typu a při změně typu
   přepíšou z typu (jako tloušťka stěny z typu stěny). Rám = otvor − 2 × spára (u dveří dole bez spáry).
   **[Code]** Revit má rozměr v typu, Archicad u instance; rozhodnutí 2 říká „instance = poloha, parapet,
   stav“, proto typ. Jiný rozměr = nový typ (Duplikovat).
5. **Strana a ruka:** okno se otvírá dovnitř – `openSide` = vnitřní líc; levé / pravé u okna pohledem
   zevnitř, u dveří pohledem ze strany otvírání (ČSN EN 12519). Mřížka polí se ukládá **při pohledu ze
   strany otvírání** (zevnitř); editor ukazuje Zvenku i Zevnitř (zrcadlově). **[Code]**
6. **Osazení v tloušťce stěny** (Archicad Reveal depth, Ardit „od vnějšího líce“): vztažné místo
   `střed` (výchozí) / `vnější líc` / `vnější líc jádra` / `vnitřní líc` + odsazení (mm) k vnějšímu líci rámu.
   Vnější = strana proti straně otvírání. Při změně tloušťky stěny se poloha přepočítá (základ 4).

### Kování (doplněk uživatele 2026-11-29)

6a. **Kování = parametr typu** `hardware`: klika / madlo (bez, okenní klika, klika–klika, klika–koule, madlo,
    posuvné madlo, mušle), rozeta / štít, zámek (bez, obyčejný, cylindrická vložka FAB, WC), počet závěsů,
    výška kliky (dveře výchozí 1050 mm nad spodkem otvoru; okno 0 = střed křídla), samozavírač,
    mikroventilace, dětská pojistka, výrobek (text). Strana kliky se neukládá – je vždy proti závěsům pole
    (levé / pravé podle ČSN EN 12519, sleduje zrcadlení). Výchozí hodnoty podle šablony. **[Code]**
6b. **Kresba:** v půdorysu se kování nekreslí (praxe ČSN 01 3420 v 1:100 i 1:50, Revit / Archicad stejně);
    ve 3D vždy, bez ohledu na podrobnost stylu (pokyn uživatele 2026-12-26), stejně v 3D náhledu editoru
    a v IFC (klika jako rozeta + páka, koule, madlo jako trubka). **[Code]**
6c. **Výpis:** sloupec Kování (text); IFC: vlastnost v Pset typu až s knihovnou kování (později).

## 2. Mřížka polí (základ 18)

7. **Mřížka = strom dělení** (`panel-grid/`): uzel je buď **pole**, nebo **dělení** na sloupce / řady
   s velikostmi (mm, nebo „zbytek“ rovným dílem) a šířkou sloupku / příčky (výchozí = šířka rámu, 0 = štulp).
   Stejný strom použije později skleněný plášť a výplně zábradlí – mechanismus nezná okno.
8. **Pole** nese výplň (sklo / plné / žádná) a **otevírání**: pevné v rámu, pevné křídlo, otvíravé,
   sklopné, otvíravě-sklopné, vyklápěcí, kyvné, posuvné, zdvižně-posuvné (HS), dveřní otvíravé, dveřní
   posuvné; závěsy vlevo / vpravo (u posuvného směr posunu). Křídlo má vlastní šířku profilu.
9. Dělení klikem (editor): nástroj Sloupek / Příčka klikem do pole rozdělí pole v místě kliknutí; výběr pole
   a změna otevírání. Příkazy `windowType.splitPanel`, `windowType.setPanel`, `windowType.mergePanel`,
   `windowType.setGrid` (celý strom), **Převzít členění** = `windowType.copyGrid` z jiného typu.

## 3. Tvar, ostění, parapety, nadpraží

10. **Tvar okna** (horní hrana, Ardit „Horní hrana“): rovný, půlkruh (oblouk se vzepětím ½ šířky), segment
    (vzepětí), šikmý (vyšší vlevo / vpravo o vzepětí), kruh (průměr = šířka, výška = šířka). Otvor ve stěně
    má stejný tvar (zvětšený o spáru). ⏳ lichoběžník, trojúhelník.
11. **Ostění** zvlášť **vně** a **uvnitř**: rovné / zalomené (polodrážka – otvor u líce užší o šířku ozubu
    do hloubky ozubu, okno za ozubem) / šikmé (otvor se od okna k líci rozšíří o šířku). Platí vlevo /
    vpravo / nahoře (zaškrtnutí). Půdorys a 3D: přesně; šikmé a zalomené nadpraží ve 3D schodovitě po
    pásech (jádro 3D řeže otvory svislými hranoly). **[Code]**
12. **Parapety:** vnitřní deska (tloušťka, přesah přes vnitřní líc, výchozí 30) a vnější plech (přesah
    přes vnější líc, výchozí 50); jen u okna s parapetem > 0. Délka = šířka otvoru + zapuštění do ostění
    (výchozí 0). Vykreslí se v půdorysu i 3D.
13. **Nadpraží** sleduje tvar okna. **Překlad** = údaj typu (výrobek / popis, výška) pro výpis; ⏳ kresba
    v řezu.
14. **Dveře:** rám = zárubeň (šířka a hloubka profilu), práh (výška, 0 = bez prahu), tloušťka křídla.
    Podlaha pod dveřmi (`floorSplit`) dál funguje; dělicí linie = rovina křídla. ⏳ obložková zárubeň
    přes líce.
15. **Zábradlí francouzského okna** (ČSN 74 3305): výška (výchozí 1000 nad spodkem otvoru), na vnější straně;
    ve 3D madlo a dvě příčle.

## 4. Kresba (základy 5, 11, 29, 32)

16. **Půdorys** podle ČSN 01 3420, ve třech podrobnostech, pera a barvy jen z funkce grafiky (kategorie
    Okna / Dveře): **hrubá** – rám jako obdélník přes hloubku rámu, u dveří křídlo čárou a oblouk;
    **střední** – rám, sklo (jedna čára), parapety, křídlo a oblouk otvírání, práh; **jemná** – navíc křídla
    oken (profil) a zábradlí. Okno / dveře celé nad rovinou řezu = čerchovaně se dvěma tečkami, celé pod ní = čárkovaně (jedno pravidlo pro
    všechny otvory, rozhodnutí 2; nad řezem změněno 2026-12-06 rozhodnutím uživatele U1, opraveno téhož dne na dvě tečky, zdroj skripta ČVUT FA). Posuvné dveře: křídlo u líce + šipka.
17. **Popis** u otvoru (Ardit značka, Archicad Marker): značka typu a pod ní „š × v“ (stavební otvor),
    u okna „P = parapet“; písmo v mm na papíře (základ 29), zapíná se v sadě zobrazení. **[Code]**
18. **Pohled na okno** (editor, výpis, fasáda): rám, křídla, sklo, značky otvírání (rozhodnutí
    uživatele 2026-12-11, STAV-okna-dvere 42): vychází z rohů u závěsů, vrchol uprostřed strany kliky; sklopné
    ze spodních rohů, vrchol nahoře; posuvné šipka. Pohled zvenku: čárkovaně (otvírání dovnitř).
19. **3D těleso** z jádra: rám, sloupky, příčky, křídla, sklo (průhledné), parapety, práh, zábradlí; barva
    rámu z typu, sklo z materiálu Sklo. Kruh a oblouk po úsecích.
20. **Řez** oknem: obrys rámu a skla v rovině řezu (zjednodušeně), parapety; ⏳ profily, překlad.

## 5. Rozhraní (koncepce rozhraní)

21. **Nástroj Okno (W) a Dveře (D)** – na liště, info box nástroje = výběr šablony / typu projektu, parapet,
    strana otvírání. Vkládání klikem na stěnu (přichytávání ke středu, k hranám, dočasné kóty k sousedům),
    strana otvírání podle polohy kurzoru (která polovina stěny), **mezerník** obrátí levé / pravé, Shift
    stranu. Šablona se při prvním použití zkopíruje do projektu jako typ (O1, D1… další volná značka).
22. **Info box vybraného okna** – přepínač **Instance / Typ** (Ardit): instance = poloha, parapet, strana,
    zrcadlení, stav; typ = název, značka, počet instancí, Duplikovat, Vybrat instance, Smazat typ, rozměry,
    členění (text + „Upravit…“), osazení, parapety, ostění, tvar, překlad, vlastnosti Pset, zobrazení.
23. **Editor okna / dveří** = režim pracovního okna (Ardit): lišta **Výběr / Sloupek / Příčka**, **Zvenku /
    Zevnitř**, přepínač **Pohled / 3D**, **Hotovo**. Uprostřed pohled s kótami a značkami otvírání, nebo
    **3D náhled** (otáčení myší). Vpravo panel Členění (rám, sloupky, pole: otevírání a závěsy, velikost),
    Otvor (šířka, výška, tvar), Zrušit členění, Převzít členění. Každá změna = příkaz typu (Undo).
    Otevře se tlačítkem „Upravit…“, dvojklikem na okno, z editoru typů.
24. **Editor typů → záložka Okna a dveře**: seznam typů (Okna / Dveře), náhled pohledu, Nový ze šablony,
    Duplikovat, Smazat nepoužitý, Upravit v editoru.

## 6. Výstupy

25. **Výpis oken a dveří** = obecný výkaz (základ 8), zdroj `windows`: značka, druh, typ, podlaží, počet,
    otvor š × v, rám š × v, parapet, tvar, otevírání (text), strana (L / P), materiál a barva rámu,
    výrobek, překlad, Pset (Uw, požární odolnost, bezpečnost…), stav. Výchozí výkaz „Výpis oken a dveří“
    seskupený podle značky.
26. **IFC**: IfcWindow / IfcDoor (PredefinedType WINDOW / DOOR, OperationType), IfcWindowType / IfcDoorType,
    IfcRelFillsElement k IfcOpeningElement, IfcWindowLiningProperties / IfcDoorLiningProperties (hloubka
    a tloušťka rámu), IfcWindowPanelProperties (otevírání po polích), Pset_WindowCommon / Pset_DoorCommon,
    tvar jako zjednodušené těleso (obal rámu).
27. **AI** (základy 6, 15): vše příkazem – `opening.setFill`, `opening.flip`, `windowType.*`; dotazy
    `window.list` (instance), `windowType.list` (typy), `windowTemplate.list` (šablony); scénář
    `ai/scenario-windows.test.ts`.

## 7. Fáze

- Kování: data v F1, 3D v F2, info box a editor v F3, výpis v F4 (doplněno 2026-11-29).
- **F1 jádro:** typy, mřížka polí, šablony, výplň otvoru, otvor tvaru okna, ostění a parapety v geometrii,
  příkazy, dotazy, migrace, AI scénář.
- **F2 kresba:** půdorys ČSN ve 3 podrobnostech, popis, pohled na okno, 3D tělesa, řez.
- **F3 rozhraní:** nástroje Okno / Dveře, info box Instance / Typ, editor se 3D náhledem, záložka v editoru
  typů, Převzít členění.
- **F4 výstupy:** výpis oken a dveří, IFC, okna a dveře v ukázkovém domě (i francouzské okno v podkroví).

## 8. Později

Střešní okno (kolmo ke střeše, základ 19), šambrány, příčky ve skle, stínění (žaluzie, rolety), knihovna výrobků kování,
obložková zárubeň přes líce, lichoběžník / trojúhelník, rohové okno, vlastní 3D výplň (OBJ / GLB, AI
skript – rozhodnutí 2), výškové kóty parapetu a nadpraží v řezu, překlad v řezu, sluneční maska okna
(Ardit; jádro `sun/` už počítá polohu slunce), klasifikace a dokumenty u prvků.
