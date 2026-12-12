# Návrh: střešní okna (2026-12-11) – schváleno uživatelem 2026-12-11

Podnět uživatele: „Teď mi došlo, že nemáme ještě střešní okna. Udělej si průzkum a připrav návrh.“
Navazuje na základ 19 (otvor v hostiteli, mezi jinými řezy jmenuje i „kolmo k rovině hostitele (střešní
okno)“), na `rozhodnuti-prvky-stavby.md` › 15 (střešní okno: hostitel střecha, osazení kolmo k rovině, výška
spodní hrany nad podlahou podkroví; krov u všech otvorů vygeneruje výměny), na `katalog-okna-dvere.md`
(typ + instance, mřížka polí, značky) a na schválené pravidlo značky otevírání (2026-12-11). **Schváleno
uživatelem 2026-12-11** („schvaluji střešní okna“); vzor značky neposlal, platí výchozí z Rozhodl Code 6.

## 1. Jak to vypadá a funguje v praxi

### Programy

- **Revit:** střešní okno je rodina založená na střeše. Při vložení vyřízne otvor kolmo k rovině střechy.
  Kategorie je Okna, takže je okno ve výkazu oken a nese popisku okna. Typ má šířku a výšku okna
  a stavební otvor (*Rough Width / Height*). Ostění ani lemování systém nezná, řeší je až rodina od výrobce.
  V půdorysu podkroví se okno nad rovinou řezu kreslí průmětem. Známá potíž: okno se v půdorysu neumí
  „říznout“. Řeší se to oblastí půdorysu nebo úpravou rodiny.
- **Archicad:** má samostatný nástroj *Střešní okno* (od verze 15). Klikem do střechy nebo skořepiny okno
  převezme její sklon. Hlavní parametry:
  - šířka a výška,
  - **uzamknutí polohy ve střeše** „vodorovně / svisle“, tedy co okno drží při změně sklonu (půdorys,
    nebo výšku),
  - výška parapetu / nadpraží od podlaží nebo od referenční čáry střechy, kotevní bod nahoře / dole,
  - *Curb height*, tj. o kolik rám vystupuje nad střechu.

  V půdorysu se okno výchozím způsobem kreslí 3D průmětem. Otvor ve střeše je vždy obdélník.
  Tvar ostění (kolmo, vodorovně) se upravuje ručně na hraně otvoru a po posunutí okna se ztratí. Výměny
  krokví Archicad sám nedělá.
- **Ardit:** neověřeno. Vzor rozhraní si vyžádám před etapou 1 (pracovní postup).

### Výrobci (veřejné technické příručky VELUX 2009, technické listy FAKRO a Roto)

- **Druhy otevírání:**
  - **kyvné**: osa uprostřed výšky, ovládací madlo nahoře,
  - **výklopně-kyvné**: klika dole, vyklopí se ven a dá se i otočit k mytí,
  - **výlez**: otvírá se do strany,
  - **balkon**: dvoudílné,
  - **doplňkové okno** pod střešním (šikmé nebo svislé),
  - **světlík pro plochou střechu** (0–15°).

  Sklon střechy: kyvná okna 15–90°, výklopně-kyvná typicky 15–55°, výlezy přibližně 20–65°. Okno pro
  sklon pod 15° je zvláštní řada.
- **Rozměry jsou rozměry vnějšího rámu.** Každý výrobce je značí po svém:
  - písmeno pro šířku a číslo pro výšku (VELUX MK04 = 78 × 98 cm),
  - pořadové číslo (FAKRO 06 = 78 × 118),
  - šířka/výška v cm (Roto 074/118).

  Běžné šířky jsou 55, 66, 78, 94, 114 a 134 cm, výšky 78, 98, 118, 140 a 160 cm. **Stavební (montážní)
  otvor** je o 40–60 mm širší a asi o 45 mm vyšší. Mezera mezi rámem a krokví je 20–30 mm z každé strany.
- **Osazení v hloubce:** okno se osazuje **standardně** nebo **zapuštěně** (asi o 40 mm níž, ryska na rámu).
  **Lemování** se volí podle krytiny:
  - profilovaná, do 90–120 mm,
  - plochá, do 8–16 mm.

  Okna jdou spojit do sestav: vedle sebe nebo nad sebou, s mezerou 18–100 mm. Pod lemování přijde
  **zateplovací sada** (izolační rám kolem okna). K vnitřní drážce rámu se napojí **parotěsná manžeta**.
