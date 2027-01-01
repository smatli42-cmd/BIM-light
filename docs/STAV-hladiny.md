# STAV – vrstvy jako strom (hladiny a kategorie)

Návrh: `docs/navrh-hladiny-kategorie.md` (schválen 2026-12-12). Náhled: `nahledy/hladiny` →
`…/BIM-light/nahled/hladiny/?ukazka=hladiny`.

## Hotovo – H1 strom a anotace (2026-12-13, SCHEMA 98, čeká na schválení)

- Vrstva má `parentId`, `key`, `match` (`style/layer-tree.ts`); výchozí uzly `style/presets/layer-tree.ts`
  doplní `withLayerTree` (nový projekt i krok 97 → 98, stálá id `lt-<klíč>`).
- Viditelnost po cestě stromu (`treeLayerState`, `subjectState`); anotace = kategorie ∧ skupina
  (`annotationState`). Prvek patří do nejužší vrstvy, která na něj sedí.
- Panel Vrstvy jako strom (`LayerTree.tsx`): oko, ◐, rozbalení, hledání se synonymy, počty, modrá tečka,
  oddíl Skupiny anotací, totéž v režimu úpravy kombinace; ve 3D bez Anotací.
- Dotaz `layers.tree`, scénář `ai/scenario-layers.test.ts`.
- Účel řezu (pokyn uživatele 2026-12-13): `Section.purpose` (`building` | `furniture` | `fixtures`, chybí =
  stavební), `section.create { purpose }`, `section.setPurpose`, styl `sectionPurpose` (Nábytek → nábytek),
  info box Účel, Obsah › Řezy seskupené podle účelu.
- Sada Nábytek skrývá kategorii Výškové kóty (ne skupinu Řezy a pohledy).

## Hotovo – H1b stav vrstvy Normální / Šedá / Skrytá (2026-12-13, SCHEMA 100, schváleno a zapnuto)

- `LayerState.halftone` (Revit V/G › Halftone); `style/layer-mode.ts` (tři stavy, `patchLayerState`,
  prolnutí s bílou), `view/halftone.ts` (která vrstva zešedla prvek), patro v `style/graphics.ts`.
- Příkazy `view.setLayerState` / `view.setLayerStates` / `layerCombination.setStates` mají `mode`
  (`normal` / `halftone` / `hidden`); `layers.tree` vrací `mode` a `effectiveMode`; scénář
  `ai/scenario-halftone.test.ts`. Panel Vrstvy (jen 2D): klik na oko otevře nabídku
  Normální / Šedá / Skrytá (pokyn uživatele 13. 12.), tenké ikony bez rámečků (`ui/LayerModeMenu.tsx`).
- **Kombinace vrstev nezávislé na stylu** (pokyn uživatele 13. 12., `navrh-hladiny-kategorie` kap. 8):
  `View.layerCombinationId` (prázdné = výchozí kombinace stylu), `layerCombinationOf` v `view/effective.ts`;
  příkazy `layerCombination.create / rename / save / delete`, `view.setLayerCombination`, dotaz
  `layerCombination.list`; pod stromem výběr a akce (`ui/LayerCombos.tsx`) místo „Uložit jako styl“.
  Ukázka `hladiny-sede` má dvě uložené kombinace; převzetí nastavení odkaz pohledu přemapuje (fuzz SP4).
- Sady Elektro a Nábytek: pravidla „Elektro – stavba šedě“ a „Nábytek – stavba tence“ zrušená, šedá je
  stav vrstev v kombinacích sad (`style/presets/set-halftone.ts`) a vzhled šedé ve stylu (`Style.halftone`).
  Zlaté snímky beze změny (všechny ukázky × všechny styly). Ukázka `?ukazka=hladiny-sede`.

## Hotovo – H1c šrafy jako vrstva (2026-12-13, SCHEMA 104, zapnuto natrvalo 2026-12-14)

Pokyn uživatele 13. 12.: povrchové šrafy zvlášť ve stromu (zapnout / vypnout / zešednout) a šrafy řezu
i povrchové šrafy viditelně v Nastavení zobrazení. Vzor Revit V/G › *Cut Patterns* / *Surface Patterns*.

