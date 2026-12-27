# Návrh: kuchyňské skříňky na nožkách a pravidla soklu

Stav: návrh schválen 2026-12-21; **etapa 1 schválena uživatelem 2026-12-22** a sloučena do main (ukázka
`?ukazka=nozky`), **etapa 2** (řady do L a U, volný konec, ostrůvek, společný
sokl a boky na podlaze) **schválena uživatelem 2026-12-22** a sloučena do main (ukázka `?ukazka=nozky-2`, kap. 6). Podnět: dotaz uživatele 21. 12., zda jdou
kuchyňské skříňky dělat na nožkách. Souvisí: oprava výchozího odsazení společného soklu (běží souběžně
v jiné session – sokl přes celou délku byl posunutý dozadu); tento návrh na ni jen odkazuje.

## 1. Průzkum praxe (krátce)

**Jak se to dělá:** spodní skříňka nestojí boky na podlaze, ale na **rektifikačních nožkách** (výškově
stavitelná plastová noha přišroubovaná nebo nasunutá do dna). Výška se srovná na nerovnou podlahu.
Sokl už nenese – je to **lišta na klipech** (plastová spona nacvaknutá na nožku), sundá se kvůli úklidu
nebo opravě. Boky končí u dna, korpus je o výšku soklu kratší.

| Věc | Praxe | Zdroj |
|---|---|---|
| Výška nožky | IKEA METOD 8 cm: 75–95 mm; nízká 50–65 mm. Häfele AXILO 78: řady 60 / 80 / 100 / 125 mm, rozsahy 53–80, 70–100, 90–120, 115–145 mm. Hettich Korrekt: sokl 70 → 62–86, sokl 130 → 119–155 | [IKEA][ikea], [Häfele][axilo], [Hettich][korrekt] |
| Výška soklu | nejčastěji 100–150 mm (IKEA 80, Häfele/UK 150, kontinent 100–120); zásuvka v soklu až od 150 | [Hettich][korrekt], [Screwfix][sfx] |
| Počet nožek | běžně 4 (2 vpředu, 2 vzadu); IKEA: zadní lze vynechat, skříň visí na stěně; široké skříně (od ~900–1000 mm) nožka navíc vpředu uprostřed; nosnost 125–150 kg na nožku | [IKEA][ikea-kb], [WOODWEB][woodweb], [Screwfix][sfx] |
| Poloha nožek | Cabinet Vision (systém AXILO): vzdálenost osy nožky od čela, zad, a konců skříně – 4 nastavitelná čísla; nožky „za soklem“ | [Cabinet Vision][cv-axilo] |
| Klipy | ne na každé nožce, jen kolik drží lištu (typicky 2 na díl soklu, u dlouhého dílu víc) | [Weatherstrong][ws], [Howdens][howdens] |
| Odsazení soklu za lícem čel | 50–75 mm (min. 50 kvůli špičkám); Revit katalogy 3″ ≈ 75 mm | [Wikipedia][kick], [Noble][noble] |
| Materiál, tloušťka | lamino / MDF 16–18 mm v barvě korpusu, nebo hliníkový profil (u výšky 140–150 mm); v rohu na pokos nebo rohovou spojkou 90° | [DIY-kitchens][diyk], [B&Q][bq] |
| Konce | u myčky se sokl zkracuje / vyřezává podle návodu spotřebiče; u volného konce linky se sokl zalomí kolem (boční sokl) nebo končí krycím bokem; u stěny končí na stěně | [Howdens][howdens], [Miele][miele] |
| Vysoké skříně | stejné nožky a společný sokl; zatížení větší → nožky navíc (pravidlo nedohledáno, návrh Code) | [WOODWEB][woodweb] |
| Ostrůvek | sokl ze všech stran (4 díly, rohy na pokos), nožky dál od okraje, ať je sokl zakryje | běžná praxe, zdroj s čísly nedohledán |