- **Vnitřní ostění:** **horní ostění vodorovně, dolní svisle** (proudění teplého vzduchu po skle, víc
  světla). Boky se dělají kolmo k rámu nebo mírně rozevřené. Pod oknem se nechává mezera asi 50 mm pro
  proudění vzduchu od topení.

  Z toho plyne poloha výměn. Při tloušťce pláště D a sklonu α musí horní výměna ležet o D·cot α výš
  a dolní o D·tan α níž, než je rám (měřeno po sklonu). Při 45° jsou obě vzdálenosti rovné D.

  Častá varianta je **zalomené ostění**: u rámu 60–80 mm kolmo, dál vodorovně / svisle.
- **Výška osazení:** spodní hrana 850–1100 mm a horní hrana 1850–2200 mm nad podlahou. Měří se v místě,
  kde ostění dosedá na rám. U kyvného okna s madlem nahoře bývá spodní hrana 900–1100 mm, u okna s klikou
  dole 1200–1500 mm. Otevíravé okno má spodní hranu nejméně 850 mm nad podlahou (zábrana proti vypadnutí).
- **Krokve:** okno se vybírá tak, aby se vešlo mezi krokve. Okno šířky 78 se hodí pro osovou vzdálenost
  krokví 77–84 cm. Jinak se dělá **výměna**: krokev se přeruší a uloží na příčné trámy nad a pod oknem.
- **Osvětlení:** prosklení nejméně 10 % plochy podlahy (orientační pravidlo výrobců, předpisem je činitel
  denní osvětlenosti).

### Česká výkresová praxe (skripta ČVUT FA a VŠB podle ČSN 01 3420)

- **Půdorys podkroví:** rovina řezu je asi 1 m nad podlahou. Střešní okno leží většinou nad ní a kreslí se
  **průmětem rámu** do půdorysu. Obrys je tlustou čárou nad rovinou řezu, tedy **čerchovanou se dvěma
  tečkami** (stejně jako u nás U1 2026-12-06). **Úhlopříčky** se kreslí tenkou čárou téhož typu. Jeden
  zdroj kreslí obrys plnou čarou, převažuje ale dvojčerchovaná. Popis: značka okna, rozměr a výška spodní
  hrany.
- **Řez:** okno ve skutečném sklonu s ostěním (horní vodorovné, dolní svislé), výměny v řezu krovem.
- **Pohled:** obrys rámu a skla na střeše (zkrácený sklonem), značka otevírání.
- **Výkres střechy / krovu:** obrys okna nebo otvoru, krokve přerušené výměnami.
- **Výpis oken:** obvykle společný s ostatními okny. U střešních oken přibývá typ / rozměr výrobce,
  lemování, ovládání a výška spodní hrany.

## 2. Co už BIM-light má (inventura kódu)

| Oblast | Stav | Kde |
|---|---|---|
| Otvor ve stěně s výplní (okno, dveře) | hotovo. Poloha po stěně, výplň `opening.fill`, typ okna, mřížka polí, značky | `opening/`, `window/`, `panel-grid/` |
| Otvor ve střeše | hotovo, ale **jen svislý řez** a jen z generátoru vikýře. `slabOpening.create` střechu odmítne | `slab-opening/types.ts`, `roof/holes.ts` (`clipSolid` řeže svislými rovinami), `roof/hole-rims.ts` |
| Kresba otvoru ve střeše v půdorysu | obrys na horním / spodním líci, nad řezem čarou `above` | `roof/draw.ts`, `roof/draw-items.ts` (`roof.above`) |
| Výměny v krovu | hotovo pro každý otvor ve střeše: krajní krokve, přerušené krokve, výměny | `roof-frame/trimmers.ts` (`planeHoles` převádí otvor do souřadnic okapu a spádnice) |
| Rovina střechy | bod na rovině, normála, sklon, okap | `roof/planes.ts` (`roofGeometry`, `planeZ`), `wall-roof/underside.ts` (`zAt`), dotaz `roof.planes` |
| Druhy otevírání | `pivot` (kyvné), `top-hung` (vyklápěcí), `turn`… se značkami v pohledu | `panel-grid/types.ts`, `window/elevation.ts` (`operationSymbol`) |
| Ořez obecnou rovinou | na větvi nábytku: dílec skříně se ořízne rovinou střechy (šikmina) | `cabinet/clip.ts` na `nahledy/nabytek` |
| Šikmina místnosti | světlá výška podkroví, čára 1,3 m | `room/attic.ts` |
| Výpis oken, IFC | zdroj `windows` čte jen otvory ve stěně. Otvor ve střeše se do IFC nevyváží | `schedule/source-windows.ts` |

