# BIM-light – stav: 2D kresba (základ 22)

Úkol uživatele 2026-12-01: „klasické kreslení čar, rovná, řetězová, oblouk atd., zároveň šrafování a další
věci“; 2026-12-01 doplněno: pomocné čáry jako u Stěny a kóty na čarách „jako všude jinde“. Vzor: Archicad (Čára, Oblouk / Kružnice, Křivka, Šrafa) a Revit (Detail Lines, Filled Region).
Screenshot z Arditu zatím nemáme – rozhraní drží uspořádání Archicadu (Rozhodl Code 9).

## Hotovo

### 2D kresba – jádro, přichytávání, úpravy, nástroje v půdorysu i v řezu (2026-12-01) – scéna `?ukazka=kresba-2d`, terasa a osa v `dum`

- **Jádro `drafting/`:** položka kresby `DraftItem` (vlastník = podlaží nebo řez, tvar, pero, typ čáry,
  barva, skupina anotací, zámek) v `model.drafts`; tvary úsečka, řetězová čára (úseky s bulge, otevřená
  i uzavřená), oblouk (střed, poloměr, úhly), kružnice, šrafa (obrys + ostrůvky, šrafa z knihovny, pero
  šrafy, výplň, obrys). Geometrie přes úseky `Path` (`path.ts`), zobrazení shodností (`transform.ts`),
  kresba jako primitiva s perem (`draw.ts`, šrafy pod čarami, ostrůvky jako „klíčová dírka“), výběr
  (`pick.ts`: čára, plocha šrafy, rámeček, úchyty), Prodloužit / Oříznout (`trim.ts`), hrany pro
  přichytávání v řezu (`section-snap.ts`); migrace 63 → 64.
- **Příkazy:** `draft.create`, `draft.update` (vlastnosti i tvar, šrafa), `draft.setVertex` (úchyt),
  `draft.delete`; `selection.move` / `copy` / `copyArray` / `transform` / `delete` s klíčem `draftIds`
  (posunovač a tvarovač `transform/movers-draft.ts`); `element.extend` / `element.trim` a dotazy
  `element.extendTarget` / `trimTarget` berou i id kresby. Dotaz `draft.list` (tvar, úchyty, délka, plocha).
  Smazání řezu smaže jeho kresbu; Duplikovat podlaží kopíruje i kresbu; smazat podlaží s kresbou nejde.
- **Přichytávání** (`snap/draft-snap.ts`): konec, střed úseku, na čáře, kolmo, střed a kvadranty oblouku,
  tečna, průsečíky čar navzájem i se stěnami a obrysy desek; `plan.snapPoint` je vidí také.
- **Sandbox:** nástroje Čára (Shift+L), Řetězová čára (Shift+P) s Obdélníkem (Shift+B), Oblouk (Shift+A),
  Kružnice (Shift+K), Šrafa (Shift+H) – společný motor `interaction/tools/draft/draft-engine.ts` pro
  půdorys (`draft-tool.ts`) i okno řezu (`interaction/section/drafts.ts`); plovoucí nabídka úseku po prvním
  kliku (jako u Stěny), délka / úhel / poloměr napsat, Tab, Enter, Backspace, klik na první bod uzavře.
  Info box: metody (ikony), pero, typ čáry, vlastní barva, šrafa, výplň, obrys; vybraná kresba: totéž
  přes `draft.update`, délka / plocha, zámek. Výběr klikem, Shift, rámečkem, tažením; úchyty bodů;
  Prodloužit / Oříznout nástroji Shift+E / Shift+T; Stěna z čáry (V) i po 2D čáře.
- **Testy:** jádro `drafting/drafting.test.ts`, AI scénář `ai/scenario-drafting.test.ts`, e2e
  `kresba-2d.spec.ts` (nástroje, výběr, úchyt, Prodloužit, kresba v řezu); nápověda
  `docs/napoveda/anotace/kresba-2d.md`.

### RK7 Doplnění kreslení v půdorysu (2026-12-28) – zapnuto natrvalo 2026-12-29 (uživatel schválil), scéna `?ukazka=kresleni-pudorys`

Akceptační list (standard ručního kreslení 2.6, 2.8, 2.9):

1. Čára 850 mm od stěny: klik na čáru, klik na číslo, 1000, Enter → čára se posune o 150, stěna stojí.
2. Totéž text, obdélník, kružnice, šrafa, značka 2D a střecha; Zpět vrátí jedním krokem.
3. Pět dlaždic 600 mm v pásu 6 000 mm, Rozmístit → mezery 4 × 750 mm, krajní stojí.
4. Příčky napojené na obvod se rozmístí na stejné světlé mezery, dveře jdou se stěnou, skupina je jeden kus.
5. Méně než tři prvky, nebo prvky, které se nevejdou → hláška, nic se nezmění.
6. Text 2,5 mm tažený k textu 5 mm se srovná účařím; na čáru sedne spodkem písmen.
7. Vše i příkazem: `element.setDistance`, `selection.distribute`, `draft.alignBaseline`.