**Výrobci:** Blum nožky nedělá (panty, výsuvy) – v praxi Häfele (AXILO), Hettich (Korrekt), Camar
(Camar nabízí v ČR rektifikační a soklové nožky; katalog s rozsahy nedohledán). České truhlárny a e-shopy
uvádějí jen „stavitelné nožky“ – číselná pravidla (zapuštění, počet) zveřejněná nemají.

**Programy:**
- **Cabinet Vision** – sokl („Toe“) jako vlastnost skříně (výška, hloubka), nožky AXILO jako systém
  s polohou od čela / zad / konců; sokl a nožky jdou do výpisu.
- **Revit** (katalogové rodiny) – volba „toe kick base / legs“, výška a hloubka zapuštění v typu; sokl
  mezi sousedními skříněmi není spojitý (každá rodina svůj) – známá slabina.
- **Archicad** – kuchyňské objekty mají sokl jako parametr skříně; společný sokl přes linku jen ruční
  objekt nebo lišta (komunita radí „nožky + sokl vpředu“).
- **imos / Woodwork for Inventor** – dokumentace k nožkám nedohledána; imos má sokl jako konstrukční
  prvek sestavy (podle obecného popisu, neověřeno).

Závěr praxe: **sokl je vlastnost linky, nožky vlastnost skříně**; truhlářské programy (Cabinet Vision) to
mají správně, Revit / Archicad ne. BIM-light už má společný sokl sestavy (A5c) – na to navážeme.

## 2. Dnešní stav v programu

- **Sokl skříně** (`cabinet/corpus.ts`, `PLINTH_STYLES = ['recessed', 'flush']`):
  - *zapuštěný* (`recessed`) – deska mezi boky v rovině líce korpusu (hned za dvířky), boky na podlahu;
  - *předsazený* (`flush`) – přes celou šířku v líci čel (STAV-nabytek 61, 83).
  - Výška `corpus.plinth`; dno a záda začínají nad soklem.
- **Společný sokl sestavy** (A5c, `furniture-assembly/`, `SHARED_DEFAULTS.plinth`): tloušťka 16, zapuštění
  50, výška ze soklu kusů (jinak 100); vlastní sokly kusů se skryjí (`plinthShared`). Zapuštění jde táhnout
  (`shared-setback.ts`, přichytí se k líci korpusu / čel). Výchozí poloha se teď opravuje v jiné session.
- **Kování `foot`** (`cabinet/fittings.ts`): nožka 40 × 40 pod dnem, jen přes `cabinet.addFitting`; korpus
  **nezvedne** (boky dál na podlaze) – je to jen značka do výpisu kování.

Chybí tedy: korpus zvednutý na nožky, sokl jako lišta na klipech, nožky z pravidla podle šířky.

## 3. Návrh

### 3.1 Třetí druh soklu „na nožkách“ (`legs`)

`PLINTH_STYLES = ['recessed', 'flush', 'legs']`. U druhu `legs`:
- **Korpus** stojí na nožkách: boky začínají ve výšce soklu (jako u předsazeného soklu na boky), dno ve
  výšce soklu, záda od dna. Výška skříně zůstává celková (podlaha → vršek).
- **Nožky** se vygenerují samy (ne ruční kování): válec Ø 40 mm (nastavitelné) od podlahy ke dnu.
- **Sokl** = soklová lišta přes šířku skříně, odsazená za líc čel; drží na klipech. U skříně v sestavě
  s jinými ji nahradí společný sokl (jako dnes).

| Nastavení | Výchozí | Rozsah / poznámka |
|---|---|---|
| Výška soklu (= výška nožky) | 100 | 50–200; hlásí, když je mimo rozsah zvolené řady nožek |
| Řada nožek (rozsah nastavení) | 100 → 90–120 | tabulka řad 60 / 80 / 100 / 125 / 150 podle Häfele; data, ne kód |
| Počet nožek | podle šířky: do 600 → 4, 601–1000 → 5 (+ vpředu uprostřed), nad 1000 → 6 | ruční číslo přepíše pravidlo |
| Zadní nožky | ano | vypnout = skříň visí na stěně (IKEA); jen přední řada |
| Poloha os nožek | od líce korpusu 70, od zad 50, od boku 50 | čtyři čísla jako Cabinet Vision |
| Odsazení lišty za lícem čel | 50 | 0–150; stejné číslo jako společný sokl |
| Tloušťka lišty | 16 | role „sokl“ (materiál, hrana) |
| Klipy | 2 na lištu, nad 1000 mm 3 | jen do výpisu, kreslí se jen v podrobné kresbě |