**Co chybí:**

1. **Kolmý řez a ostění.** `clipSolid` umí jen svislou rovinu z půdorysného obrysu. Potřebuje ořez
   **obecnou rovinou** (poloprostor), jako je na větvi nábytku.
2. **Výplň ve střeše.** `SlabOpening` nemá `fill` a `window/place.ts` počítá jen se stěnou
   (`wallSection`).
3. **Druh typu „střešní“.** `WindowKind` je jen `window | door`. Osazení typu je v tloušťce stěny
   a lemování chybí.
4. **Nástroj, příkazy, dotazy, kresba** (značka v půdorysu, řez, pohled, 3D okna v šikmé rovině), výpis
   a IFC otvoru ve střeše.

## 3. Návrh

### 3.1 Model: střešní okno = okno ve střeše, týž mechanismus otvoru (základ 19)

1. **Otvor ve střeše dostane druhý způsob řezu.** `SlabOpening` dostane volitelné `cut: 'vertical' | 'normal'`
   (výchozí `vertical` platí pro komín, prostup a vikýř).

   Kolmý otvor neukládá obrys v půdorysu, ale **polohu v rovině střechy**:
   `plane = { roofId, edge, s, t }`:
   - `edge` = hrana obrysu, ke které rovina patří,
   - `s` = vzdálenost středu otvoru po okapu od začátku hrany,
   - `t` = vzdálenost spodní hrany rámu od okapu po spádnici,
   - šířka a výška se berou z typu.

   Obrys v půdorysu se z toho jen odvozuje (základ 4: geometrie patří hostiteli). Proč jeden prvek: výběr,
   mazání, kopie, skupiny, kategorie „opening“, IFC a výměny v krovu už otvor ve střeše umí. Komín
   i střešní okno jsou tentýž otvor, liší se jen řezem, přesně jak říká základ 19.
2. **Výplň** je stejná jako u okna ve stěně: `fill = { typeId, mirror, tag… }` (`OpeningFill`).
   Otvor bez výplně je prázdný kolmý prostup (např. světlovod).
3. **Typ okna** dostane druh `kind: 'roof'`. Platí pro něj všechno z typu okna (značka O…, mřížka polí,
   kování, materiál, Pset, editor). Navíc má sekci **`roof`**:

   | Pole | Význam | Výchozí |
   |---|---|---|
   | `width`, `height` | rozměr rámu (u střešních oken se katalogový rozměr udává rámem) | 780 × 1180 |
   | `joint.side`, `joint.end` | montážní spára rám–otvor po stranách / nahoře a dole | 25 / 20 |
   | `frameDepth` | hloubka rámu (kolmo ke střeše) | 90 |
   | `inset` | osazení: `standard` / `recessed` + mm (zapuštěné o) | standard, 40 |
   | `flashing` | lemování: `profiled` / `flat` / `none` + výška nad krytinou | profiled, 40 |
   | `reveal.top` / `reveal.bottom` / `reveal.sides` | ostění: `horizontal` / `vertical` / `normal` (kolmo ke střeše) / `splay` (rozevřené o úhel) | vodorovně / svisle / kolmo |
   | `reveal.break` | zalomení u rámu (kolmý kus před ohybem, 0 = bez) | 0 |
   | `slopeMin`, `slopeMax` | povolený sklon střechy | 15° / 90° |
   | `control` | ovládání `top` (madlo nahoře) / `bottom` (klika dole) | podle otevírání |
   | `code`, `product` | rozměrový kód a výrobek (volný text, např. kód výrobce) | „78/118“ |

4. **Druhy otevírání:** použijí se stávající operace pole:
   - `pivot`: kyvné,
   - `top-hung`: výklopné,
   - `turn` se závěsem vlevo / vpravo: výlez,
   - `fixed`: pevné / světlík.

   Přibude jedna nová operace **`pivot-top-hung`** (výklopně-kyvné). Její značka je výklopná + kyvná,
   stejně jako `tilt-turn` skládá dvě značky.