- Strom: kořen **Šrafy › Šrafy řezu / Povrchové šrafy / Spárořez** (`lt-hatches`, `.cut`, `.surface`, `.finish`),
  krok 103 → 104 je doplní; krok 97 → 98 má tehdejší uzly zamrazené (`TREE_PRESETS_V98`).
- Grafika: `view/hatch-layers.ts` (stav uzlu a kdo rozhodl), `style/hatch-graphics.ts` (šrafa řezu ve
  `effect.hatch`, povrchové šrafy v `g.item('*.surfacePattern')`), čáry šedé přes `hatchBlend` / `blend`.
- Nastavení zobrazení: skupina **Šrafy** s položkami `hatch.cut`, `hatch.surface` a povrchovými šrafami
  stěn, desek a střech (`DrawItem.alsoIn`); sloupec stylu i Tento pohled, „proč“ v detailu buňky.
- AI: `layers.tree` (popis uzlů), `view.setLayerState(s)`, `display.setItems`, `element.graphics` vrací
  položky Šraf u modelových prvků; scénář `ai/scenario-hatches.test.ts`. Ukázka `?ukazka=srafy`.
- Akceptační list: (1) strom má Šrafy › Šrafy řezu / Povrchové šrafy; (2) Povrchové šrafy Skrytá → terasa
  bez prken, šrafy řezu zůstanou; (3) Šrafy řezu Skrytá → obrys a výplň řezu bez čar šrafy, „proč“ = vrstva;
  (4) Šedá → čáry šraf prolnuté s bílou, pero beze změny, rodič zešedne obě; (5) Nastavení zobrazení ›
  Šrafy ve stylu platí pro pohledy stylu, v Tento pohled jen v pohledu; (6) výchozí kresba beze změny
  (zlaté snímky všech ukázek); (7) AI totéž jedním příkazem. Testy `style/hatch-graphics.test.ts`,
  e2e `hladiny-srafy.spec.ts`.
- Připomínky k náhledu 13. 12.: (8) „Povrchové šrafy Skrytá – nic se nestane“ = panel měnil aktivní
  půdorys i při otevřeném pohledu / řezu → panel (za `srafy`) řídí otevřený řez, pohled nebo výkres
  obkladu, příkazy `section.setLayerState(s)` / `resetLayers` a `roomElevation.*` totéž; (9) třetí uzel
  **Úpravy povrchů** (`lt-hatches.finish`, položka `hatch.finish`) skryje / zešední spárořez dlažby
  a obkladu v půdorysu a ve výkresu obkladu. Testy `style/hatch-finish.test.ts`,
  `style/hatch-drawing-views.test.ts`. (10) „V pohledu uvnitř domu spárořez není“: řez / pohled spárořez
  obkladu nekreslil vůbec (i bez přepínače, od začátku) → `section/covering-joints.ts` kreslí spáry
  obkladu líců stěn natočených k divákovi, jen viditelnou část; ukázka `srafy` má Řez interiérem.
- Připomínky k náhledu 13. 12. (kolo 3): (11) panel Vrstvy ve 3D je (za `srafy`) stejný jako v půdorysu –
  Šrafy, Normální / Šedá / Skrytá, kombinace vrstev s Uložit jako… (`view3d.setLayerState(s)` umí `mode`,
  `view.setLayerCombination` a `layerCombination.create` / `save` berou i id 3D pohledu); (12) šrafy platí
  i ve 3D (Povrchové šrafy = textura cihel a tašek, Spárořez = spáry), tlačítka Spáry a Povrchové šrafy
  3D lišty jsou zkratka; (13) nový kořen **Úpravy povrchů** (`lt-finishes`, kategorie covering) řídí plochu
  a barvu úprav (malby, obklady, dlažby) v půdorysu, řezu, výkresu obkladu i ve 3D – Skrytá = holá
  konstrukce, Šedá = zešedlé barvy; uzel Šrafy › Úpravy povrchů je teď **Spárořez**. Testy
  `style/finish-layer.test.ts`, scénář `ai/scenario-hatches.test.ts`. (14) „V řezu chci vidět malby
  a barvy“: řez a pohled kreslí barvu úprav na lících stěn k divákovi (`section/covering-fills.ts`, položka
  `covering.wallFill`), půdorys barvu podlahy (`covering/draw-floor-fill.ts`, položka `covering.floorFill`,
  výchozí vypnutá); skupina **Úpravy povrchů** v Nastavení zobrazení. Testy `style/finish-fill.test.ts`.

