# Stav – základy

Návrh `docs/navrh-zaklady.md` a maketa `docs/maketa-zaklady.md` (schváleno uživatelem 2026-12-23, ztracené bednění
je součást pasu). Zapnuto natrvalo 23. 12. 2026, ukázky `zaklady-dum` (před založením) a `zaklady` (založený dům s řezem).

## Hotovo

### Z1, kroky 1a a 1b – pasy pod stěnami (2026-12-23, schváleno 23. 12. 2026)

- **Data** (formát 155): `footings` (základ, dnes jen pas) a `footingTypes` (části po výšce: monolit, ztracené bednění,
  další stupeň), vztah `foundation` základ → stěna. Ruční hodnoty zvlášť v `manual`.
- **Jeden výpočet** `footing/foundation.ts`: tělesa pasů po výškách z napojení stěn. Berou z něj půdorys, řez, 3D,
  objemy i výkop. Pořadí přepočtu: stěny → napojení → deska → základy; pas stěnou nehýbe.
- **Příkazy** `foundation.createUnderWalls`, `footing.create / update / setType / resetManual / delete`,
  `footingType.*`, `view.create kind: 'foundation'`; **dotazy** `foundation.list / outline / excavation`.
- **Rozhraní:** nástroj Základy (Pas), okno Založit pod stěnami, info box pasu, půdorys základů (Obsah, okno, výkres,
  PDF), 3D *Jen základy* se součty.
- **Kontrola rozdílu (2026-12-23):** tři chyby a čtyři rizika opravené, testy `footing/revize.test.ts` (kóty zaniklých
  pasů, schránka, dvojí stěna, strop v podlaží, osamostatnění, vrstva; náhled při pohybu myši se nepočítá znovu).
- **Testy:** `footing/footing.test.ts`, `footing/drawing.test.ts`, `ai/scenario-zaklady.test.ts`,
  `apps/web/e2e/zaklady.spec.ts`.

### Z1, kroky 1c a 1d – typy, výkaz a kontroly (2026-12-23, schváleno a zapnuto natrvalo 23. 12. 2026)

- **Data** (formát 156): horní líc u typu (`top`), meze kontroly v projektu (`foundationRules`), zdroj výkazu `footings`.
- **Typy:** karta Základy v Editoru typů (`ui/type-editor/footing-types/`, obrázky `ui/footing-picture/`) a odkaz z info
  boxu pasu.
- **Výkaz** `footing/bill.ts`: beton v průniku jednou, bednění m², +3,5 % do výkopu zvlášť.
- **Kontroly** `footing/check.ts` v `model.check` s opravou jedním příkazem (`fix`), dotaz `foundation.unsupported`,
  příkazy `footing.alignToWall` a `project.setFoundationRules`; v půdorysu základů červeně s čísly.
- **Ukázky** `zaklady-typy`, `zaklady-kontrola`. **Testy:** `footing/check.test.ts`, `footing/bill.test.ts`,
  `commands/footing/type.test.ts`, `type-cut/footing.test.ts`, `footing-types/footing-kind.test.ts`,
  `ai/scenario-zaklady.test.ts`, `apps/web/e2e/zaklady-typy.spec.ts`.

### Z2 – patky, deska, kreslení (2026-12-24, schváleno 24. 12. 2026, v `main`, formát 162)

- **Data** (formát 162): typ základu má tvar pas / patka a délku části, základ místo pod sloupkem nebo v bodě, deska
  funkci *základová*. Stávající desky zůstaly, jak byly.
- **Výpočet** v témže `footing/foundation.ts`: patky (`pads.ts`), pasy čarou a jejich rohy (`free-joins.ts`), patky
  schodiště (`stair-pads.ts`). Beton v průniku patří jednou patce schodiště, pak pasu, pak patce, pak desce; štěrk
  končí u líce (`slab-cuts.ts`, v příkladu 12,39 m³).
- **Příkazy** `footing.create` (sloupek, bod, čára), `footing.resize` (rozměr typu, `own` jen kus), `footing.update`
  (odsazení Y, natočení, čára). Dotazy ukazují i patky a sloupky bez základu.
- **Rozhraní:** nástroj Patka, pas čarou, úchyty v půdorysu základů, info box a karta typu patky, 3D a kontroly.
- **Kontrola rozdílu (2026-12-24):** pět chyb, riziko a drobnost opravené, testy `footing/revize-z2.test.ts`: typ patky pod
  stěnou a při náhradě typu, zrcadlo odsazené patky, podklad u vlastního rozměru, přichytávání k základům, napojení
  mezi variantami. Místní testy našly, že změna patky schodiště neobnovila ve 3D desku (`solids-3d/scene-inputs.ts`).