5. **Instance (otvor):** poloha (`s`, `t`) a **ukotvení** `anchor: 'height' | 'plan'` (Archicad
   „Uzamknutí polohy ve střeše“). Při změně sklonu nebo výšky střechy okno drží buď **výšku spodní hrany
   nad podlažím** (výchozí), nebo **polohu v půdorysu**. Dále stav a varianta, zrcadlení a popis.
6. **Výška spodní hrany (SH)** = výška vnitřní spodní hrany rámu (kde dosedá ostění) nad úrovní podlaží
   podkroví. Obdobně **výška horní hrany (HH)**. Obě se jen počítají a zobrazují. Zadáním SH se přepočítá
   `t`.
7. **Knihovna** (`window/library.ts`, šablony, žádné katalogy výrobců, repo je veřejné):
   - obecné šablony **„Střešní okno kyvné“**, **„… výklopně-kyvné“**, **„Střešní výlez“** a **„Okno do
     ploché střechy“** (to až v etapě 4),
   - rozměry 55/78, 55/98, 66/118, 78/98, 78/118, 78/140, 94/118, 114/118, 114/140, 134/98,
   - název typu „Střešní okno kyvné 78/118“, značka O…,
   - konkrétní výrobek si uživatel napíše do `product`.

### 3.2 Geometrie: otvor, ostění, výměny

1. **Otvor kolmo ke střeše.** Vrstvy skladby nad spodním lícem rámu (krytina, latě, kontralatě, pojistná
   fólie) se prořežou **kolmým hranolem** velikosti stavebního otvoru (rám + spáry).
2. **Ostění.** Vrstvy pod spodním lícem rámu (krokve / izolace, parozábrana, rošt, SDK) se prořežou
   tělesem ostění. Jeho stěny vycházejí z vnitřních hran rámu:
   - horní rovina **vodorovně**,
   - dolní rovina **svisle**,
   - boky **kolmo** ke střeše,
   - případně se zalomením u rámu.

   Ořez obecnou rovinou (poloprostor) nahradí v `roof/holes.ts` svislou rovinu. Svislý otvor je pak jen
   zvláštní případ, kdy jsou všechny roviny svislé. Vnitřní plochy otvoru jsou ostění a dostanou
   materiál vnitřní vrstvy (SDK). Ve 3D, v řezu i v IFC je to stejné těleso (`roofSolidsCut`).
3. **Výměny v krovu** (`roof-frame/trimmers.ts`) dostanou obdélník otvoru **v úrovni krokví**, tedy průnik
   tělesa ostění s nosnou vrstvou. Horní výměna tak sama leží o D·cot α výš a dolní o D·tan α níž, jak
   chce výrobce. Žádné nové pravidlo, jen jiný vstup.
4. **Mezi krokve.** Při vkládání se okno přichytí doprostřed pole mezi krokvemi, pokud se do něj vejde se
   spárami (krov existuje a pole je dost široké). V info boxu je tlačítko **„Do pole mezi krokve“**.
   Když se okno nevejde nebo leží přes krokev, krov vytvoří výměnu (hotové chování). U krovu bez zapnutých
   „Vytvořit výměny“ je varování.
5. **Rám a lemování.** Rám je kvádr `width × height × frameDepth` v rovině střechy, spodním lícem na
   vrstvě pod krytinou (latě). Bez latí ve skladbě sedí na druhé vrstvě shora, zapuštěný o `inset` níž.
   Křídlo, sklo a kování vzniknou z mřížky polí jako u okna ve stěně, jen v souřadnicích roviny.
   Lemování je plechový rámeček kolem rámu nad krytinou (výška z typu). Zateplovací sada a manžeta jsou
   jen údaj typu pro výpis, nekreslí se.

### 3.3 Kresba ve všech pohledech (základy 5, 11, 32; pera a čáry jen přes funkci grafiky)