Nožky leží vždy za lištou: kontrola „nožka před soklem“ (osa nožky blíž líci lišty než její tloušťka + poloměr nožky) = varování
s opravou „posunout nožky“.

### 3.2 Pravidla soklu – všechny tři druhy (návrh k potvrzení)

| # | Pravidlo | zapuštěný | předsazený | na nožkách |
|---|---|---|---|---|
| S1 | Co nese korpus | boky na podlaze | sokl (boky na soklu) nebo boky | nožky |
| S2 | Líc soklu | v líci korpusu (dnešní poloha) | v líci čel | 50 mm za lícem čel (kuchyňský sokl) |
| S3 | Délka | mezi boky | přes celou šířku | přes celou šířku skříně |
| S4 | Výška výchozí | 100 | 100 | 100 |
| S5 | Tloušťka výchozí | 16 (role sokl) | 16 | 16 |
| S6 | V sestavě | společný sokl v líci korpusů | společný sokl v líci čel (zapuštění 0 od čel) | společný sokl, zapuštění 50 |
| S7 | Vnitřní roh linky | rohy na pokos | na pokos | na pokos |
| S8 | Volný konec linky | sokl končí v líci boku | zalomí se kolem boku (boční sokl) | zalomí se kolem boku, stejné odsazení |
| S9 | Konec u stěny | končí na stěně | končí na stěně | končí na stěně |
| S10 | U spotřebiče (myčka, pod. troubu) | sokl se přeruší v šířce spotřebiče (čelo k podlaze) | dtto | dtto; spotřebič má vlastní nožky |
| S11 | Vysoká skříň | jako spodní, stejná výška soklu v řadě | dtto | 4 nožky vždy, nad 600 mm šířky 6 |
| S12 | Ostrůvek | sokl ze všech 4 stran | dtto | dtto, nožky od okraje o odsazení + 20 |

Pozn. k S10 (rozhodl uživatel 2026-12-27): v místě pro myčku bez korpusu běží sokl průběžně a čelo myčky končí nad
ním (`navrh-linka-spotrebice.md`, zatím nepostaveno). Přerušený sokl zůstává u myčky ve vlastní skříňce bez soklu.

Pozn. k S2 (rozhodl uživatel 2026-12-21): kuchyňská linka má sokl zapuštěný 50 mm – to je sokl na nožkách.
Atypické skříně mají sokl buď v líci korpusu (zapuštěný, beze změny), nebo v líci dvířek (předsazený).
Společný sokl sestavy se řídí druhem soklu: zapuštěný → líc korpusů, předsazený → líc čel, nožky → 50 mm.

S8 (zalomení) a S12 (ostrůvek) potřebují řady sestavy do L / obvod; dnes sestava zná jen jednu osu
(A5c, Rozhodl Code 7). Proto **etapa 2**; etapa 1 dělá S1–S6, S9–S11 a pokos jen u rohu dvou sestav.
Etapa 2 je hotová (kap. 6): sestava pozná řady sama z polohy kusů.

### 3.3 Kresba

| Kde | Hrubá | Střední | Podrobná |
|---|---|---|---|
| Půdorys | nožky ne, lišta ne | lišta čárkovaně (skrytá pod korpusem) | + nožky čárkovaně kroužkem |
| Pohled | lišta (plocha soklu) | lišta | + nožky za lištou skrytě, klipy ne |
| Řez | lišta + mezera pod dnem | lišta, nožka v řezu | + klip, rozsah nastavení kótou (např. 90–120) |
| 3D | korpus nad podlahou, lišta | + nožky | + klipy |

Grafika přes funkci grafiky (základy 11, 32) – nové kategorie „nožka“ a „klip“ v tabulce pravidel, žádné
pevné čáry v generátoru.