Kód: `element-dims/draft.ts`, `element-dims/roof.ts`, `distribute/`, `snap/text-rows.ts`,
`session/plan-text-snap.ts`; testy `ai/scenario-kresleni-pudorys.test.ts`, `snap/text-baseline.test.ts`,
`interaction/kresleni-pudorys.test.ts`, e2e `kresleni-pudorys.spec.ts`. Formát dat beze změny.

## Rozhodl Code (k potvrzení)

1. **Kresba v řezu patří řezu** (Revit: Detail Lines jsou vázané na pohled; Archicad: kresba v okně řezu
   patří řezu). Souřadnice = výkres řezu (u po čáře řezu, z = výška nad ±0,000). Smazání řezu ji smaže.
   Kresba v půdorysu patří podlaží (základ 28), ve všech pohledech podlaží.
2. **Obdélník se ukládá jako uzavřená řetězová čára** (Archicad Obdélník = lomená čára; Revit Rectangle =
   4 čáry). Jde pak upravovat po vrcholech jako ostatní lomené čáry.
3. **Skupina anotací:** nová kresba jde do skupiny „Kresba 2D“ (je ve stylech Studie i Projekt viditelná),
   ne do aktivní skupiny kót; v info boxu ji jde změnit příkazem (`annotationLayerId`).
4. **Pero, typ čáry a barva jsou vlastnosti položky** (Archicad) a ve funkci grafiky jsou „vlastní výchozí
   grafika prvku“ (patro 1 nad kategorií Kresba 2D) – styl, pravidla a přepisy pohledu je smějí přepsat.
   Šrafa: pero čar šrafy zvlášť (`hatchPen`), výplň `fillColor` (null = bez výplně), obrys perem položky.
5. **Palety:** 4 tlačítka jako Archicad – Čára, Řetězová čára (+ Obdélník jako metoda), Oblouk / kružnice
   (metoda v info boxu), Šrafa (mnohoúhelník, obdélník, natočený). Každý nástroj má vlastní zkratku
   Shift+písmeno (L, P, A, K, B, H – AutoCAD L, PL, A, REC, H; K = kružnice, protože C střídá přichycení).
6. **Čára = jedna úsečka** (Archicad Čára); navazující čáry kreslí Řetězová čára. Oblouk středem se kreslí
   proti směru hodin od začátku ke konci, oblouk třemi body podle polohy prostředního bodu.
7. **Prodloužit / Oříznout:** hranice = líce stěn, osy trámů a ostatní 2D kresba podlaží (v řezu jen
   kresba řezu). Upravit jde čára, oblouk, kružnice (oříznutím → oblouk), řetězová čára (uzavřená →
   otevřená); střed se vyřízne a vznikne druhá položka (AutoCAD TRIM). Šrafa se jen přetvaruje úchyty.
   **Stěna se k 2D čáře neprodlužuje** (2D čára není BIM prvek a napojení stěn je vztah mezi stěnami).
8. **Stěna z čáry (V)** vede stěnu po kliknutém úseku 2D čáry (u řetězové čáry a kružnice jeden úsek –
   Revit Vybrat čáry bere jednu čáru); líc stěny má přednost před kresbou.
9. **Rozhraní** podle Archicadu, dokud není screenshot z Arditu: info box nástroje = metody nahoře, pod nimi
   pero, typ čáry, barva; u šrafy šrafa, výplň, obrys.
10. **Kresba v řezu:** přichytává se k hranám řezaných prvků, úrovním a ke kresbě řezu (oblouky jako
    krátké hrany); posun výběru z okna řezu posune kresbu řezu po čáře řezu a svisle. Otočení a zrcadlení
    v půdorysu kresbu řezu nemění. Kresba zatím nejde do skupin prvků (IfcGroup).

11. **Pomocné čáry** (připomínka uživatele 2026-12-01): v půdorysu jako u přesunu a kopie – vodorovně / svisle
    od položených bodů řetězu a bodu oblouku (i v tečném oblouku a oblouku bodem, kde úhel od bodu nemá
    smysl), úhlové kroky 15°, rovnoběžně a kolmo k hranám stěn, desek a 2D čar. Klik u prvního bodu uzavírá
    podle polohy myši (krok úhlu bod neodtáhne). V okně řezu pomocné čáry zatím nejsou – řez má vlastní
    přichytávání (hrany, rohy, kolmo, vodorovně / svisle Shiftem), stejně jako trám v řezu.
