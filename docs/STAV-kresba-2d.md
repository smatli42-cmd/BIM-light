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

## Otevřené

- Úhlová kóta mezi 2D čarami; pomocné čáry při kreslení v okně řezu.
- Ostrůvek šrafy myší (dnes jen příkazem / AI `holes`), šrafa klikem do uzavřené oblasti (Archicad „kouzelná
  hůlka“), editace úseku oblouku v řetězové čáře úchytem uprostřed úseku.
- Text a odkazová čára jako 2D kresba (popisky), kótování 2D čar, import DXF / PDF podkladu (postup etap).
- Kresba ve skupinách prvků; vrstva kresby v Archicadu = skupina anotací – přehled ve Vrstvách beze změny.
- Další typy čar z knihovny (dnes 4 základní: plná, čárkovaná, tečkovaná, čerchovaná).