| Pohled | Studie (hrubá) | Projekt (střední) | Jemná podrobnost | Elektro |
|---|---|---|---|---|
| **Půdorys podkroví**, okno nad rovinou řezu | průmět obrysu rámu čarou nad řezem (dvojčerchovaná, tlustá) + úhlopříčky tenkou čarou téhož typu | totéž + obrys ostění na vnitřním líci (už dnes `roof.above`) + popis | + sklo (průmět) | jako ostatní okna v Elektro (podklad, šedě) |
| **Půdorys**, okno v řezu (nízká nadezdívka) | rám v řezu perem řezu, zbytek průmětem | totéž + popis | + křídlo | podklad |
| **Výkres střechy** (pohled shora) | obrys rámu | rám + sklo + lemování | + značka otevírání | – |
| **Řez** | rám a sklo ve sklonu, ostění tvarem otvoru | + křídlo, lemování čarou nad krytinou | + kování | podklad |
| **Pohled / fasáda** | obrys rámu (zkrácený sklonem) | + sklo + **značka otevírání** | + lemování | podklad |
| **Krov** | obrys otvoru v úrovni krokví, výměny (hotové) | totéž | totéž | – |
| **3D** | rám, sklo, ostění | + křídlo, lemování | + kování | – |

- **Značka otevírání** v pohledu platí podle schváleného pravidla (2026-12-11): čáry vycházejí z rohů
  u závěsů a vrchol je uprostřed strany kliky:
  - výklopné: z horních rohů, vrchol dole,
  - kyvné: stávající dvojice trojúhelníků k ose uprostřed,
  - výlez: z rohů u závěsů, vrchol uprostřed protější strany.

  Kreslí se **plnou tenkou čarou**, protože křídlo střešního okna se otvírá ven. Okna ve stěně mají
  zvenku čárkovaně.
- **Rovina řezu v půdorysu** nad střešním oknem se nezvedá (na rozdíl od okna ve stěně). Okno ve střeše
  je obvykle nad ní a kreslí se průmětem. Ručně se dá přepnout `planDisplay: auto | cut | overhead` jako
  u otvoru ve stěně.
- **Popis v půdorysu:** značka typu (O05), pod ní „78/118“ a „SH 1050“ (výška spodní hrany nad
  podlažím). V sadě zobrazení se zapíná stejně jako popis oken.
- **Nové položky kresby** (kategorie Okna, styly je mají jako data):
  - `window.roofDiagonals`: úhlopříčky v půdorysu (Studie i Projekt ano),
  - `window.roofFlashing`: lemování (Projekt ano),
  - `window.roofReveal`: obrys ostění v půdorysu (Projekt ano, Studie ne).

  Ostatní (rám, sklo, křídlo, otevírání, kování) jsou stávající položky `window.*`.

### 3.4 Výpis oken

Zdroj `windows` čte i střešní okna. Výchozí „Výpis oken a dveří“ je obsahuje a sloupec Druh má hodnotu
„střešní“. Nové sloupce (prázdné u oken ve stěně):

- kód / výrobek,
- rozměr rámu,
- ovládání (madlo nahoře / klika dole),
- lemování,
- sklon střechy,
- SH a HH,
- plocha prosklení.

Ve výkazech je nová předvolba **„Výpis střešních oken“** (filtr Druh = střešní).

### 3.5 Kontroly (varování, ne zákaz)

- SH pod 850 mm u otevíravého okna (zábrana proti vypadnutí),
- HH pod 1850 mm,
- sklon střechy mimo `slopeMin` až `slopeMax` typu,
- okno přes hranu roviny (hřeben, nároží, úžlabí, okap),
- dvě okna blíž než 100 mm,
- výměna potřebná, ale v krovu vypnutá.

Hranice jsou v nastavení projektu (`standards`), aby šly změnit.

### 3.6 Ovládání myší

- **Nástroj Střešní okno** je v liště vedle Okna. Info box nabízí šablonu / typ, SH (výchozí podle
  ovládání: madlo nahoře 1000, klika dole 1200), ukotvení a „Do pole mezi krokve“.
- Vkládá se **klikem do roviny střechy** v půdorysu podkroví (střecha je vidět nad řezem) nebo ve 3D.
  Pod kurzorem je náhled obrysu, dočasná kóta od okapu po spádnici a hodnota SH.
- **Vybrané okno:** úchop pro posun v rovině (po okapu i spádnici; s Shift jen jedním směrem), šipka
  zrcadlení (jako `window-flip`) a info box Instance / Typ jako u okna.