## Rozhodl Code (k potvrzení)

1. **Podkategorie modelu jen tam, kde je určí kategorie nebo druh prvku**: Stěny a sloupy › Stěny / Sloupy /
   Lehké obvodové pláště; Desky › Stropní a základové desky / Podlahy a podhledy; Schodiště a zábradlí ›
   Schodiště / Zábradlí; Nábytek › Skříně na míru / Předměty; Situace › Terén / Zemní práce. Krov zůstává samostatná kategorie (ne
   pod Střechami): skrytá střecha ve 3D musí nechat krov vidět (e2e skryti-3d). Odloženo: Okna › Střešní okna a Niky (kategorie `opening` dnes nese i otvory v deskách – skrytí
   „Nik“ by skrylo i otvory), Desky › Spárořez a Popisky z položek kresby (razítko, popis okna – ovládá je
   „Co je vidět“, řádek stromu pro tutéž položku přijde s H3), Střechy › Vikýře (vikýř nemá kategorii),
   Elektro po skupinách značek (H2 spolu s Předměty).
2. **Řezy zařizovacích předmětů skryté ve všech výchozích sadách** (i v Nábytku). Revit: řez je vidět jen
   v pohledech své profese (Discipline / View Template), zařizovací předměty kreslí ZTI a koupelnový výkres;
   žádná výchozí sada ještě nepatří ZTI. Zapnou se ve stylu nebo v pohledu.
3. **Názvy podkategorií se neopakují** (Stropní a základové desky místo Desky › Desky, Řezy nábytku, Čáry
   a šrafy místo Kresba 2D): balíček zobrazení a Převzít nastavení párují vrstvy podle názvu.
4. **Řez nakreslený v sadě Nábytek = účel Nábytek** se řídí vlastností stylu `sectionPurpose` (data, ne kód):
   vlastní styl z Nábytku ji zdědí duplikací. V info boxu nástroje Řez jde účel zvolit ručně („podle sady“).
5. **Obsah › Řezy bez nadpisů skupin, dokud jsou všechny řezy stavební** – starý projekt vypadá stejně.
6. **◐ klik = ukázat vše** (rodiče i všechny potomky) jedním krokem Zpět; ve 3D po jednom příkazu na vrstvu.
7. **Počty prvků v půdorysu = prvky podlaží pohledu a značky řezů, které podlaží protínají**; ve 3D celý
   projekt.
8. **Bez přepínače `?flags=`**: strom mění formát dat (SCHEMA 98) a výchozí sadu Nábytek, přepínač by to
   neschoval – proto náhled `nahledy/hladiny` (postup /funkce krok 4).
9. **Řady označení podle účelu** (připomínka 2026-12-13): stavební řezy A, B, C… (písmena, ČSN), řezy
   nábytku N1, N2…, zařizovací Z1, Z2…, pohledy 1, 2…. Předpona místo písmen, aby se N1 v Nábytku
   nepletlo se stavebním A ani při společném výkresu. Každá řada vybírá první volné označení (mezera po
   smazaném řezu se zaplní – jako Revit). Změna účelu dá další volné označení nové řady.
10. **Ruční označení** (`section.setMark`, info box › Označení): výchozí název „Řez X“ jde s označením,
    vlastní název zůstane. Stejné označení v téže řadě je dovolené (Revit / Archicad ho také dovolí),
    info box a `section.list › duplicateMark` ho hlásí.
11. **Stěny hrubě v sadách Nábytek a Elektro** přes novou vlastnost stylu `categoryDetail` (Revit V/G ›
    Úroveň detailu u kategorie): jen stěny, ostatní kategorie dál podle předlohy podrobnosti stylu (skříně
    v Nábytku zůstávají jemně). Nastavení zobrazení › styl › „Stěny“ (podle předlohy / hrubá / střední /
    jemná). Výplň dává pravidlo stylu: Elektro šedá, Nábytek bez. Hranice mezi hrubou stěnou a deskou
    v řezu zůstává (kreslí se podle jemnější z obou).

