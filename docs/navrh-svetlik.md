# Návrh: světlík do ploché střechy (střešní okna E4)

Stav: **návrh ke schválení** (2026-12-11). Navazuje na `docs/navrh-stresni-okna.md` (E1–E3 hotové v náhledu
`nahledy/stresni-okna`), bod 12 tam: „okno do ploché střechy až v E4, jiný hostitel a jiný tvar“.

## 1. Praxe (stručně)

- **Okno do ploché střechy** se osazuje do střech se sklonem 0–15°. Skládá se ze dvou dílů:
  - **základní díl** (rám s izolačním sklem, pevný nebo otvíravý) na **nástavci**;
  - **horní díl**: plochá skleněná deska se spádem, nebo kopule z plastu.
- **Nástavec** (obrubeň, „upstand“) vyvede okno nad povrch střechy, aby nebylo v zóně odstřikující vody.
  Běžná hranice je **150 mm nad povrchem střechy** (britská NHBC; FAKRO nástavec 15 cm). Výrobci uvádějí i 100
  a 75 mm. Na zelenou střechu se přidávají další nástavce.
- **Sklon skla:** plochá skleněná deska potřebuje spád 2–5°, který buď má sama, nebo ho dá šikmý nástavec.
  Kopule se osazuje i při 0°.
- **Druhy:**
  - pevné (jen světlo);
  - otvíravé, elektricky (větrání);
  - výlez na střechu (ručně, úhel otevření velký).
- **Rozměr** se udává světlým otvorem ve střeše, tedy vnitřním rozměrem nástavce: 60×60, 80×80, 90×90,
  100×100, 120×120, 60×90, 80×120, 100×150 cm. Kód a výrobek jsou volný text typu (repo je veřejné).
- **Archicad:** světlík je samostatný objekt.
  - Má parametr *výška obrubně*, tedy o kolik vystupuje rám z roviny střechy.
  - Vazbu ke střeše určuje *Constraint in Roof*: vodorovně nebo svisle.
  - Výkaz uvádí otvor ve střeše jako plochu a jako rozměr šířka × výška.
- **Revit:** okno hostované ve střeše; obrubeň je součást rodiny.

## 2. Co BIM-light má

- **Plochá střecha je deska** se skladbou střechy, například typ „Plochá střecha R1“ v ukázce
  `vyskova-sipka`. Prvek Střecha má sklon nejméně 1°.
- **Otvor v desce** (`SlabOpening`) prořízne desku svisle obrysem v půdorysu a už umí nést výplň
  (`fill`, E1).
- **Střešní okno** (E1–E3) zajišťuje typ okna se sekcí `roof`, výkaz, IFC SKYLIGHT, 3D a řez.

## 3. Návrh

1. **Hostitel = deska (plochá střecha).**
   - Světlík je otvor v desce se svislým řezem a výplní. Nový druh prvku nevzniká (základ 19).
   - Střecha s malým sklonem (1–15°) jako hostitel přijde později. Dnes se do ní dá vložit střešní okno
     kolmo.
2. **Typ:** v sekci `roof` typu okna přibude `flat`:
   - `upstand` – výška nástavce nad horním lícem skladby, výchozí 150;
   - `top` – `glass` (plochá skleněná deska se spádem 3°) nebo `dome` (kopule, výška 1/5 kratší strany);
   - `exit` – výlez.
   - Druh otevírání: pevné, výklopné, výlez.
   - Rozměr typu = světlý otvor = stavební otvor v desce.
3. **Šablony** (obecné, bez katalogu výrobců):
   - pevný světlík plochý 100×100;
   - výklopný plochý 80×80;
   - kopule pevná 90×90;
   - výlez s kopulí 100×100.
4. **Vložení:**
   - Nástroj *Střešní okno* (stejný nástroj): klik do desky ploché střechy v půdorysu nebo ve 3D vloží
     světlík se středem v bodě kliku. Natočení je podle nejbližší hrany desky, nebo zadané (Tab / info box).
   - Příkaz `skylight.place {slabId, center, rotation?, template | typeId}`.
   - Přesun, kopie a otočení fungují běžnými příkazy otvoru. Změna typu přepočte obrys kolem středu.
5. **Geometrie a kresba:**
   - 3D: nástavec (obvodový rám tloušťky 80 od horního líce skladby do výšky `upstand`), na něm rám se sklem.
     Navrchu je skleněná deska se spádem, nebo kopule (hranol se zkosením, ne koule – stačí pro výkres
     i 3D).
   - Řez: deska je proříznutá svisle. Nástavec a horní díl jsou řezem nebo pohledem stejnými položkami kresby
     jako střešní okno (rám, sklo, lemování).
   - Půdorys podlaží pod střechou: světlík je nad rovinou řezu, kreslí se průmětem stejně jako střešní okno
     (obrys dvojčerchovaně, úhlopříčky) s popisem kódu a rozměru.
   - Výkres střechy (pohled shora): obrys nástavce a sklo.
6. **Kontroly (varování, hranice v nastavení projektu):**
   - nástavec nižší než 150 nad povrchem střechy;
   - světlík přes okraj desky;
   - odstup od jiného světlíku pod 100.
7. **Výkaz, IFC, AI:**
   - Výkaz: druh „světlík“ ve výpisu oken a ve výpisu střešních oken. Sloupce nástavec a horní díl.
   - IFC: `IfcWindow` SKYLIGHT, otvor `IfcOpeningElement` k desce (`IfcSlab` ROOF).
   - AI: příkaz `skylight.place`, dotaz `roofWindow.list` vrací i světlíky, krok ve scénáři AI.
   - Osvětlení `room.daylight` započte i světlíky nad místností.
8. **Ukázka** `?ukazka=svetlik`: přízemní dům s plochou střechou (deska R1). Obsahuje pevný plochý 100×100 nad
   chodbou, kopuli 90×90 nad koupelnou a výlez 100×100 nad schodištěm.
9. **Mimo tento krok:**
   - světlíková šachta podhledem (dnes jde ručně otvorem v podhledu);
   - pásové světlíky;
   - stínění;
   - šikmý nástavec pro sklon pod 2°.

## 4. Rozhodl Code (k potvrzení, vše nastavitelné)

1. Hostitel jen deska; střecha 1–15° až později.
2. Rozměr typu = světlý otvor nástavce = otvor v desce (u střešního okna je to rám, tady otvor – podle
   katalogů pro ploché střechy).
3. Výchozí nástavec 150 nad horním lícem skladby (tedy nad štěrkem nebo kačírkem), tloušťka 80.
4. Kopule se kreslí zjednodušeně (komolý jehlan), ne jako plocha dvojí křivosti.
5. Stejný nástroj Střešní okno: podle hostitele pod kurzorem (šikmá střecha / deska) vloží okno nebo světlík.

Zdroje: technické listy VELUX (CFP/CVP, kopule ISD), FAKRO (okna do plochých střech, nástavec XRD),
NHBC Standards 7.1.15, IKO (výška obrubní), nápověda Archicadu (Skylight Listing Parameters).