- **Editor typu:** stávající editor okna (pohled, mřížka polí, 3D náhled). Pro druh „střešní“ má sekci
  **Ve střeše** (osazení, lemování, ostění, sklon, ovládání) s náhledem **řezu** okna ve skladbě
  (obdoba náhledu půdorysné značky).

Před rozvržením nástroje a sekce editoru si vyžádám vzor z Arditu (pracovní postup).

### 3.7 AI: příkazy, dotazy, scénář (základy 6, 15)

- **Příkazy:**
  - `roofWindow.place` { `roofId?`, `point` (bod v půdorysu, rovina se najde pod ním) nebo
    `plane: {roofId, edge, s, t}`, `typeId | template`, `sill?` (SH), `anchor?`, `fitRafters?` },
  - `roofWindow.update` { `id`, `s?`, `t?`, `sill?`, `anchor?`, `planDisplay?` },
  - `roofWindow.fitRafters` { `id` }.

  Přesun, kopie, zrcadlení a smazání jdou běžnými příkazy otvoru (`slabOpening.move` pro kolmý otvor
  posouvá v rovině). Výplň mění `opening.setFill` / `flipFill`, typ `windowType.create / update`
  s `kind: 'roof'` a sekcí `roof`.

  Navíc oprava pro komín a prostup: `slabOpening.create` přijme střechu jako hostitele (`cut: 'vertical'`)
  a `roofOpening.create` vytvoří kolmý otvor bez výplně.
- **Dotazy:**
  - `roofWindow.list`: typ, rovina, sklon, s / t, SH a HH, rozměr otvoru, pole mezi krokvemi / výměna,
    varování,
  - `windowTemplate.list` s filtrem `kind: 'roof'`,
  - `roof.planes` (už je) pro výběr roviny podle orientace („jižní“).
- **Scénář** `ai/scenario-roof-windows.test.ts`: „Do podkroví dej dvě kyvná střešní okna 78/118 do jižní
  roviny, spodní hrana 1 m, mezi krokve.“ Postup: `roof.planes` → 2× `roofWindow.place` (fitRafters) →
  `roofWindow.list` (SH = 1000, v poli mezi krokvemi) → `roofFrame.list` (výměny jen tam, kde se okno
  nevešlo) → výpis.

  Druhý krok: „zvětši na 114/118“ → typ → výměna přibude.

## 4. Etapy a co uživatel uvidí

Vše je za přepínačem **`?flags=stresni-okna`**. Nová pole jsou volitelná, takže starší soubory se načtou
beze změny a `SCHEMA_VERSION` se nezvyšuje. Kdyby přesto bylo potřeba, zvýší se o +1 bez migrace
(vývojová fáze). Ukázka `?ukazka=stresni-okna`: podkroví se sedlovou střechou 40° a krovem, kyvné 78/118
mezi krokvemi, výklopně-kyvné 114/118 s výměnou, výlez 55/78 v protější rovině.

| Etapa | Obsah | Co uživatel uvidí |
|---|---|---|
| **E1 – okno ve střeše** | kolmý otvor a výplň v jádře, typ `roof` a šablony, řez vrstev obecnou rovinou s ostěním (vodorovně / svisle / kolmo), výměny z obrysu v úrovni krokví, příkazy + dotazy + scénář AI, nástroj klikem v půdorysu, info box, půdorysná značka (průmět + úhlopříčky + popis SH), 3D | V podkroví klikne do střechy, okno se posadí mezi krokve. Ve 3D je díra s ostěním a oknem, v půdorysu dvojčerchovaný obrys s úhlopříčkami a „SH 1050“, v krovu výměny. |
| **E2 – řez, pohled, styly** | okno v řezu (rám, sklo, křídlo, ostění, lemování), pohled / fasáda se značkou otevírání, výkres střechy, položky kresby ve stylech Studie / Projekt / Elektro, kontroly z 3.5 | Řez podkrovím s oknem a správným ostěním, pohled na střechu se značkami, varování „SH pod 850“. |
| **E3 – výpis, IFC, editor, 3D vkládání** | výpis oken se sloupci střešních oken a předvolba „Výpis střešních oken“, IFC (IfcWindow SKYLIGHT, otvor IfcOpeningElement ke IfcRoof, tím se doplní i chybějící IFC otvorů vikýře), sekce Ve střeše v editoru s náhledem řezu, vkládání klikem ve 3D, úchopy | Výpis s kódem, SH, lemováním. Editor ukáže řez osazením. |
| **E4 – později** | okno do ploché střechy / světlík (hostitel plochá střecha nebo deska, kolmo = svisle), sestavy oken (vedle sebe / nad sebou), doplňkové svislé okno pod střešním, balkon, stínění, kontrola osvětlení 10 % podlahy místnosti, skříň pod šikminou nesmí zakrýt ostění | podle potřeby |