**H1b (2026-12-13):**

12. **Vzhled šedé je vlastnost stylu** (`Style.halftone`: `blend` % prolnutí s bílou + pevné hodnoty `effect`),
    jako Revit *Halftone/Underlay* v nastavení projektu, ale po stylech: Elektro a Nábytek si nesou svou
    dnešní šedou (Elektro #9a9a9a, výplň #ececec, bez šraf, řez perem 3; Nábytek #7a7a7a bez výplně a šraf,
    řez perem 2), aby výkres vypadal stejně. Ostatní styly: 50 % s bílou, pera beze změny. Úprava vzhledu
    šedé v Nastavení zobrazení zatím chybí (jde přes data / balíček zobrazení) – H2.
13. **Šedá na patře stylu** (patro 2, nad grafikou kategorie stylu, pod pravidly a fází), z místní úpravy
    pohledu na patře pohledu (4). „Proč“: „vrstva Stěny a sloupy – šedá (kombinace vrstev stylu)“.
14. **Šedý rodič zešedne celou větev**, skrytí přebije šedou; šedá skupina anotací zešedne své anotace.
    Oko (`visible`) šedou nezapomene: skrytá a znovu ukázaná vrstva je zase šedá.
15. **Elektro: šedé všechny kořeny kromě Elektra a Místností** (i Anotace, Krov, Značky); **Nábytek:
    model kromě Nábytku a Místností a z anotací jen Značky řezů** – přesně to, co dělala pravidla.
    Pravidlo Elektra se ptalo na profesi, nová šeď na kategorii: prvek jiné kategorie s profesí elektro
    (dnes žádný) by teď byl šedý.
16. **Ve 3D jen oko** (tři stavy jen v půdorysu, řezu a pohledu) – šedá ve 3D (Revit ji umí) přijde, až
    bude potřeba; 3D kreslí barvou materiálu, ne čarou.
17. **Starý projekt a balíček se nepřevádí** (vývojová fáze): krok 99 → 100 jen zvedne verzi nastavení zobrazení, balíček 14 → 15 je prázdný,
    starý projekt si nechá pravidla. Kroky 36 → 37 a 96 → 97 mají tehdejší sady zamrazené
    (`electro/display-v37.ts`, `persistence/furniture-v97.ts`, revize 03-3).
18. **Skříně a předměty šednou s celou kategorií Nábytek**; šedá jen podkategorie *Skříně na míru* nebo
    *Předměty* zatím nezabere – fakta grafiky skříní a předmětů (`cabinet/`, `item/`, běží E4e) neuvádějí
    druh. Doplní se jedním řádkem po sloučení E4e (`layer: { kind: 'cabinet' }`).
19. **Výběr kombinace zruší místní úpravy vrstev pohledu** (modré tečky) – jako Archicad, kde kombinace
    nastaví všechny vrstvy; úpravy jdou předtím uložit „Uložit jako…“ nebo „Přepsat“. Zpět je vrátí.
20. **Přepnutí stylu vrátí pohled na výchozí kombinaci stylu** (`view.setStyle` nastaví `layerCombinationId`
    na prázdné) – jinak by Elektro po přepnutí nešedilo stavbu.
21. **Výchozí kombinaci stylu nejde smazat** (hláška řekne proč); pohledy s mazanou kombinací se vrátí na
    výchozí stylu. Názvy kombinací jsou jedinečné.
22. **Výběr kombinace jen v půdorysu** (řez a 3D zatím drží kombinaci stylu; v datech `layerCombinationId`
    mají, UI přijde s H2). „Uložit jako nový styl…“ je v Nastavení zobrazení › Tento pohled.
23. **„Přizpůsobit stylu z pohledu“ (`style.applyViewOverrides`) dál píše do výchozí kombinace stylu** – styl
    se upravuje v Nastavení zobrazení; kombinace pohledu se tím nemění.