- **Export IFC:** patka PAD_FOOTING, deska BASESLAB. **Ukázka** `zaklady-patky`.
- **Testy:** `footing/pads.test.ts`, `footing/pads-views.test.ts`, `type-cut/footing-pad.test.ts`,
  `commands/footing/type.test.ts`, `ai/scenario-zaklady.test.ts`, `packages/ifc/src/footing-pads.test.ts`,
  `footing-types/footing-kind.test.ts`, `apps/web/e2e/zaklady-patky.spec.ts`.

### Z3 – prostupy a odskoky (2026-12-25, schváleno 25. 12. 2026, v `main`, formát 167)

- **Data** (formát 167): pas má `steps` (vzdálenost od začátku, výška), `openings` (prostupy) a ruční `stepOverlap`, typ
  výchozí překrytí, meze kontroly `opening`.
- **Výpočet** v témže `footing/foundation.ts`: úseky spáry (`along.ts`, `stack.ts`), prostupy jako odečet tělesa
  (`openings.ts`), rozvinutý pas (`unrolled.ts`). Půdorys, řez, 3D, výkaz, výkop i IFC z nich.
- **Příkazy** `footing.addStep / updateStep / removeStep`, `footing.addOpening / updateOpening / removeOpening`; úseky,
  odskoky a prostupy vrací `foundation.list`. **Kontroly** `footingOpening`, `footingStep`.
- **Rozhraní:** sekce Odskoky a Prostupy v info boxu pasu, okno Rozvinutý pas (`render/unrolled-footing.ts`,
  `interaction/unrolled-*.ts`), nástroj Prostup základem, Překrytí v odskoku v editoru typů.
- **Kontrola rozdílu (2026-12-25):** dvě chyby, pět rizik a tři drobnosti opravené, testy `footing/revize-z3.test.ts`:
  označení prostupu u kopie, osamostatněný oblouk, odskok mimo zkrácený pas, posun odskoku mimo modul, stěna rozdělená
  v prostupu, šikmá čára v rohu pasů s různou spárou, nejmenší krytí v dotazu, Ctrl+Z během tahu, náhled nástroje bez
  přepočtu.
- **Export IFC:** prostup `IfcOpeningElement`. **Ukázka** `zaklady-odskoky`.
- **Testy:** `footing/steps.test.ts`, `footing/openings.test.ts`, `footing/unrolled.test.ts`,
  `ai/scenario-zaklady.test.ts`, `packages/ifc/src/footing-openings.test.ts`, `apps/web/e2e/zaklady-odskoky.spec.ts`.

### Z4 – výkres základů (schváleno 25. 12. 2026, v `main`, formát 169)

- **Data** (formát 169): typ pasu má `earthStrip` (zemnicí pásek) a `cover` (vrstvy izolace), pas `earthOutlets`,
  `foldedSections`, `covered` a posuny poznámek `noteOffset`. Popisek 2D kresby umí patřit základu (`link.spot`).
- **Příkazy** `foundation.annotate`, `footing.addFoldedSection / updateFoldedSection / removeFoldedSection`,
  `footing.setEarthOutlets`, `footing.setCovered`, `footing.setNoteOffset`. **Dotaz** `foundation.detail` (skladba v řezu).
- **Rozhraní:** *Popsat základy* a *Základ v řezu* v info boxu pohledu, sekce *Výkres a izolace* u pasu, tažení poznámek
  a sklopeného řezu, sekce Zemnicí pásek a Izolace základu v Editoru typů.
- **Kontrola rozdílu (2026-12-25):** čtyři chyby, čtyři rizika a dvě drobnosti opravené, testy `footing/revize-z4.test.ts`:
  místo značek po osamostatnění, typ jen pro vybranou popisku, přepis označení, vrácení poznámek jedním krokem, místo
  popisky v `draft.update`, výchozí typ výšek a pásku, značky za koncem zkráceného pasu, otočení poznámek, sloučení stěn.
- **Ukázka** `zaklady-vykres` s výkresem A2. **Testy:** `footing/annotate.test.ts`, `footing/detail.test.ts`,
  `footing/earth.test.ts`, `ai/scenario-zaklady.test.ts`, `apps/web/e2e/zaklady-vykres.spec.ts`.

### Zkosený tvar pasu a patky (schváleno uživatelem 2026-12-25, v `main`, formát 170)

