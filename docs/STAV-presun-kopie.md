# Stav – přesun a kopie s pomocnou čarou pro všechny prvky (K1, 2026-11-29)

Zadání: `docs/pravidla-interakce-bim-light.md`, sekce „Přesun a kopie s pomocnou čarou – pro všechny prvky
[R, 2026-11-29]“ (body 1–8). Scéna `?ukazka=presun-kopie`.

## Hotovo

- **Oprava (hlášení uživatele):** přesun, kopie a pole přichytávají základní i cílový bod i k vybraným prvkům
  (kopie příčky uvnitř obvodu se přichytí k příčce samé). Dřív `PointCommand` vybrané stěny z přichytávání
  vyřazoval. E2E `presun-kopie.spec.ts` (popisek přichycení „líc“ / „střed“ místo „pomocná čára“).
- **Jádro `packages/core/src/transform/`:** registr posunovačů – každý druh prvku dodá `move` (posun
  o vektor 3D), `copy` (kopie pro každý vektor, mapa původní → kopie) a `grips` (úchyty). Druhy: stěny,
  desky, střechy, trámy, otvory ve stěnách, otvory v deskách, elektro, místnosti, kóty, výškové kóty
  v půdorysu, řezy (jen přesun). Pořadí registru: konstrukce → prvky v hostiteli → kóty (přepojí se na kopie).
- **Příkazy:** `selection.move` (vektor {x, y, z?}), `selection.copy` (`vector` = jedna kopie, `vectors` =
  vícenásobná), `selection.copyArray` přepsán na stejnou službu (všechny druhy, `spacing` / `distribute`).
  Svislá složka (řez): stěna spodek + vršek, deska horní líc, střecha ref. čára, otvor parapet, trám z.
- **Vazby při kopii (bod 7):** trám – zakončení k prvku / pokos se přepojí na kopii prvku, nebo na prvek ve
  stejné poloze vůči kopii (sloupek pod jinou vaznici), jinak kolmý řez; vazba ke střeše a „pod krokvemi“
  zůstane pod toutéž střechou; pozednice se přepojí na zeď pod kopií. Stěna: auto-connect volných konců.
  Otvor ve stěně kopírované spolu s ním jde se stěnou (nezdvojí se). Otvor v desce s deskou → ke kopii desky.
- **Přichytávání (jádro `snap/`):** `angleStep` (15° pro přesun / kopii / pole), `edgeDirs` (rovnoběžně
  a kolmo k hranám stěn a obrysů, `snapEdgeDirs`), `points` (úchyty výběru, popisek „úchyt“). V řezu
  `resolveSectionSnap` s `angleStep` (polární sledování od základního bodu).
- **Řez:** `sectionMoveVector` – vektor mezi dvěma body výkresu řezu leží v rovině řezu (kolmo nula).
- **Dotazy pro AI:** `selection.grips`, `section.moveVector`. AI scénář `ai/scenario-move-copy.test.ts`.
- **Sandbox:** M / K / P nad celým výběrem (`move-copy-tools.ts`, `array-tool.ts`), náhled přes zkušební
  příkaz (`editor.preview`), tracker Vzdálenost + Úhel (Tab), vícenásobná kopie (Esc končí), volby
  „Pole – vzdálenost: rozteč / celková délka“ a „Další kopie od: originálu / poslední kopie“, šipky posunou
  celý výběr. Okno řezu: M / K / P (`ui/section/section-transform.ts`), náhled kresby řezu z modelu po
  zkušebním příkazu, přichycení k hranám řezu, 15°, číslo + Tab.
- Testy: `transform/move-copy.test.ts`, `transform/relink.test.ts`, `snap/polar.test.ts`, AI scénář, e2e
  `presun-kopie.spec.ts` (příčka, trám s Tab a vícenásobnou kopií, 15°, pole 6 × 4200, kopie v řezu).

## Rozhodl Code (k potvrzení)

1. **Kóta při přesunu a kopii (Revit):** posun samotné kóty posune jen kótovací čáru (průmět vektoru – podél
   líce u příčné kóty, kolmo u délkové); kóta po oblouku, poloměr a úhel se samotné neposouvají (poloha čáry
   se odvozuje od prvku). Kopie kóty vznikne **jen spolu s prvky, které kótuje** (přepojí se na jejich kopie,
   i otvory ve stěnách); samotná kóta se nekopíruje – příkaz to odmítne s vysvětlením.
2. **Řez se jen posouvá**, nekopíruje (je to pohled, ne prvek). Kopie výběru s řezem řez vynechá.
3. **Výšková kóta v půdorysu:** kopie čte úroveň pod svým novým bodem (Revit Spot Elevation), je odemčená;
   zamčenou nejde posunout. Praporky výškových kót v okně řezu mají dál vlastní tažení (nejsou v přesunu).
4. **Vícenásobná kopie: výchozí „od originálu“** (AutoCAD); „od poslední kopie“ (Revit Multiple) je volba.
   Každá kopie je samostatný krok Undo (jeden příkaz na kopii); pole je jeden krok.