24. **Šířku pravého panelu 272 px z návrhu nevnucuji** – panel sdílí všechny záložky a uživatel ho může
    roztáhnout; řádky stromu jsou navržené tak, aby se do 272 px vešly.
25. **Pravý klik na oko = skrýt / zobrazit** (zkratka navíc), hlavní cesta je nabídka na levý klik.
26. **Volby pod stromem (připomínka uživatele 13. 12.):** „Co je vidět“ (zaškrtávátka
    podprvků kresby – Okna a dveře, Kóty oken…, `view.setParts`) **přesunuto do Nastavení zobrazení**
    (skupina položek, sloupec *Tento pohled* = totéž úložiště, nebo styl); „Uložit jako styl“ nahradily
    kombinace. **Zůstalo:** kombinace hned pod stromem a dvě tlačítka *Nastavení zobrazení…* a *Nastavení
    kót…* jako ploché textové volby bez rámečků; strom má výšku nejvýš polovinu okna s vlastním posuvníkem,
    aby ovládání pod ním bylo vždy vidět. Příkazy beze změny, mění se jen místo v rozhraní.
27. **Název kombinace se píše až po volbě** (Uložit jako… / Přejmenovat ukáže pole s OK a Zrušit; Enter /
    Esc), ne stálým polem – méně ovládání pod stromem.
28. **Odkaz pohledu na kombinaci** (kontrola rozdílu): přepnutí stylu všemi cestami (`view.setStyle`,
    `view.setMany`, `style.saveFromView`, smazání stylu) vrátí pohled na výchozí kombinaci nového stylu;
    zaniklá kombinace vrátí na výchozí pohledy všech druhů (i řezy, 3D, pohledy místnosti) místo chyby;
    *Načíst nastavení okna* přenese i kombinaci.

**H1c (2026-12-13):**

29. **Jedna společná vrstva Šrafy, ne podkategorie u každé kategorie.** Strom H1 přiřazuje *prvek* nejužší
    vrstvě; šrafa je část prvku, ne prvek, takže „Stěny › Povrchové šrafy“ by v `match` znamenalo druhou osu
    u každé kategorie (14× dva uzly). Proto jako skupiny anotací (dvě osy): šrafa je vidět, když je vidět
    prvek **i** uzel šraf. Po kategoriích jde povrchová šrafa vypnout v Nastavení zobrazení (položky stěn,
    desek a střech), šrafa řezu po kategoriích přes pravidlo grafiky (`hatch: none`).
30. **Skrytá šrafa řezu nechá výplň řezu** (šrafa „bez šrafy“): obrys a výplň jsou jiné vlastnosti (Revit
    má *Cut Pattern* a výplň odděleně jen u Solid fill – u nás je výplň řezu `fillColor`). Studie kreslí řez
    šedou výplní bez šraf, tam skrytí šraf řezu nic nezmění.
31. **Šedá šraf = čáry prolnuté s bílou o % ze vzhledu šedé stylu**, pero ani výplň se nemění. **Šedý prvek
    (H1b) šrafy nešedí** – Elektro a Nábytek mají v šedé šrafy vypnuté a jinak by se změnily jejich výkresy
    (zlaté snímky); kdyby měl šedý prvek šednout i šrafy (Revit to dělá), je to jeden řádek.
32. **U šraf není zámek** (šrafy se nevybírají). ~~Ve 3D strom Šrafy není~~ – **změněno pokynem uživatele
    13. 12.**: uzly Šraf platí i ve 3D a panel je tam stejný (bod 38). 2D kresba (Anotace › Čáry a šrafy)
    se řídí dál svou vrstvou anotací, ne uzlem Šrafy.
33. **Žádný nový příkaz**: stav uzlu jde stávajícím `view.setLayerState(s)` / `layerCombination.setStates`,
    volba ve stylu / pohledu stávajícím `display.setItems` (položky `hatch.cut`, `hatch.surface`, `hatch.finish`) – co jde myší,
    jde stejným příkazem (pro řez / pohled a výkres obkladu přibyly `section.*` / `roomElevation.setLayerState(s)`,
    bod 36). Starší projekt dostane uzly krokem 103 → 104 (doplnění jako 97 → 98).