### 3.4 Výkaz

- Dílce: soklová lišta jako dílec (délka × výška × tloušťka), u společného soklu jeden kus sestavy.
- Kování: „Nožka rektifikační 90–120 … n ks“, „Klip soklu … n ks“ (sčítá se po typu, jako madla J5).
- Souhrn sestavy: „Soklová lišta … bm“ (běžné metry, součet délek).

### 3.5 Sestava a společný sokl

- Společný sokl nad kusy na nožkách = soklová lišta přes celou řadu (dnes stejné, jen klipy do výpisu).
- Smíšená řada (některé kusy na nožkách, jiné se zapuštěným soklem): společný sokl jede po všech, výška
  podle prvního kusu; kus s jinou výškou soklu = varování „různé výšky soklu v řadě“ s opravou „sjednotit“.
- Druh soklu jde nastavit pro celou sestavu najednou (`assembly.setPlinthStyle`).

### 3.6 Příkazy pro AI (registr)

- `cabinet.setCorpus { plinthStyle: 'legs', plinth, legs: { series, count, back, inset: {front, back, side} } }`
  – rozšíření stávajícího příkazu, `count: 'auto'` = pravidlo podle šířky.
- `cabinet.setPlinth { setback, thickness, clips }` – lišta skříně.
- `assembly.setPlinthStyle { id, style, height }` – celá sestava.
- Dotaz `cabinet.legs` (polohy nožek, rozsah, kontrola „nožka před soklem“) v `queries/`.
- Krok scénáře AI: „dej celou kuchyňskou linku na nožky 120“ = jeden krok Zpět.
- Stávající kování `foot` zůstane pro volný nábytek (komoda, stolek); u skříně s `legs` ho panel nenabízí.

### 3.7 Editor skříně myší

- Volba druhu soklu ve vlastnostech korpusu: tři ikony (zapuštěný / předsazený / na nožkách).
- Klik na nožku → vlastnosti nožek (řada, počet, odsazení); tah nožky mění odsazení od boku / čela pro
  všechny nožky souměrně (jako tah police), přichytí se k pravidlu.
- Tah čela lišty = zapuštění (stejné jako `shared-setback.ts` u společného soklu).
- Dočasné kóty: osa nožky od boku a od čela, zapuštění lišty od líce čel.

## 4. Akceptační list (co má vyjít)

1. Skříň 600 × 720 × 560, sokl na nožkách 100 → boky začínají ve 100, 4 nožky Ø 40 (osy 50 od boků,
   70 od líce korpusu, 50 od zad), lišta 600 × 100 × 16 s lícem 50 mm za lícem dvířek; výpis: 4 nožky 90–120, 2 klipy.
2. Skříň 900 → 5 nožek (pátá vpředu uprostřed); 1200 → 6; ruční `count: 4` u 1200 platí.
3. Zadní nožky vypnuté → 2 nožky (u šířky 900 → 3), výpis se změní.
4. Řez skříní na podrobnou kresbu: nožka v řezu, klip, kóta rozsahu „90–120“; v hrubé kresbě jen lišta
   a mezera pod dnem.
5. Sestava 4 spodních skříní na nožkách (2400 mm) se společným soklem → jedna lišta 2400 × 100 × 16,
   zapuštění 50, v souhrnu „Soklová lišta 2,40 bm“, nožky 16 ks, klipy podle dílů.
6. Řada s myčkou (spotřebič bez soklu) → společná lišta přerušená v šířce myčky, dva díly.
7. Nožka posunutá tahem před lištu → varování „nožka před soklem“ s opravou; `assembly.setPlinthStyle
   {style: 'legs', height: 120}` přepne celou sestavu jedním krokem Zpět.
8. Zapuštěný sokl zůstává v líci korpusu, předsazený v líci čel; 50 mm za čely jen u soklu na nožkách (S2).

## 5. Formát dat a rozsah