- **Data** (formát 170): část typu má `taperHeight` (výška zkosení) k `profile: taper`, `topWidth` a u patky `topLength`.
- **Výpočet:** zkosené těleso má dolní a horní obrys (`footing/loft.ts`), kde se tvar po výšce láme, se rozdělí. Z něj jde
  půdorys, řez, pohled, 3D, rozvinutý pas, detail, výkaz, výkop, deska kolem i IFC. Ostatní základy se počítají jako dřív.
- **Příkazy** `footingType.create / update` (typ v knihovně `strip-800-taper`), **dotazy** `foundation.list` (tvar, šířka
  nahoře, svislá část, zkosení) a `foundation.outline` (`topPolygons`).
- **Rozhraní:** zkosený tvar v Editoru typů u pasu i patky, pole, kóty v náhledu, půdorys a 3D.
- **IFC:** skutečný tvar, izolace základu a zemnicí pásek.
- **Ukázka** [`zaklady-zkosene`](https://smatli42-cmd.github.io/BIM-light/?ukazka=zaklady-zkosene). **Testy:** `footing/taper.test.ts`, `footing/taper-tools.test.ts`,
  `ifc/footing-taper.test.ts`, `ai/scenario-zaklady.test.ts`, `apps/web/e2e/zaklady-zkosene.spec.ts`.

## Zbývá

- **Z5** – terén: hloubka a návrh odskoků podle terénu.

## Rozhodl Code (k potvrzení)

**Data a výpočet**

1. Rohy a T pasů počítá stejný mechanismus jako u stěn; styk vypnutý u stěny („nespojovat“) platí i pro pas.
2. Beton jednoho pasu je jeho díl po pokos v rohu. Součet je ze sloučeného obrysu, průnik se nepočítá dvakrát.
3. Hlubší pas jde pod mělčí až na jeho vnější líc.
4. Odsazení osy je kladně k vnější straně stěny. Posun samotného pasu mění jen odsazení; otočit sám nejde.
   Kopie pasu bez stěny (i do jiného projektu) je samostatný pas; osa a vnější strana mu zůstanou, takže se nepohne.
5. „Pod upraveným terénem“ se měří od kót terénu v půdorysu, bez nich od −0,300. Až bude v projektu terén, převezme se
   z něj.
6. Beton pasů platí 14,78 m³ (29,55 m² × 0,5 m). V maketě T1 bylo 14,74 po odečtu prostupu, který přijde v Z3.
7. Výchozí typ se betonuje do bednění, výkop tedy má pracovní prostor 600 mm (maketa N3). Maketa E2 má „do výkopu“.
8. Knihovna Z1: pas 600 se ztraceným bedněním, pas 400 bez nadezdívky, stupňovitý pas 800.
9. Nosná deska už v projektu: okno novou nezakládá. Bez desky je horní líc spodek stěny. Neuzavřený obvod: pasy
   vzniknou, deska ne, a příkaz to řekne. Strop vedený v tomtéž podlaží (horní líc nad podlahou) se za desku pod domem
   nepočítá.
10. Stěna stojící na jiné nosné stěně a příčky jsou v okně „ostatní“ (odškrtnuté). Světová strana je podle toho, na kterou
    stranu je venku; sever je nahoře.

**Kresba**

11. Půdorys základů je druh pohledu „Základy“ ve stylu Projekt. Založí ho první základ ve stejném kroku Zpět. Kreslí jen
    základy, kóty na nich a značky řezů; 2D kresba a texty tam zatím nejsou.
12. Základ za rovinou řezu a v pohledu na fasádu se nekreslí (je v zemi); v řezu jde zapnout položkou stylu
    „Základ – za rovinou řezu“.
13. Obrys pasu v řezu je perem 0,70 jako v půdorysu základů, deska zůstává 0,50.
14. Materiál „Ztracené bednění“ je v kategorii Zdivo. Skupina vrstev Základy
    přijde do projektu až s prvním základem, projekt bez základů se nezmění.

**Rozhraní**

15. Osa, odsazení a přesah z info boxu nástroje se do pasu zapíšou jako ruční hodnota, jen když se liší od typu; přesah
    jen u volných konců. Platí i pro okno Založit pod stěnami.
16. Po založení z okna se otevře půdorys základů, protože v 1.NP by nebylo nic vidět. Půdorys se při otevření
    okna posune vedle něj, ať je dům vidět celý.
17. *Jen základy* ve 3D je dočasná izolace pasů a nosné desky (jako F4), neukládá se nic navíc.
18. V info boxu nejsou věci z makety, které zatím nejdou: volná čára, odskoky, patky, úchyty.
    Záložka Typ ukazuje části pasu jen ke čtení.
19. Dvě ukázkové scény; ukázkový dům se nezměnil.
20. Základ není členem skupiny: jde za svou stěnou i ve skupině, kopie skupiny ale základy nenese. Typy základů se
    přebírají z jiného projektu jako ostatní typy. Skupina Základy je i v Nastavení zobrazení.

**Typy, výkaz a kontroly (1c, 1d)**

21. Proti maketě chybí v kartě to, co patří do dalších etap: zkosený tvar je šedě s důvodem, zemnicí pásek a překrytí
    v odskoku nejsou. Roh a T styk je jen údaj „spojí se samy“, pod otvorem pas pokračuje vždy.
22. Dlaždice „vlastní“ u horního líce je zakázaná: vlastní úroveň má jednotlivý pas, ne typ. Změna horního líce typu
    platí i pro pasy, které se ho držely; nové pasy ho berou z typu.
23. Navíc proti maketě: název části, zaškrtávátko Ztracené bednění a míry horního stupně. Zbytek výšky je jen ke
    čtení, dopočítá se. Vyplnit zbytek nemusí žádná část, pak se přidá spodní. Modul 0 = nedělit na tvárnice.
24. Přidaná část je „Podkladní vrstva“ 100 mm ve stejném materiálu a šířce jako část nad ní.
25. Náhled typu je na vzorové stěně s nosnou vrstvou 300 a výškou pasu 1000 mm.
26. Kontroly běží až na podlaží, kde už základ stojí, rozdělaný dům nevaruje. Deska nad pasy se za základ stěny nepočítá.
27. „Uvnitř domu“ (mez 500) platí pro střední stěny, ostatní mají mez 800. Knihovní pas 400 má přesah 50 mm, kontrola ho
    proto při mezi 100 hlásí.
28. „Vrátit pod stěnu“ je jen u pasu posunutého ručně; u úzkého typu by nepomohlo. Mělký pas opravu nemá, hloubku určí
    statik.
29. V půdorysu základů je kontrola po spuštění živá: oprava i Zpět hned změní seznam i červené značky. V běžném půdorysu
    se nic nekreslí.
30. Výkaz má navíc sloupce Bednění boků (odbedňovací, jen „do bednění“) a Podkladní vrstvy. Součet betonu je i s deskou,
    pasy samotné dají 14,78 m³. Řádek Celkem sčítá i kusy a délky, stejně jako ostatní výkazy.
31. Výkaz základů je mezi výchozími výkazy nového projektu (rozhodnuto 24. 12. 2026). Pas, který prochází deskou, se odečte
    od desky ve výkazu, výkopu, řezu, 3D i IFC; bouraný základ novou desku neubírá.

**Export IFC (24. 12. 2026, `packages/ifc/src/footing.ts`)**

32. Základ v souboru má tvar po napojení (díl po pokos v rohu), stejná tělesa jako 3D a výkaz. Materiály částí jsou
    `IfcMaterialConstituentSet`, k tělesu je váže `IfcShapeAspect` stejného jména.
33. `Qto_FootingBaseQuantities` je za celý pas: délka bez průniku a šířka nejširší části, výška i objem včetně ztraceného
    bednění. Části zvlášť, jako řádky výkazu, jsou v sadě `BIMlight_FootingParts`. Bednění boků a přirážka 3,5 % do výkopu
    v IFC nejsou, výkaz je počítá navíc.
34. Pas pod stěnou vyloučenou ze skupiny se exportuje (je i ve výkazu), jen bez vazby na ni.

**Patky, deska a kreslení (Z2)**

35. Patka drží střed sloupku. Smazaný sloupek vezme patku s sebou, ručně upravená zůstane jako samostatná. Samostatná
    patka odsazení nemá, posune se.
36. Horní líc nové patky je pod deskou, když nad ní nějaká je, jinak pata sloupku. Samostatná patka a pas čarou bez desky
    začínají na terénu (−300). Spára patky vyjde z výšky typu, dokud ji nikdo nepřepíše.
37. Tažení i `footing.resize` mění typ, tedy všechny stejné kusy (maketa N4); Alt nebo `own` jen tažený kus. U pasu pod
    stěnou se rozdíl rozdělí do obou přesahů. Podkladní vrstva se mění s ním. Rozměr v názvu typu se přepíše.
38. Čtvercová patka zůstane při tažení čtvercová, Shift pustí strany zvlášť. Tažení zaokrouhluje na 10 mm, napsané číslo
    platí přesně. V editoru typů a v příkazu jsou šířka a délka dvě čísla, samotná šířka délku nemění.
39. Každý úsek čáry je jeden pas, rohy se spojí podle polohy. Konec s ručním přesahem se nespojí. Šířka zdi nad pasem je
    300 mm, mění ji pole navíc proti maketě (jen u metody Volná čára). K základům se přichytává jen v půdorysu základů
    a s nástroji Pas a Patka, jinde nejsou vidět.
40. Patky se betonují přímo do výkopu, výkop pod nimi nemá pracovní prostor.
41. Patky schodiště dál patří schodišti: v půdorysu základů a ve výkazu jsou, do 3D *Jen základy* nepatří.
42. Kontrola sloupku hlídá jen sloupky s patou do 100 mm nad podlahou podlaží, kde už základy stojí, a ne ty, které
    stojí na desce.
43. Nový projekt má desku pod domem s funkcí základová. V řezech, vrstvách a výkazech se chová jako nosná.
44. V kartě typu patky jsou Výchozí poloha a Kotvení jen údaj, jiná možnost zatím není. Navíc je Šířka stupně a pole
    podkladní vrstvy. Zkosená patka viz body 68–78.

**Prostupy a odskoky (Z3)**

45. Začátek pasu je jeho vnější konec na straně, kde začíná stěna (v ukázce sever, v maketě N5 jih). Odskok i prostup se
    od něj měří na 0,1 mm. Odskok smí být jen mezi osami krajních styků.
46. Výška odskoku jde po modulu části, která vyplňuje zbytek; typ bez modulu vezme jakoukoli. Kladná spáru snižuje,
    záporná zvedá.
47. Čára odskoku má pero 0,70 čárkovaně podle makety (tabulka v návrhu má 0,35). Hrana hlubšího pasu pod mělčím je
    perem skrytých hran.
48. Rámeček s výškou spáry má každý úsek pasu s odskoky a každý pas ve styku, kde se spáry liší. Proto přibyly čtyři
    výšky i na zlatém snímku ukázky `zaklady-kontrola`, která takový styk má. V jejím rohu zmizely dvě šikmé čáry.
49. Tlačítko **Rozvinutý pas** v info boxu je navíc proti maketě: okno se otevře i bez přidání odskoku. Po *Přidat
    odskok* se otevře samo. Když by pas z polovičního okna vypadl, půdorys se přiblíží na celý dům.
50. Terén je v rozvinutém pasu vodorovně v hloubce, ze které se počítá krytí; šikmo bude s terénem (Z5). „Podle terénu“
    je zakázané.
51. Info box pasu s odskoky má pořadí podle makety N5 a Vazba na stěnu je až dole. Sekce Prostupy v maketě není, řádek je
    stejný text jako popisek v půdorysu.
52. Prostup vede kolmo přes celou šířku pasu. Číslo PR1… se přiděluje samo, dno se zadává od ±0,000. Popisek prostupu
    jde od Z4 posunout.
53. Kontroly prostupu a odskoku jen varují; meze jsou ve skupině Zadané meze.
54. `foundation.outline` vrací obrysy bez odečtu prostupů, objemy v `foundation.list` a ve výkazu jsou po odečtu.
55. Obdélníkový prostup v místě, kde se stěna rozdělí, se rozdělí na dva díly, aby se beton odečetl celý; kruhový zůstane
    v části, kde má osu, a kontrola na něj upozorní. Kopie prostupu dostane další volné označení.
56. Prostup základem je v paletě čtvrtý v rodině Základy. Plně rozvinutá paleta má proto o řádek víc a vejde se až od
    výšky okna asi 1 120 px; v 1920 × 1080 má Kreslit 2D příbuzné nástroje pod jednou ikonou. V 1366 × 768 beze změny.

**Výkres základů (Z4)**

57. Popisky jsou stávající popisky 2D kresby a kóty podlaží; vidět jsou jen v půdorysu základů. Stejné základy = stejný
    typ, rozměry, výšky a obvodový / vnitřní; mají jeden popis, patky s počtem kusů. Místo si popisek najde sám.
58. Popis zanikne se základem, u kterého stojí; *Popsat základy* ho doplní k dalšímu stejnému.
59. Rámeček výšek nemá pas mezi dvěma stejně vysokými popsanými a pas, který rámeček dostal už v Z3.
60. *Popsat základy* přidá i jeden sklopený řez na typ pasu. Příkaz umí jen část: popisy, kóty nebo řezy.
61. Izolace základu je jen pod vnějšími stěnami, ručně jde u pasu zapnout i vypnout. V půdorysu se nekreslí, prostupy
    se z ní neodečítají. V IFC jsou izolace i zemnicí pásek od zkoseného tvaru (bod 77).
62. Zemnicí pásek je v typu výchozí vypnutý. Vypíná se u typu, ve vrstvě *Zemnič* i ve stylu. Vývody se zadávají ručně.
63. V detailu paty stojí stěna na hydroizolaci desky. Svislá hydroizolace i XPS jdou souvisle od pasu po 150 mm nad
    podlahu. Zateplení přesahuje sokl o 26 mm (maketa 30), vyjde z tlouštěk vrstev.
64. Zemina, zásyp a okapový chodník v detailu, legenda a poznámky na výkresu jsou 2D kresba ukázky.
65. Vyplněné ztracené bednění se v ukázce šrafuje jako železobeton (jiný materiál v typu).
66. Klik na poznámku nebo sklopený řez vybere pas. *Vrátit poznámky na místo* je v info boxu navíc proti maketě.
67. Popisky v zemině v detailu A mají čisté pozadí díky ostrůvkům (otvorům) ve šrafě ukázky; popisky 2D kresby vlastní
    podklad nemají (chtělo by to změnu formátu). Po posunu popisky ostrůvek zůstane, kde byl.

**Zkosený tvar**

68. Zkosení se drží horního líce části. Výšku navíc (vyšší patka, zbytek výšky pasu) nese svislá část, ta smí být i 0.
69. Pole jsou svislá část a zkosení, celková výška se dopočítá. Změna celkové výšky mění svislou část.
70. Nahoře nesmí být část širší než dole: příkaz to odmítne, při zúžení tažením se horní šířka zmenší s ní.
71. Přepnutí na zkosený tvar: pas je nahoře o 150 mm na každé straně užší, patka o dvě pětiny; zkosení je půl výšky části.
72. Volný konec pasu je svislý, zkosené jsou jen boky. Patka je zkosená na všech čtyřech stranách.
73. Bednění počítá zkosený bok jeho skutečnou plochou v sklonu, ne průmětem.
74. V půdorysu je plnou čarou základová spára, hrany zkosení a nároží mají čáru horního stupně. Hrany pod bedněním a deskou
    jsou tam také, protože půdorys základů desku nekreslí.
75. Izolace širší než horní plocha pasu sjede po zkosení dolů. Štěrk a deska vedle zkosení k němu dosednou.
76. V rohu pasů s různou hloubkou je styk zkosených boků mírně zkroucená plocha; ve 3D a IFC ji tvoří dva trojúhelníky.
    Kus se proto proti výkazu může lišit o litry, součet sedí.
77. Zemnicí pásek je v IFC vodič (`IfcCableSegment` CONDUCTORSEGMENT) bez tvaru vývodů, jejich počet je ve vlastnostech.
78. V knihovně je jen zkosený pas 800 podle návrhu; zkosenou patku uděláš přepnutím tvaru. Maketa zkosený tvar v Editoru
    typů nemá rozkreslený, pole proto jdou podle stupňovitého a kóty výšek jsou vidět pořád.
79. Home v půdorysu základů ukáže celou kresbu i stěny podlaží, tedy i patky a pasy mimo dům a značky řezů (Revit Zoom to
    Fit). AI (`app_view zoomTo all`) dá stejný výřez. Běžný půdorys a podhledy dál přiblíží na stěny.

**Mez oblouku pasu (RP3112-2, 2027-01-01)**

80. Pas po vlastní čáře má stejnou mez jako stěna: oblouk nejvýš 350° a 1 km. Hlídá se jen nově zadaná čára
    (*Základ*, *Upravit základ*); pasy, které už v souboru jsou, se otevřou, kreslí i upravují dál.

**Stav podle pohledu (B3, 2027-01-01)**

81. **Stav nového základu (1. 1. 2027)** jde podle volby *Stav nových prvků*, jako u stěn (B3): i pod stávající stěnou je v pohledu
    bez fáze nový. AI bez `status` dál přebírá stav stěny nebo sloupku. Stav hotového se mění v info boxu a `footing.update`.
    Pracovní deska a nábytková sestava mají stav svých skříněk, různé stavy = nový.