34. **Ukázkový dům beze změny** – šrafy už má; nová schopnost je jen stav zobrazení, ukazuje ji scéna `srafy`.
35. **Šrafy › Spárořez = jen spáry**, ne plocha (uzel se do 13. 12. jmenoval Úpravy povrchů; přejmenován
    pokynem uživatele, ať se neplete s kořenem Úpravy povrchů, bod 39). Legenda výkresu obkladu se řídí
    stejně (vzorek bez spár).
36. **Panel Vrstvy řídí okno, které je otevřené** (Archicad: vrstvy platí pro aktivní okno): řez / pohled
    a výkres obkladu mají vlastní místní stavy vrstev jako půdorys; kombinace vrstev se v nich zatím
    nevybírá (jen v půdorysu).
37. **Spárořez obkladu v řezu a pohledu** se kreslí jako v půdorysu podle vrstvy Šrafy › Spárořez (viz 41),
    jen na rovinných lících stěn
    natočených k divákovi (oblouková stěna zatím ne) a jen ve viditelné části líce. Mění výchozí kresbu
    řezů ukázek s obkladem (proto jen v náhledu).

38. **Ve 3D stejný panel** (pokyn uživatele 13. 12.): strom se Šrafami, tři stavy a kombinace vrstev
    (3D pohled si kombinaci pamatuje jako půdorys); Anotace a Skupiny anotací ve 3D dál nejsou (anotace
    se ve 3D nekreslí). Tlačítka **Spáry** a **Povrchové šrafy** 3D lišty zůstala jako **zkratka**:
    svítí, jen když se spáry / šrafy opravdu kreslí (styl nebo volba pohledu a vrstva nejsou skryté);
    zapnutí odkryje i skrytou vrstvu v tomto pohledu (jeden krok Zpět). **Šedá ve 3D zatím jen u úprav
    povrchů, šraf a spárořezu** – šedé prvky (stěny, desky) ve 3D zatím ne, kreslí se normálně.
39. **Kořen Úpravy povrchů** (Revit V/G › *Paint*, Archicad *Cover fills* / *Surface*): kategorie covering
    (úpravy povrchů místností) má vlastní kořen místo Desky › Podlahy a podhledy (uzel zrušen, stav
    z kombinací přejde krokem 103 → 104). **Skrytá** = holá konstrukce: bez barvy a zón ve výkresu obkladu,
    bez barevných ploch ve 3D, bez spárořezu všude. **Šedá** = barvy ploch i spáry prolnuté s bílou podle
    vzhledu šedé stylu. Sady Elektro a Nábytek ji mají šedou jako dřív Desky. Šedý kořen i šedý Spárořez
    zároveň = spáry zesvětlí dvakrát (každá vrstva přidá svou šeď, kontrola rozdílu – drobnost, záměr).
40. **Barva úprav v řezu a pohledu** (pokyn uživatele 13. 12., mění původní „zatím ne“): líce stěn
    natočené k divákovi mají barvu úpravy (malba, obklad, zóny) nad výplní pohledu a pod šrafami
    a spárořezem, otvory a bližší prvky ji přeruší; ve všech stylech (položka *Barva úprav stěn v řezu*,
    výchozí zapnutá) – mění řezy ukázek s malbou a obkladem (náhled). Strop a podlaha z boku a oblouková
    stěna zatím bez barvy. **Barva podlahy v půdorysu** (Archicad *Cover fill*) je položka stylu
    *Barva podlahy v půdorysu*, ve výchozích stylech vypnutá (výkresy ukázek beze změny), v ukázce `srafy`
    zapnutá jen v pohledu; kreslí se pod vším ostatním (pod místností i spárořezem).