- **Mění formát dat:** nová hodnota `plinthStyle: 'legs'`, nová pole `corpus.legs` a parametry lišty
  (zapuštění, klipy) → `SCHEMA_VERSION` +1, bez migrací (vývojová fáze). Výchozí vzhled zapuštěného soklu
  (S2) přepínač neschová → **náhled** `nahledy/nozky`, ne jen `?flags=`.
- Odhad: etapa 1 (druh `legs`, nožky z pravidla, lišta, kresba, výkaz, příkazy, editor, S2, S6, S9–S11)
  = jedna funkce ~1–1,5 dne. Etapa 2 (zalomení kolem volného konce, ostrůvek ze 4 stran, řady do L) až
  s řadami sestavy do L.

## 6. Akceptační list etapy 2 (řady sestavy, 2026-12-22)

1. **Řady** se poznají z polohy a natočení kusů: rovná 1, L 2, U 3, ostrůvek 2 zády k sobě. Rovná sestava má
   stejné dílce jako dřív (výjimka: zapuštěný sokl na volném konci, S8).
2. **S7:** linka do L 1800 × 900 na nožkách → lišty se sejdou uvnitř sestavy na pokos 45°, do U na dvou
   místech; stejný výsledek jako roh dvou sestav.
3. **S8:** volný konec – zapuštěný sokl končí v líci boku; předsazený a na nožkách se zalomí kolem boku se
   stejným odsazením. Stěna nebo další kus u konce = bez zalomení, po jejich smazání se zalomí.
4. **S12:** ostrůvek (dvě řady zády k sobě i jedna řada v místnosti) má sokl ze čtyř stran, nožky u obcházené
   strany mají kraj o 20 mm za lícem lišty.
5. Rameno opřené o řadu (poloostrov) sokl uvnitř nepřeruší. Konec na kolmém rameni jde táhnout, kótovat a
   zadat; první řada a roh při tom stojí.
6. Výpis: každá lišta zvlášť s délkou, poznámka o straně a druhu pokosu, běžné metry a klipy včetně bočních
   a zadních lišt; panel píše délky po řadách „850 + 1506 + 1816“.
7. Ostatní společné díly jdou po stejných řadách: krycí deska má v rohu jeden kus, krycí záda jdou po zádech.
8. Editor, příkazy a dotaz `assembly.list` (`rows`) umí totéž; zamčená lišta, která přestala sedět, to hlásí
   a *Opravit* zámek zruší (N1-1).

### 6.1 Společný sokl a boky na podlaze (připomínka uživatele k náhledu, 2026-12-22)

„Jsou v něm vidět bočnice korpusu, ale ty by měly být pouze k soklu, ne do něj.“ Týká se boků, které jdou až na
podlahu (zapuštěný a předsazený sokl). Pole **Konce** společného soklu (`ends`):

1. **Přes celou délku** (`full`, výchozí): lišta je jeden kus od vnějšího líce levého krajního boku po vnější líc
   pravého; všechny boky v řadě mají vpředu dole výřez (tloušťka lišty × výška soklu) a končí za lištou.
2. **Mezi krajní boky** (`between`): krajní boky jdou celé k podlaze až do líce, lišta je na ně zevnitř doražená;
   vnitřní boky mají výřez, lišta mezi krajními boky je nepřerušená.
3. V žádné variantě se dílce neprotínají (3D, řez, kolize) a zepředu není v liště vidět bok. Líc lišty zůstává.
4. Dvě názorné volby v panelu společného soklu, stejný údaj v příkazu; přepnutí je jeden krok Zpět. Po přepnutí i
   odebrání soklu se boky vrátí do správného tvaru.
5. Výřez je skutečný: seznam dílců, půdorys, řez, pohled z boku.
6. Kde bok k podlaze nejde (nožky, předsazený sokl bez dvířek), nic se nemění. Vratka, která by ležela v boku,
   bok zkrátí nad sokl (nález N2-1); ve variantě 2 vratku nahradí sám krajní bok.
7. Lišta delší než deska se dál jen hlásí (nutný spoj), počet dílců se nemění.
8. Označení podle výroby: varianta 1 stejné skříňky nerozliší, ve variantě 2 je krajní jiná než vnitřní. Výřezy
   se dopočítávají, otisk knihovny je nebere jako úpravu.

