---
id: vykresy
nazev: Výkresy a Organizátor
oddil: Začínáme
poradi: 24
---
**Výkres** je list papíru s rámečkem a razítkem, na kterém leží **kresby** – živé odkazy na pohledy projektu
(uložený pohled podlaží, řez nebo pohled, výkres místnosti). Kresba se nikdy neaktualizuje ručně: změníš-li
model nebo pohled, změní se i na výkrese. Měřítko a výřez patří pohledu. Vzor je *Organizátor* v Arditu
a *Layout Book* v Archicadu. Zatím je funkce zkušební: zapne ji adresa s `?flags=vykresy`
([ukázka](ukazka:vykresy)).

## Jak na to

- **Obsah › Výkresy** ukazuje výkresy po **složkách** (části dokumentace: C Situační výkresy, D.1.1
  Architektonicko-stavební řešení, Atypy, Interiér…). **+ Složka…** přidá složku z předvolby.
- Číslo výkresu se tvoří samo: předpona složky + pořadí (**D.1.1.01**). Přetažením výkresu do jiné složky
  nebo na jiné místo se čísla přepočítají. Ručně zapsané číslo zůstane; **Nečíslovat** vyřadí titulní list.
- **Organizátor** (tlačítko v Obsahu › Výkresy) má sloupce **Projekt → Pohledy → Výkresy → Export**.
  Do **Pohledů** táhni podlaží (uloží se jako pohled), řez, pohled nebo výkres místnosti (spárořez); **✕**
  ho z Pohledů odebere (v projektu zůstane). Táhni podlaží, řez, výkres místnosti nebo pohled na výkres =
  kresba; na složku nebo do prázdna = **nový výkres**. Totéž tlačítky *Nový výkres* a *Umístit na výkres*.
- **Přejmenovat:** **F2** nebo dvojklik na pohled, podlaží nebo řez v Organizátoru; **F2** na výkres, dvojklik
  nebo **F2** na složku; v Obsahu › Pohledy **F2**. Každé přejmenování je jeden krok Zpět.
- **Dvojklik** na výkres ho otevře v okně (záložka okna). Kresbu táhni myší: přichytí se k okrajům rámečku,
  k okrajům a osám jiných kreseb a k **projekční vazbě** (stejné místo modelu nad sebou – půdorys a řez, nebo
  stejné výšky vedle sebe u řezů). **Alt** = bez přichycení, **Shift** = jen svisle nebo vodorovně, **šipky**
  posunou o 1 mm (se Shift o 10 mm), **Delete** kresbu odebere. Dvojklik na kresbu otevře její pohled.
- Vpravo je panel **Výkres**: číslo, název (prázdný = název první kresby), údaje výkresu (vypracoval,
  kontroloval, datum vydání, změna, status). Prázdné pole bere hodnotu z
  [Informací o projektu](napoveda:informace-o-projektu). Vybraná kresba má měřítko (patří pohledu – změní ho
  všude), titulek (zaškrtávátko *Titulek* ho skryje) a *Odebrat z výkresu*.
- **Titulek kresby** je celý řádek s poli – výchozí `{Číslo kresby}  {Název pohledu}  {Měřítko}`. **Dvojklik
  na titulek** (nebo pole *Text titulku*) ukáže celý řádek: číslo i měřítko smíš smazat, přesunout nebo k nim
  připsat text; pole se dál počítají (změna měřítka se propíše). Přepis platí jen pro tuto kresbu, *Výchozí
  text titulku* ho vrátí. Vzor pro všechny kresby výkresu je v panelu výkresu (*Vzor titulků*).
- **Titulek přesuneš tahem** nezávisle na rámečku: přichytí se pod nebo nad kresbu, k levému okraji a ke středu
  (**Alt** = bez přichycení); s kresbou pak jede. *Vrátit polohu titulku* ho dá zpět pod kresbu.
- **Ořez kresby:** vybraná kresba má na rámečku úchopy – táhni hranu nebo roh a kresba se ořízne (obsah stojí,
  mění se jen rámeček). Platí pro půdorys, řez, pohled, výkres obkladu i pohledy atypu skříně. *Zrušit ořez*
  v panelu kresby vrátí celý pohled. Ořez patří kresbě na tomto výkrese.
- **Výkres atypu skříně:** pohledy z *Výkres atypu* v editoru skříně (půdorys s výřezem, pohled A, řez B)
  táhni z Organizátoru na výkres ve složce Atypy jako ostatní pohledy.
- **Razítko CZ** se vyplní samo: kancelář, hlavní projektant, stavba, investor, stupeň, část (složka), název
  a číslo výkresu, měřítko (víc měřítek = „dle výkresu“), formát, datum, „výkres X z Y“. Formát vybereš
  v záhlaví okna (A4 až A0, skládané A4×3 až A4×6, naležato).

## Pro AI

Příkazy `sheetFolder.create / update / delete`, `sheet.create / update / move / delete`, `sheet.place`,
`organizer.addView / removeView` (sloupec Pohledy; seznam v `sheet.list` › *views*), `sheet.cropDrawing`, `sheet.setDrawingTitle` (celý řádek s poli), `sheet.setTitlePos`, `sheet.setTitleTemplate`
(ořez kresby; celý rozsah pohledu ukáže `sheet.drawings` › *box*)
(i podlaží rovnou a do nového výkresu), `sheet.moveDrawing`, `sheet.removeDrawing`, `sheet.setDrawingTitle`;
dotazy `sheet.list` a `sheet.drawings`.

## Zatím ne

Vlastní razítko kreslené v programu, text, legenda a výkaz na výkrese, *Nejmenší formát* a výkres atypu skříně
(etapa V3); 3D pohled na výkrese; export do PDF a tisk až později.