41. **Vrstva je jediný vypínač spárořezu a povrchových šraf** (pokyn uživatele 13. 12.: „Normální = vidím“):
    půdorys, řez, výkres obkladu i 3D kreslí spárořez, když je Šrafy › Spárořez Normální nebo Šedá, v každém
    stylu. Styl dává jen výchozí stav vrstvy ve své kombinaci: Studie (dřív pravidlo „hrubá podrobnost bez
    spár“) a styly s `tileJoints: false` (Elektro, Nábytek) mají Spárořez Skrytá, Elektro i Povrchové šrafy
    Skrytá. Tlačítka *Spáry* a *Povrchové šrafy* ve 3D a příkaz `style.setTileJoints` mění jen stav téže
    vrstvy (místní v pohledu, resp. v kombinaci stylu). Krok 103 → 104 převede staré `tileJoints`
    a `surfacePatterns` 3D pohledů. Ve 3D položka „Povrchová šrafa“ prvku dává jen čáru, viditelnost řídí vrstva.
    Hrubá podrobnost zvolená přímo v okně (výkres obkladu, pohled) spáry dál vypne (základ 5) – je vidět
    v nastavení toho okna, ne skrytá ve stylu.

## H3 – skrýt kategorii prvku (2027-01-01, beze změny formátu, schváleno uživatelem 2027-01-01; scéna `?ukazka=skryt-kategorii`)

Akceptační list (Revit *Hide in View › Category*, `navrh-hladiny-kategorie.md` 4.7 a 4.8):
1. Vybraný trám › Skrýt kategorii ▾ › V tomto pohledu › Kategorii Krov: zmizí všechny trámy, i později přidané, jen
   v tomto okně; jeden krok Zpět.
2. V celé sadě: zmizí ve všech jejích půdorysech, řezech a 3D, i v nových; v jiné sadě zůstanou.
3. Nabídka má i nadřazenou kategorii (Stěny › Stěny a sloupy).
4. „Skryté kategorie (N)“ v info boxu, v nabídce Sada ▾ a ve 3D liště: kdo ji skrývá a Odkrýt na tomtéž místě.
5. Zamčený pohled skrytí jen v pohledu odmítne, skrytí v sadě se ho týká.
6. Všechny stejného typu: v pohledu i v sadě.
7. Každý druh prvku s kategorií zmizí z půdorysu i řezu; stěna a trám i ze 3D.
8. AI totéž: `view.hideCategoryOf`, `style.hideCategoryOf`, zpět `*.unhideCategories`, seznam `view.hidden` › categories.

**Rozhodl Code (k potvrzení):**
- Žádný druhý mechanismus: kategorie = vrstva stromu. V pohledu je to její místní stav (modrá tečka ve Vrstvách), v sadě stav
  v kombinaci vrstev sady. Jde proto i do šablony a balíčku, na rozdíl od jednotlivých prvků skrytých sadou.
- Kombinaci vrstev sdílenou s jinou sadou nebo s pohledem jiné sady si sada nejdřív zkopíruje, aby se nic jiného nezměnilo.
  Šedá kategorie je po odkrytí zase šedá. Pohled s vlastní
  kombinací, ze kterého se skrývá, kategorii skryje i sám.
- Stejný typ se skryje jako seznam prvků (jako v Revitu Vybrat všechny instance › Skrýt prvky): prvky přidané později vidět
  budou. Trvale podle typu to umí pravidlo grafiky.
- V seznamu jsou jen kategorie, ve kterých tu nějaký prvek je, a jen nejvyšší skrytá; skupiny anotací zůstávají ve Vrstvách.
  Odkrýt vše v sadě kategorie nevrací: sady mají některé skryté už od začátku (řezy nábytku).
- Svítidlo v podhledu patří Elektru i Podhledům: po skrytí Elektra zůstane jeho obrys v půdorysu i řezu
  (jako dosud při skrytí ve Vrstvách); zmizí, až když jsou skryté i Podhledy.
- Žárovka ve 3D ukazuje dál jen jednotlivě skryté prvky, kategorie se vracejí ze seznamu.
- Pravidla podle vrstvy, dočasné skrytí kategorie a Alt + klik z návrhu 4.7 v této změně nejsou.

## Rizika (kontrola rozdílu 2026-12-13, k řešení v H2 / H3)

- Převzít nastavení v režimu „ponechat obojí“ založí druhý uzel stromu se stejným `key` a `match`; shoda
  vybere první, kopie je bez účinku. Řešit párováním podle `key` (4.9) v H2.
- `layerCounts` se počítá znovu po každém příkazu (mezipaměť podle modelu); u velkého modelu zvážit klíč
  podle kolekcí prvků.