## Rozhodl Code (návrh)

1. Nožky jsou součást druhu soklu, ne ruční kování – stejně jako Cabinet Vision; kování `foot` zůstává
   pro volný nábytek.
2. Výchozí výška 100 (česká praxe 100–120), řada nožek a rozsahy jsou data (tabulka), ne kód.
3. Počet nožek podle šířky 4 / 5 / 6 (hranice 600 / 1000), ruční číslo má přednost.
4. Zapuštění lišty 50 mm za lícem čel jen u soklu na nožkách (kuchyňský); zapuštěný a předsazený beze změny (rozhodl uživatel).
5. Klipy se jen počítají do výpisu, kreslí se až v podrobné kresbě.
6. Zalomení soklu a ostrůvek až s řadami sestavy do L (etapa 2).

Při stavbě etapy 1 (2026-12-22):

7. Osa přední nožky je **70 mm od líce korpusu** (88 mm od líce 18mm dvířek) – **schváleno uživatelem 2026-12-22**
   s náhledem místo původních 60. Lišta končí 50 + 16 = 66 mm za čely, líc nožky Ø 40 začíná 68 mm, nožka tedy
   do lišty nezasahuje. Bez naložených dvířek (a při větším zapuštění) se výchozí osa sama posune těsně za lištu
   (tloušťka lišty + poloměr nožky, bez dvířek 86 mm; oprava N1-2 z 2026-12-22).
8. Vysoká skříň = od výšky 1400 mm. Ruční počet je počet všech nožek; bez zadní řady zbude jen přední.
   Řada nožek se volí podle výšky, dokud ji uživatel nezadá.
9. Spotřebič bez soklu = skříňka se soklem 0, ve které je vestavný spotřebič; u něj lišta nemá vratku.
   Dosavadní vratka společného soklu na volném konci zůstala beze změny (zalomení je etapa 2).
10. Klipy společné lišty se jen počítají do výpisu; klipy vlastní lišty jsou i v podrobném řezu a ve 3D.
11. Zapuštění společného soklu se dál zadává od líce korpusu (32 = 50 za čely 18 mm); tah se přichytí k 50 za čely.
12. `assembly.setPlinthStyle` zruší ruční zapuštění a výšku společného soklu. Oprava „různé výšky soklu
    v řadě“ sjednotí na výšku prvního kusu.
13. Kóta rozsahu „90–120“ je jen u skříně, kterou rovina řezu řeže. Hrubý půdorys (Studie) kreslí lištu jako
    ostatní zakryté dílce.
14. Pokos v rohu dvou sestav (S7) platí pro všechny druhy soklu: kolmé linky téhož podlaží, jejichž konec je od
    rohu líců nejvýš 200 mm (přesah do 1000 mm se zkrátí). Ručně odsazený konec se do rohu netáhne. Délka
    dílce je na dlouhé straně pokosu, výpis má poznámku „pokos 45°“.
    Vratky společného soklu se počítají do běžných metrů i klipů (jsou to také lišty). Zamčený (ručně upravený)
    sokl se u myčky ani v rohu nepřepočítá.
15. Editor: tah nožky v čele mění odsazení od boku, v řezu od čela / zad, v půdorysu obojí; krok 5 mm,
    přichycení k výchozí hodnotě. Delete nožku nesmaže (dává ji pravidlo).

Při sloučení s označením po druzích a knihovnou (2026-12-22, SCHEMA_VERSION 142):

16. Stejné označení mají skříně se stejnými nožkami, řadou, klipy a lištou; zapsaná výchozí hodnota ani společná
    lišta je nerozliší. Jiný druh soklu = jiná skříň; u skříňky bez soklu (závěsná) druh soklu nerozhoduje.
17. Kopie z knihovny se změnou nožek nebo lišty stane upravenou. Pokos společné lišty v rohu s jinou linkou a
    vratka u zdi vznikají z okolí, sestavu z knihovny jako upravenou neoznačí.

Při stavbě etapy 2 (schváleno 2026-12-22):