Každá etapa je jedna funkce (akceptační list, test podle pravidla, ukázka, nápověda `docs/napoveda/`,
kontrola rozdílu). Schválením se zapne přepínač.

## 5. Rozhodl Code (k potvrzení, vše nastavitelné)

1. **Jeden prvek otvoru ve střeše** s `cut: vertical | normal` místo nového druhu prvku (základ 19: jeden
   mechanismus, tři způsoby řezu). Kolmý otvor ukládá polohu v rovině (`edge`, `s`, `t`). Při úpravě
   obrysu střechy se rovina najde znovu podle nejbližší hrany se stejným směrem okapu (jako „rehost“
   otvoru ve stěně).
2. **Rozměr typu = rozměr rámu** (u střešních oken se katalogový rozměr udává rámem). Stavební otvor =
   rám + spáry 25 po stranách a 20 nahoře / dole. U okna ve stěně je to naopak, typ tam určuje stavební
   otvor. Proto se ve výpisu zobrazí obojí.
3. **Výchozí ostění** podle výrobců: nahoře vodorovně, dole svisle, boky kolmo, bez zalomení. Volby
   kolmo / vodorovně / svisle / rozevřené a zalomení jsou v typu.
4. **Ukotvení výchozí „drží výšku spodní hrany“** (při změně sklonu se nemění SH, posune se po
   spádnici). Archicad nabízí obojí.
5. **SH se měří k vnitřní spodní hraně rámu nad úrovní podlaží** (jako parapet okna od spodku podlaží).
   Výchozí SH: madlo nahoře 1000, klika dole 1200.
6. **Půdorys:** okno nad rovinou řezu průmětem, obrys tlustou čarou nad řezem (dvojčerchovaná, U1)
   a úhlopříčky tenkou čarou téhož typu. Rovina řezu se nad střešním oknem nezvedá.
7. **Značka otevírání střešního okna v pohledu plnou tenkou čarou** (křídlo jde ven). Výklopně-kyvné je
   nová operace se dvěma značkami (výklopná + kyvná).
8. **Osazení v hloubce:** spodní líc rámu na vrstvě pod krytinou (latě), zapuštěné o 40 mm níž. Lemování
   se kreslí jako rámeček 40 mm nad krytinou. Zateplovací sada a parotěsná manžeta jsou jen údaj typu
   pro výpis.
9. **Do pole mezi krokve** je přichycení a tlačítko. Výměnu vytvoří krov sám (hotové), poloha výměn
   vyplyne z ostění.
10. **Kontroly jsou varování** s hranicemi v nastavení projektu: SH 850, HH 1850, sklon podle typu,
    odstup 100, přes hranu roviny.
11. **Knihovna bez výrobních katalogů:** obecné šablony a běžné rozměry rámu. Kód a výrobek jsou volný
    text typu (repo je veřejné).
12. **Okno do ploché střechy až v E4.** Jiný hostitel (plochá střecha / deska) a jiný tvar (světlík
    s nástavcem).

## 6. Otázka pro uživatele

**Máš vzor, jak kreslíš střešní okno v půdorysu podkroví (výkres nebo screenshot z Arditu)? Bez vzoru
platí výchozí z praxe: průmět rámu tlustou dvojčerchovanou čarou, tenké úhlopříčky a popis „O05 / 78/118 /
SH 1050“.**

Zdroje průzkumu (veřejné):
- Autodesk Revit Help (roof-based family, view range),
- Graphisoft Archicad Help AC 23 / 28 / 29 (Skylight Tool, parametry),
- VELUX Technická příručka 2009,
- technické listy FAKRO (kyvná okna, lemování) a Roto Designo,
- tzb-info (ovládání střešních oken), estav.cz a estrechy.cz (montáž),
- oknafenestra.cz (ostění),
- ČVUT FA – cvičení PS I (ČSN 01 3420),
- VŠB – zastřešení budov.