12. **Kóty v půdorysu na 2D kresbu** = obrysový odkaz jako u desky a trámu (`outline: 'draft'`): hrana =
    úsek tvaru (úsečka i oblouk), bod = úchyt (podle `draft.list` vertices). Délková kóta úseku: klik na
    úsek a do volna (u oblouku poloměr / průměr podle volby v info boxu, délku oblouku a tětivu zadá AI
    `measure`). Změna čísla: vzdálenost posune kótovanou čáru, délka posune uchopený konec (základ 25),
    poloměr změní oblouk / kružnici; úsek oblouku v řetězové čáře jen úchyty. Kóta na smazaný úsek se smaže.
13. **Kóty v řezu na 2D kresbu řezu:** výšková kóta a svislá kóta v řezu na bod kresby (odkaz
    `{ kind: 'draft', draftId, vertex }`), vodorovná kóta v řezu na bod kresby (`side: 'draft'`). Bod
    kresby má při kliknutí přednost před hranou prvku v témže místě.
14. Úhlová kóta mezi 2D čarami zatím ne (úhlová kóta je v programu jen mezi stěnami) – v Otevřené.

15. **Dočasné kóty kresby (RK7):** čára se měří jen kolmo (jako trám), uzavřený tvar od obrysu, kružnice
    a oblouk od obálky. Text, popiska a výkresová značka od vložného bodu – rámeček textu se mění s měřítkem.
    Sousedé jsou stěny, desky, nábytek a kresba podlaží; čára na hraně šrafy měření nezastaví. Kóta 2D
    a popiska navázaná na prvek čísla nemají. Měří se i k čáře, kterou má pohled skrytou.
16. **Střecha (RK7)** se měří od referenční čáry ven; stěny, na kterých leží, se přeskočí.
17. **Rozmístit rovnoměrně (RK7)** je v nabídce Pole ▾: řádek příkazů se nerozšíří a nic se neschová pod „⋯“.
    Provede se hned, bez dalších kliků. Výchozí jsou stejné **mezery** (Archicad), stejné rozteče středů
    dá příkaz (`by: centre`). Směr řady se pozná sám. Klávesu nemá.
18. **Text na účaří (RK7):** řádky se nabízejí jen u vodorovných čar a hran; konec čáry a Shift mají přednost.
    Tažený text se chytá vložným bodem, ne místem, za které se drží (standard 2.7).
19. **Shift a modré číslo (2026-12-28, platí hned):** se Shiftem nebo Ctrl se modré číslo přeskočí a do výběru se
    přidá (ubere) prvek pod ním – půdorys, editor skříně i sestavy; výkres obkladu to uměl. Není-li pod číslem
    nic, platí číslo dál. Automatické kóty editoru skříně se s Ctrl / Shift dál vybírají samy (víc kót najednou).
20. **Kreslení po kontrolách, balíček 1 (2026-12-31, platí hned):**
    - *Ctrl+Z:* řídí ho plocha, kde se naposledy kliklo. Nekreslí-li se tam, ubírá se dál z tvaru rozkresleného jinde.
      Hotová kopie nebo trám jsou kroky projektu a vrátí se jako dřív.
    - *Krátká stěna:* nové nakreslení starou stěnu nahradí (jeden krok Zpět). Když se mezitím kreslilo dál, je změna
      délky vlastní krok.
    - *Příliš velké číslo* (nad 10 km) odmítají všechny nástroje, ne jen Stěna.
    - *Nabídka Kóta:* položka *Kóta* vrátí jednotlivé líce, *Celá stěna* řetěz; klik na ikonu nechá poslední způsob.
    - *Stav podle pohledu:* stávající stav je fáze, která skrývá nové a bourané nijak neřeší. V okně řezu platí fáze
      řezu. Základy stav při kreslení zatím neberou, zůstávají nové.
    - *Výpočet v poli:* platí i v kótách a v editoru nábytku. Čísla psaná u kurzoru při kreslení zůstávají bez
      výpočtu, `-` a `*` tam mají jiný význam. Pole se šipkami se při výpočtu na chvíli přepne na text.
    - *Hledání v nápovědě:* slova se porovnávají bez háčků a koncovek, stačí všechna slova kdekoli na stránce.

## Otevřené

- Úhlová kóta mezi 2D čarami; pomocné čáry při kreslení v okně řezu.
- Ostrůvek šrafy myší (dnes jen příkazem / AI `holes`), šrafa klikem do uzavřené oblasti (Archicad „kouzelná
  hůlka“), editace úseku oblouku v řetězové čáře úchytem uprostřed úseku.
- Text a odkazová čára jako 2D kresba (popisky), kótování 2D čar, import DXF / PDF podkladu (postup etap).
- Kresba ve skupinách prvků; vrstva kresby v Archicadu = skupina anotací – přehled ve Vrstvách beze změny.
- Další typy čar z knihovny (dnes 4 základní: plná, čárkovaná, tečkovaná, čerchovaná).