18. Řada = kusy se stejným natočením (po 90° proti prvnímu kusu) a líci do 300 mm od sebe; roh = konec řady do
    200 mm od líce kolmé řady. Řady se nikam neukládají, vždy se spočítají. Kus natočený jinak než po 90° do
    společného dílu nepatří a nechá si vlastní sokl.
19. Pořadí řad jde zleva doprava přes rohy. Odsazení začátku platí na první řadě, odsazení konce na poslední.
    Má-li sestava dvě nespojené skupiny řad (linky proti sobě), platí obojí na první skupině.
20. Volný konec = do 30 mm za bokem není stěna ani jiná skříň. **Zapuštěný společný sokl tím ztratil dosavadní
    samočinnou vratku** (S8: končí v líci boku); ručně ji vrátí pole *Vratky*. U vestavného spotřebiče na konci
    řady se nezalamuje.
21. Samostatný ostrůvek = řada, která má kolem sebe stěny (stojí v místnosti) a za zády průchod přes 300 mm.
    Bez stěn se to poznat nedá, proto volba *Dokola* (`returns: 'around'`). Ostrůvek má sokl ze čtyř stran
    i u zapuštěného soklu.
22. Nožky u strany, kolem které jde lišta, uhnou samy (kraj 20 mm za lícem lišty, u Ø 40 a lišty 16 osa 90 mm).
    Přední odsazení zůstalo podle etapy 1 (bod 7).
23. Délka dílce je delší strana pokosu; poznámka říká stranu při pohledu na líc a druh rohu (vnitřní / vnější).
24. Krycí deska: roh patří dřívější řadě, druhá se přiloží. Ostrůvek ze dvou stejných řad má jednu desku.
25. Úchop konce leží na hraně řady, i když je lišta o odsazení kratší. Zapuštění se táhne na první řadě a platí
    pro všechny.
26. Zamčená lišta zůstává, nové lišty se přes ni nekladou. Hlásí se, jen když ji měl přerušit spotřebič nebo má
    mít jiný pokos; jiná délka je vůle uživatele. Po přidání řady zůstanou id a úpravy dílci na stejném místě.
27. Nožky, které u volného konce samy uhnou liště, skříň neodliší: stejné skříně v řadě, na konci, v rameni i
    v ostrůvku mají stejné označení. Ruční odsazení nožek ji odliší. Změna okolí (stěna u konce) neoznačí sestavu
    z knihovny jako upravenou.

Boky na podlaze a společný sokl (připomínka k náhledu, schváleno 2026-12-22):

28. Volba se jmenuje **Přes celou délku / Mezi krajní boky** (`ends: full | between`) a ukáže se, jen když některý
    krajní bok jde k podlaze. Je i v info boxu společného soklu.
29. Výřez se počítá ze skutečných dílců soklu (i zamčených) po každém příkazu. Je to výřez dílce jako každý jiný, jen
    ho nejde ručně změnit; ruční výřezy zůstávají. U soklu zapuštěného za líc korpusu sahá od předního okraje boku až
    za lištu, před ní nezbude patka.
30. Bok, podél kterého jde vratka po celé hloubce, se zkrátí a stojí nad soklem (N2-1). Zkrácená vratka (*Hloubka
    vratek*) udělá jen výřez. Ruční výřezy a zásuvky na boku zůstanou na místě. Když zkrácený bok ručně posuneš na
    výšku nebo mu dáš vlastní obrys, platí tvoje úprava; pod horní hranu soklu se zkrátí znovu.
31. Bok zakrytý v koutě linky má výřez stejný jako ostatní, i když k němu lišta nedojde – stejné skříňky se vyrobí
    stejně.
32. Ve variantě *Mezi krajní boky* platí krajní bok i u myčky, kde se sokl přerušuje. Vratku tam nahradí bok.
33. **Označení:** ve variantě přes celou délku jsou stejné skříňky stejné. Skříňka, jejíž bok sokl obchází (konec
    předsazeného soklu, ostrůvek), má bok zkrácený, vyrobí se jinak a má jiné označení – mění bod 27 pro zapuštěný a
    předsazený sokl, na nožkách platí dál. Otisk knihovny výřezy ani zkrácení nepočítá.