5. **Úhel v trackeru přesunu** je absolutní (od vodorovné proti směru hodin), ne relativní k předchozí stěně.
6. **Místnost:** posun posune bod místnosti, razítko a ruční obrys; kopie dostane další volné číslo.
7. **Radiální pole** zůstává jen pro stěny (lineární pole jde pro všechny prvky).
8. Zadání zmiňuje „pole nápovědy (základ 36)“ – základ 36 v dokumentech není; nápovědou je popis příkazu
   v registru (`description`, ukazuje se v propisce, Ctrl+K a AI). Opravit číslo, pokud byl myšlen jiný základ.
9. **Celý dům** (návrhy 30. 12., B2; `building.transform`, `transform/whole-building.ts`): otočí a posune všechno, co
   patří domu – i skryté a zamčené (zámek zůstane), umístění skupin, řezy, výřezy půdorysů, kotvy kreseb na
   výkresech, ořez a kamery 3D. Stojí `site`, poloha projektu, situace a kresba v řezu (má vlastní souřadnice).
   Pohledy kolem domu se po otočení zamknou u svých fasád (obálka je umí jen rovnoběžné s osami) a dostanou jméno
   podle nového směru; při posunu dál sledují obálku. Výřez po otočení = nejmenší rovný obdélník, který původní
   pokryje. **Spáry dlažby** se nenatočí (směr patří typu povrchu, který mají i stěny) a program to napíše; vlastní
   směr podlahy v místnosti by byl nový údaj v datech. Trámy, které počítá krov, se po −15° liší do 0,05 mm
   (generátor zaokrouhluje na setiny). Přesunout spouští nástroj klikem jako dřív, *Celý dům* je na šipce ▾ vedle.
10. **Opraveno s tím:** kóta k rohu desky se s deskou otočí (dřív po otočení ukázala jiné číslo). Otočení, po kterém souměrná deska padne sama na sebe
    (180°), nepřehodí zábradlí a kóty na protější hranu – i u otočení výběru. Krov nepřidá
    krokev kvůli zaokrouhlení obrysu do 0,5 mm.

## Směr u dlouhých hran (hotovo, schválil uživatel 1. 1. 2027, natrvalo zapnuto)

Nález zkoušky podkroví 31. 12.: u hrany 13,4 m jsou 4° až 940 mm, roh nešel bez Altu posunout o málo.

**Jak to mají jinde:** AutoCAD ukáže polární směr, jen když je kurzor u něj blízko, a po odjetí zmizí; BricsCAD píše
výslovně, že rozhoduje čtvereček kurzoru přes přímku, tedy vzdálenost na obrazovce. Archicad má dosah kurzoru
v bodech obrazovky (podle fóra Graphisoftu výchozí 5). Revit mění krok úhlu podle zvětšení: po přiblížení jemnější.
Přesný počet bodů pro směr AutoCAD ani Revit v nápovědě neuvádějí.

**Rozhodl Code (potvrzeno uživatelem 1. 1. 2027):**

1. Dosah směru je **4 body obrazovky** a zároveň do 4° (`session/direction-reach.ts`, `snap/direction.ts`). Stejné
   4 body má začátek tahu, takže každý tah napříč hranou roh opravdu posune. Přichycení k bodům zůstává 10 bodů.
2. Čára kratší než asi 57 bodů obrazovky se chová přesně jako dosud, tam je 4° přísnější.
3. Pomocná čára ve směru vlastní dlouhé hrany má také 4 body, jinak by roh vrátila ona. Od jiných prvků dál 10.
4. Při psaní délky nebo úhlu drží směr do 4° jako dosud: jinak by stěna s napsanou délkou vyšla o zlomek stupně šikmo.
   Výjimka: číslo při tažení rohu obrysu je vzdálenost od jeho původního místa, tam dosah 4 bodů platí dál.
5. Roh, který leží na líci stěny, drží dál přichycení k tomu líci (10 bodů); menší posun = přiblížit nebo Alt.

**Navržené znění do `standard-rucni-kresleni.md` 2.2** (text pravidla se změní, až uživatel schválí i toto znění): „Směr se přitáhne ke kroku, když je od
něj do 4° a kurzor je do 4 bodů obrazovky od přitažené přímky; po přiblížení tedy jde kreslit jemněji. Při psaní
délky nebo úhlu rozhoduje jen 4°. **Shift** drží jen 0° / 90° bez ohledu na vzdálenost.“

## Otevřené

- Otočit (R), Zrcadlit (F) a Změnit velikost dál jen pro stěny (zrcadlit i otvory); rozšířit na registr
  posunovačů (přidat posunovačům `rotate` / `mirror`).
- Elektro prvky zatím nejdou vybrat v půdorysu – v posunovači jsou (AI), sandbox je přidá s nástrojem Elektro.
- Výškové kóty a popisy skladby v okně řezu nejsou v přesunu / kopii (mají vlastní tažení).
- Náhled vícenásobné kopie „od poslední“ ukazuje jen další kopii, ne celou řadu.