34. Lišta delší než deska se nedělí, jen se hlásí nutný spoj – jako dosud.

Při sloučení s čísly nábytku za sebou (2026-12-22, SCHEMA_VERSION 144):

35. Podřízená čísla (A05.1, A05.2…) jdou po stejné cestě jako sokl (body 18 a 19): spodní skříňky řadu za řadou
    přes rohy, ostrůvek řadu po řadě, pak stejně horní. Na pořadí vložení kusů nezáleží; výpis i dotaz mají stejné
    pořadí. Dřív šlo číslování podle osy prvního kusu a v rameni a ostrůvku přeskakovalo.
36. Místo sestavy v číslování projektu určují její kusy, ne společný sokl nebo krycí deska.

## Odpověď uživatele (2026-12-21)

U kuchyňské linky je sokl zapuštěný 50 mm (kuchyňský), u atypických skříní je buď v líci korpusu
(zapuštěný), nebo v líci dvířek (předsazený). Zapracováno do S2, S6 a bodu 8.
Nožky u kuchyňské linky jsou kulaté (válec Ø 40, nastavitelné) – ve 3D válec, v půdorysu a podhledu kruh,
v řezu obdélník; hranaté kování `foot` 40 × 40 se pro sokl na nožkách nepoužije.

## Zdroje

[ikea]: https://www.ikea.com/cz/en/p/metod-leg-for-cabinet-70556067/
[ikea-kb]: https://www.ikea.com/nl/en/customer-service/knowledge/articles/f5b1e698-1b8b-403c-gf9e-2294cf419252.html
[axilo]: https://hafele.co.uk/en/product/foot-and-shaft-section-for-haefele-axilo-78-plinth-system/P-00870010
[korrekt]: https://shop.hettich.com/gb_EN/Further-products/Plinth-adjustment-fittings/Korrekt-height-adjustable-leg%2C-450-kg-each/Korrekt-levelling-foot%2C-Plinth-height-70/p/9306015
[sfx]: https://www.screwfix.com/p/hafele-kitchen-plinth-feet-black-150mm-30-pack/36145
[woodweb]: https://woodweb.com/knowledge_base/Working_With_Leg_Levelers.html
[cv-axilo]: https://cabinetvision.screenstepslive.com/s/cvappstore/m/84776/l/1022470-hafele-axilo-plinth-system-user-guide
[ws]: https://cdn.shopify.com/s/files/1/0763/2702/6972/files/WS_Adjustable_Legs.pdf
[howdens]: https://www.howdens.com/-/media/howdens/assets/clh_asset_products/clh_asset_levela_108973/clh_asset_levelb_110531/clh_asset_levelc_25474853/ass_25476503.pdf
[kick]: https://en.wikipedia.org/wiki/Kick_space
[noble]: https://www.nobledesktop.com/learn/revit/creating-a-toe-kick-void-in-revit-adding-dimensions-and-parameters
[diyk]: https://advice.diy-kitchens.com/?p=2468
[bq]: https://www.diy.com/ideas-advice/how-to-fit-a-plinth-cornice-and-pelmet/PROD_npcart_100915.art
[miele]: https://www.manualslib.com/manual/528192/Miele-G-673.html?page=76

- IKEA METOD noha 8 cm – [ikea]; IKEA počet nožek – [ikea-kb]; Häfele AXILO 78 – [axilo]; Hettich Korrekt –
  [korrekt]; Häfele nožky 150 – [sfx]; WOODWEB – [woodweb]; Cabinet Vision AXILO – [cv-axilo];
  Weatherstrong – [ws]; Howdens – [howdens]; Kick space – [kick]; Revit toe kick – [noble];
  DIY Kitchens – [diyk]; B&Q sokl – [bq]; Miele myčka – [miele]. Archicad: vlákno Graphisoft Community
  „Ci cabinet tool“ (https://community.graphisoft.com/t5/Libraries-objects/Ci-cabinet-tool/m-p/644841).
