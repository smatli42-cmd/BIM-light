# Návrh: atyp nábytku 2 – volná editace dílců, profily, stoly, sestavy (schváleno 2026-12-15)

Stupeň **Velká věc – návrh** (2026-12-15), **schválen uživatelem 2026-12-15** (kap. 8, 9). Navazuje na
`navrh-nabytek-na-miru.md`, `navrh-editor-skrine.md`, `STAV-nabytek*.md`, `standard-rucni-kresleni.md`.
Série funkcí A1–A6 (kap. 5); stav etap v `STAV-nabytek-atyp.md`.

## 0. Zadání – připomínky uživatele po konzultaci s výrobcem (2026-12-15)

| # | Připomínka (zkráceně) | Kde v návrhu |
|---|---|---|
| P1 | Plně funkční kóty: klik na dílec, změna čísla navázané kóty ho posune; kóta se drží posunuté police | 3.4, A1 |
| P2 | Kreslení profilů (extruze profilu desky, rámová dvířka, šatní tyče, nohy stolu) v plném 2D standardu | 3.2, 3.9, A3 |
| P3 | Šatní tyče: víc v jedné skříni, nastavitelná výška, výsuvné kolmo k čelu | 3.7, A2 |
| P4 | Klik na libovolnou plochu dílce: rozdělit, otvor, přidat desku | 3.6, A1 |
| P5 | Sestavy skříní: vlastní název, podřízené názvy skříní, společné díly (horní krycí deska) | 3.11, A5 |
| P6 | Nesymetrická dvířka – dělení čel nezávislé na vnitřním dělení korpusu | 3.8, A2 |
| P7 | Stoly: deska, materiály, nohy a kovové rámy z editovatelných profilů | 3.10, A4 |
| P8 | Doplňky stolů: průchodky, „zásuvky“ – navrhnout elektro blok i šuplík | 3.10, A4 |
| P9 | Piktogramy recyklace, logo firmy – „Grafika na dílci“ | 3.12, A6 |
| P10 | Ukládání jen „Uložit atyp“ (skříně, stoly) a „Uložit sestavu“; spotřebiče nejsou zvlášť | 3.13, kap. 6 |
| P11 | Editace dílců myší: tah jednotlivých hran s automatickým přichycením | 3.5, A1 |

## 1. Průzkum praxe – jak to dělají výrobní programy

Zdroje: nápověda a fóra výrobců (odkazy na konci), jinak obecná znalost programů – ta je u každého řádku
v závorce „(neověřeno zdrojem)“. Zaměřeno na šest otázek ze zadání.

| Program | Jak to dělá | Co převezmeme |
|---|---|---|
| **imos iX** (Německo, výrobní CAD/CAM) | Skříň je parametrický „článek“ z pravidel a vztahů; dílce se počítají z prostoru (dělení prostoru klikem do zóny, vložení police / příčky do prostoru). Konstrukční princip určuje spoje (kdo koho přesahuje). Profilové hrany a tvarové dílce z obrysu. Výstup rovnou výpis, CNC, výkres. | Generátor z přihrádek zůstává jako pravidla; vložení dílce **do prostoru klikem**; dílec z obrysu + profil hrany; výpis dílců jako výstup. |
| **Cabinet Vision** (USA) | Skříň s „otvory“ (openings) a čely na otvorech; dvířka z knihovny stylů – rámová (5 dílů: vlysy, výplň) s profily vlysů. Úpravy dílce v editoru dílce (neověřeno zdrojem). | **Styl čela** jako položka knihovny (plné / rámové s profilem vlysu / sklo). |
| **TopSolid Wood** (Francie) | Plné parametrické CAD: dílec = náčrt obrysu + tloušťka, rámová konstrukce = profil tažený po náčrtu, řídicí kóty a vazby v náčrtu, sestavy s podsestavami (neověřeno zdrojem). | **Dílec z obrysu**, **profil po dráze**, sestava se jménem a podřízenými jmény. |
| **Polyboard** (Wood Designer) | Korpus z „metod“ (konstrukční pravidla), čela jsou **samostatná vrstva** nad korpusem; vyrovnání dvířek přesune příčky. Ruční úprava dílce se do metody neuloží. | Čela jako **samostatná mřížka** nad korpusem (P6); ruční úprava = zámek (základ 16) – u nás se na rozdíl od Polyboardu **zachová** i po přestavbě. |
| **SketchUp + OpenCutList** | Každý dílec komponenta; profil tažením (Follow Me); OpenCutList z modelu dělá výpis dílců, olepení hran, nářezový plán. Bez parametrů. | Výpis s **hranou a olepením** po dílcích; profil tažený po dráze. Čemu se vyhnout: geometrie bez parametrů nejde přestavět. |
| **Revit** (rodina nábytku) | Referenční roviny + kóty s parametrem řídí geometrii; **dočasná kóta** u vybraného prvku – přepsání čísla posune vybraný prvek; zámek kóty drží vazbu. Extruze, tažení profilu (Sweep), profil = rodina profilu. Sestavy (Assembly) se jménem. | **Řídicí kóta podle Revitu**: číslo jde přepsat u vybraného dílce a posune ho; **zámek kóty**; profil jako samostatná položka knihovny. |
| **Archicad** | Správce profilů (Profile Manager) – jeden editor profilu pro stěny, trámy, sloupy; objekty GDL; nábytek jako objekt. | **Jeden editor profilu pro celý program** (trámy, nábytek, lišty). |
| **CorpusCAD** | Nepodařilo se ověřit (bez veřejné dokumentace). | – |

Kování (Hettich, Blum, Häfele – katalogy): **výsuvná šatní tyč** se montuje pod strop nebo polici kolmo
k čelu, délky 250–550 mm podle hloubky; pevná oválná tyč 30 × 15 mm s koncovými držáky do boků. Výška tyče
v šatně: dlouhé šaty osa ~1 700 mm, dvě tyče nad sebou ~1 000 a ~2 000 mm. **Kabelová průchodka** ø 60 / 80 mm,
**elektro zásuvkový blok** výklopný do desky nebo pod deskou; **šuplík pod deskou stolu** na kolejnicích pod
deskou (výška ~80–100 mm).

**Shrnutí praxe:** výrobní programy staví na **dílci z obrysu + profil**, **čelech oddělených od korpusu**
a **řídicích kótách u vybraného dílce**. Všechny drží parametrický generátor, ale dovolí ruční změnu.
BIM-light už má generátor s přihrádkami a zámky – chybí obecný tvar dílce, profil a vazba kót.

## 2. Co je dnes v kódu (ověřeno čtením `main` 89182d4a, SCHEMA 108)

- **Dílec** (`cabinet/types.ts › Board`): obdélníková deska – `orientation` (front / side / flat), roh x, y, z,
  `length × width × thickness`, `cutouts` (výřezy, `cutout/`), `gen` (klíč generátoru), `locked` / `hold`
  (zámek, základ 16). Tělesa: kvádr → konvexní kusy (`cabinet/solids.ts`); deska s výřezem se rozkládá na
  konvexní kusy v `cutout/plate.ts` – **tentýž rozklad unese i dílec z obrysu**.
- **Přihrádky** (`spaces`, mřížka polí, základ 18) generují příčky, pevné police, nastavitelné police
  a **čela** (`fronts.ts`) – čelo je vázané na přihrádku, nezávislé dělení dvířek nejde.
- **Vlastní kóty editoru** (`CabinetDim.points`, `cabinet/user-dims.ts`): body v pohledu **bez vazby na dílec**,
  číslo nejde přepsat → P1. Automatické kóty (`editor-auto-dims.ts`) mění jen celkový rozměr korpusu.
  Kóty v půdorysu a řezu už odkaz na dílec mají (`dim-edges.ts`, `board-refs.ts`) – vzor pro editor.
- **Šatní tyč** (`cabinet/rails.ts`): `CabinetSpace.rail: boolean` – jedna pevná tyč 60 mm pod horní deskou.
- **Rámová dvířka** existují jen jako prosklená (`glazing.ts`, vlysy obdélníkové, sklo v drážce).
- **Kování** (`fittings.ts`): konzole, trny, háčky, věšáková lišta – na hostitelském dílci.
- **Tah v editoru** jde přes společnou službu (`interaction/plane-drag.ts`, RK2 hotovo): příčka, police,
  úchytka, výřez, kóta. Tah **hran** dílce v editoru chybí (v půdorysu je, `board-edit.ts`).
- **Profily** jen u trámů (`beam/profile.ts`): parametrické tvary (obdélník, jekl, I, U, L) složené
  z konvexních obdélníků. Vlastní kreslený profil nikde.
- **Kreslení 2D**: `DraftEngine` + `interaction` (půdorys, výkres); editor značky předmětu
  (`ui/item/SymbolCanvas.tsx`, `item/symbol-edit.ts`) je ještě výjimka RK5 – vlastní mřížka 10 mm.
- **Pracovní deska** (`worktop/`) je samostatný prvek přes víc skříněk, obrys počítaný ze skříněk – vzor
  pro **společné díly sestavy**.
- **Knihovna skříní SK** (`nahledy/knihovna-skrini`, SCHEMA 109, neschválená) – kap. 6.

## 3. Pojetí: atyp z dílců

Skříň, stůl i sestava jsou **skladby dílců**. Dílec je deska z obrysu nebo profil tažený po dráze.
Generátory (korpus + přihrádky, stůl, sestava) dílce **navrhnou**, uživatel je volně upraví a upravený dílec
se zamkne (základ 16) – přestavba ho nepřepíše. Jeden editor (dnešní editor skříně, dál „editor atypu“).

### 3.1 Dílec

Dva druhy dílce, oba v lokální soustavě atypu (dnešní soustava skříně):

1. **Deska** (dnešní `Board`): rovina dané orientace, **obrys** v rovině desky (2D mnohoúhelník s oblouky;
   chybí = obdélník `length × width` jako dnes), tloušťka, výřezy, **profil hran** (po hranách obrysu).
   Deska ve tvaru L, s oblým rohem, šikmá bočnice = obrys. Řez, pohled a 3D přes rozklad na konvexní kusy
   (`cutout/plate.ts`).
2. **Profilový dílec** (nový): **profil** (průřez) tažený po **dráze** – úsečky, lomená čára, oblouk;
   spoje na lomu pokosem. Noha stolu, rám podnože, šatní tyč, lišta, vlys rámových dvířek, tvarovaný sokl,
   „extruze profilu desky“ (deska s tvarovaným nosem jako průřez po délce). Tělesa: konvexní části profilu ×
   úsek dráhy, konce seříznuté rovinou (stejně jako zábradlí, `railing/solids.ts`).

Dílec dál nese roli (materiál, dekor, hrana z role), vlastní materiál, název, označení ve výpisu.

### 3.2 Profil – jeden pro celý program

- **Profil = položka knihovny projektu** (`model.profiles`), jako šrafa (základ 34) a typ (základ 21: kopie
  s odkazem na knihovnu). Druhy: **parametrický** (obdélník, kruh, trubka, jekl, ovál, L, U, I – převzato
  z `beam/profile.ts`, rozměry jsou parametry) a **kreslený** (uzavřený obrys z úseček a oblouků + otvory).
- **Editor profilu** = okno s kreslicí plochou podle `standard-rucni-kresleni.md` přes `interaction`
  (DraftEngine s hostitelem v soustavě profilu, mm): ortho, polární úhly, body přichycení, tracker délka /
  úhel, vodítka, dočasné kóty, posun číslem, rastr 1 mm, Backspace / Esc / Enter. Kóty v profilu jsou
  **řídicí** stejně jako v editoru atypu (3.4). Počátek (bod vložení) a osa tažení se v profilu označí.
- Tentýž hostitel kreslení nahradí editor značky předmětu (RK5) a poslouží grafice na dílci (3.12) –
  **jedna kreslicí plocha pro malé 2D tvary**, ne tři.
- Trámy dostanou kreslený profil později (samostatná funkce, mimo tuto sérii) – datový model to unese.
- Šablony profilů: ovál 30 × 15 (šatní tyč), kruh ø 25, jekl 40 × 40 × 2, 60 × 30 × 2, plochá ocel
  40 × 8, profil hrany R3, R10, fazeta 45°, „nos“ pracovní desky, vlys rámových dvířek 70 × 20 s drážkou.

### 3.3 Generátory a ruční dílce

- **Korpus + přihrádky** zůstávají (rychlý začátek, kuchyně a šatny). **Stůl** a **sestava** mají vlastní
  generátor (3.10, 3.11). Generovaný dílec má `gen`; ruční změna (tah, kóta, obrys, profil hrany) ho zamkne
  a přestavba ho nechá – jako dnes. Odemknutí = „Vrátit podle generátoru“.
- Dílec bez generátoru (přidaný klikem na plochu, nakreslený) je ruční; generátor na něj nesahá.

### 3.4 Řídicí kóty (P1) – podle Revitu

- Vlastní kóta editoru se při kreslení **přichytí k hraně nebo ploše dílce** a uloží **odkaz** (dílec + hrana:
  levá / pravá / horní / spodní / přední / zadní plocha, osa) místo souřadnice. Bod bez dílce (volný bod) se
  uloží jako dnes. Kóta se tak **drží posunuté police** a po smazání dílce zmizí (jako v půdorysu,
  `follow-annotations.ts`).
- **Klik na dílec** → kóty, které na něj odkazují, mají **číslo k přepsání** (modře, jako dočasné kóty
  v půdorysu). Přepsání čísla **posune vybraný dílec**; druhý konec kóty stojí (základ 25). U řetězové kóty
  se mění jen úsek, jehož konec patří vybranému dílci.
- Bez výběru je číslo jen ke čtení; klik na číslo nabídne „Vyberte dílec, který se má posunout“ s volbou
  dílců obou konců (nabídka na levý klik).
- **Vygenerovaný dílec** jde přes generátor, kde to jde: příčka → šířka přihrádky (`cabinet.setSpaceSize`),
  pevná police → výška přihrádky, nastavitelná police → poloha po 32 mm + zámek. Jinak se dílec zamkne a posune.
- **Zámek kóty** (ikona zámku u čísla, Revit): zamčená kóta drží rozměr – posun jednoho dílce posune
  i druhý (řetěz vazeb; cyklus = hláška a nic se nezmění).
- **Dočasné kóty** vybraného dílce k nejbližším sousedům (odstup od boku, od dna) – přepis čísla dílec posune;
  „Zachovat kótu“ z dočasné udělá trvalou (Revit).

### 3.5 Tah hran a přichycení (P11)

- Vybraný dílec má **úchopy na hranách** (střed hrany) a **na rozích** v každém pohledu editoru (čelo, řez,
  půdorys) i ve 3D náhledu editoru (úchop po jedné ose). Tah hrany mění jen tu hranu (základ 25).
- Přichycení přes společnou službu: k hranám a plochám ostatních dílců (líc na líc, do roviny), k ose
  přihrádky, ke světlosti, k rastru 1 mm; značka a popis přichycení, tracker s délkou a číslem, Alt = bez
  přichycení, Shift = zámek směru (standard 2.12). Tah celého dílce stejně.
- Dílec z obrysu má navíc úchopy **vrcholů obrysu**; profilový dílec úchopy **bodů dráhy**.

### 3.6 Klik na plochu (P4) – nástroj „Na plochu“

Nástroj v liště editoru se třemi volbami (nabídka na levý klik). Kurzor nad dílcem zvýrazní **plochu**
(líc, rub, čelo hrany), náhled ukáže výsledek, klik ho provede:

1. **Rozdělit** – dílec se rozdělí čárou v místě kurzoru (svisle / vodorovně podle ortho, nebo kreslenou
   čárou); vzniknou dva dílce se stejnou rolí a materiálem, výřezy se rozdělí. Spára 0 / zadaná.
2. **Otvor** – výřez v ploše (obdélník, kruh, tvar z editoru profilu) – stávající mechanismus výřezů
   (základ 19), nově klikem kamkoli, ne jen z info boxu.
3. **Přidat desku** – kolmo k ploše v místě kliku nová deska **až k nejbližšímu protějšímu dílci**
   (imos „vložit do prostoru“): klik na bočnici → police mezi bočnicí a příčkou; klik na dno → příčka;
   klik na záda → podélná deska. Tloušťka a role podle role (police / příčka), rozměr podle světlosti.
   Deska ve volném prostoru (není protějšek) dostane výchozí délku 400 mm.

Funguje v pohledech editoru i ve 3D náhledu (výběr plochy paprskem, `editor-board-plane.ts`).

### 3.7 Šatní tyče (P3)

- Přihrádka nese **seznam tyčí** místo jedné: druh **pevná** (podél čela, mezi boky přihrádky) nebo
  **výsuvná** (kolmo k čelu pod horní deskou, délka podle hloubky po 50 mm: 250–550), **výška osy** od
  spodku skříně (zobrazí se i nad podlahou), **profil** (výchozí ovál 30 × 15, výsuvná kování podle typu).
- Přidání: info box přihrádky „+ Tyč“, nebo klik nástrojem „Na plochu“ na bok přihrádky s volbou „Tyč“.
  Tah tyče v pohledu mění výšku (přichycení po 10 mm, k typickým výškám 1 000 / 1 700 / 2 000 nad podlahou).
- Kóta se k tyči přichytí (osa, spodek) a je řídicí. Výpis: pevná tyč = délka + 2 držáky; výsuvná = kus kování.

### 3.8 Nezávislá čela (P6) – nesymetrická dvířka

- Skříň má přepínač **„Čela nezávisle na přihrádkách“**. Zapnutí zkopíruje dnešní čela do **samostatné mřížky
  čel** přes celé čelo skříně (mřížka polí, základ 18 – stejný mechanismus jako přihrádky): dělení čel,
  dvířka / pár / zásuvky / výplň / otevřené, pant, úchytka, druh pantu, styl čela. Dál se mění zvlášť.
- Rozdělit čelo, posunout dělicí spáru tahem nebo kótou – vnitřní dělení korpusu se nehne (a naopak).
- **Kontroly s hláškou, bez zákazu** (jako nika spotřebiče): dvířka přes příčku bez kování na ni, pant
  na místě bez boku nebo příčky, zásuvka bez přihrádky za čelem (výsuv zásuvky se vezme z přihrádky,
  kterou čelo nejvíc překrývá).
- Vypnutí přepínače vrátí čela podle přihrádek (se zeptáním – ruční čela se ztratí).

### 3.9 Styly čel – rámová a profilovaná dvířka (P2)

**Styl čela** = položka knihovny projektu: **plné** (dnes), **rámové** (vlysy z profilu – svislé a vodorovné,
spoj pokosem nebo na tupo, šířka vlysů; výplň: deska, zapuštěná deska, sklo, žaluzie), **profilované plné**
(profil hrany po obvodu, frézovaná drážka / rámeček v ploše). Dnešní prosklená rámová dvířka (`glazing.ts`)
se stanou rámovým stylem s výplní sklo. Styl se přiřadí čelu (přihrádky nebo nezávislé mřížky). Výpis
rozepíše vlysy a výplň jako dílce s rozměry.

### 3.10 Stoly a doplňky (P7, P8)

- **Stůl = atyp druhu „stůl“** ve stejném editoru. Generátor stolu: deska (obdélník, ovál, kruh, obrys),
  výška (750), **podnož**: 4 nohy, rám z jeklu (O, U, A podnož), centrální noha, nohy + lub (spojovací
  rám pod deskou), nebo bez podnože (deska na stěnu). Nohy a rámy = profilové dílce z knihovny profilů –
  změna profilu se projeví hned; tah hran / kóty jako u skříně.
- Materiály: deska, nohy, rám mají role (deska stolu, kovová podnož, dřevěná noha) s materiálem a dekorem.
- **Doplňky** (vyber z nabídky, klik na desku):
  - **Kabelová průchodka** – kruh ø 60 / 80 s víčkem (výřez + kus kování), nebo obdélníková lišta.
  - **Elektro zásuvkový blok** – výklopný do desky (výřez + těleso pod deskou, počet zásuvek 230 V, USB),
    nebo blok pod deskou. Ve výpisu jako kování; v elektru (`electro/`) zatím jen poznámka, napojení později.
  - **Šuplík pod deskou** – zásuvka s čelem a korpusem na kolejnicích pod deskou (výška 80–120, hloubka podle
    stolu); stejné zásuvky jako ve skříni (`drawers.ts`).
  - **Kabelový žlab / kanál** pod deskou – profilový dílec (plech U).

### 3.11 Sestavy (P5)

- **Sestava** = nový prvek: název („Kuchyňská linka“), označení (A10), členové – atypy (skříně, stoly),
  pracovní desky, spotřebiče jdou se skříní. Členové mají **podřízené označení** A10.1, A10.2 a vlastní
  název („Skříňka pod dřez“).
- **Společné díly sestavy** – dílce v soustavě sestavy, které běží přes víc členů: **horní krycí deska**,
  sokl přes celou sestavu, krycí bok, krycí záda, lišta. Obrys se počítá z členů (základ 4: geometrie k hostiteli,
  jako pracovní deska); ruční úprava = zámek. Přidání: vyber sestavu › „+ Společný díl“ nebo „Na plochu“
  přes víc skříní.
- Editor sestavy = editor atypu s celou sestavou (pohled na čelo, řez vybraným členem, půdorys, 3D);
  dvojklik na člena otevře člena. Sestava se posouvá a otáčí jako celek, člen jde vyjmout.
- Výpis: sestava jako nadpis, pod ní členové a společné díly. Výkres atypu sestavy = celé čelo + řezy členů.
- Sestava **není skupina** (`group/` nemá společné díly ani výpis); sestavu lze dát do skupiny.

### 3.12 Grafika na dílci (P9)

- Položka **Grafika** na ploše dílce (nástroj „Na plochu“ › Grafika, nebo info box dílce): zdroj **2D kresba**
  (editor jako profil a značka, 3.2), **text** (písmo, výška), nebo **nahraný soubor SVG / PNG** (logo firmy).
- Umístění: plocha (líc / rub / hrana), poloha, rozměr, natočení, zarovnání; tah a řídicí kóty jako u dílce.
- **Provedení**: potisk (UV tisk), gravura (hloubka), frézování (hloubka, průměr frézy), nálepka (fólie),
  písmo (frézovaný / nalepený text). Barva u potisku a nálepky.
- **Knihovna piktogramů**: tříděný odpad (plast, papír, sklo, bio, kovy, směs, nápojový karton) – vlastní
  jednoduché kresby (nekopírujeme cizí značky; obecná značka recyklace je volné dílo).
- Kresba: pohled a výkres ukážou obrys grafiky (čára / výplň přes funkci grafiky, základ 11); 3D: potisk
  a nálepka jako obrázek na ploše, gravura a frézování jako tmavší čára / mělká drážka. Výpis pro výrobce:
  dílec, provedení, rozměr, poloha, soubor (název), barva.
- Nahrané soubory se ukládají do projektu (`model.assets`, limit 1 MB / soubor, základ 35 – poškozený obrázek
  se ukáže jako rámeček s křížkem, projekt se otevře). SVG se převede na tvary 2D kresby ve webu (jádro bez DOM);
  PNG zůstane obrázkem.

### 3.13 Ukládání (P10)

- Jen dvě akce: **„Uložit atyp…“** (skříň nebo stůl, se spotřebiči v přihrádkách a grafikou) a
  **„Uložit sestavu…“** (sestava se členy, společnými díly, pracovní deskou a spotřebiči).
- Knihovna je jedna („Moje atypy“), položky druhu atyp / sestava, sady jako dnes. Vložení: nástroj Nábytek ›
  Moje atypy (sestava se vloží jako celek). Profily, styly čel a grafika jdou s položkou (balíček kopie mezi
  projekty, „Název (2)“ při shodě jména). Podrobně kap. 6.

### 3.14 IFC

| BIM-light | IFC |
|---|---|
| Atyp (skříň, stůl) | `IfcFurniture` (PredefinedType `SHELF` / `TABLE` / `USERDEFINED`) + `IfcRelAggregates` na dílce `IfcSystemFurnitureElement` (jak plánovala N4) |
| Sestava | `IfcElementAssembly` (`USERDEFINED`, ObjectType „Sestava nábytku“) + `IfcRelAggregates` na atypy a společné díly |
| Deska z obrysu | `IfcExtrudedAreaSolid` s `IfcArbitraryClosedProfileDef` (otvory `IfcArbitraryProfileDefWithVoids`), výřezy `IfcBooleanResult` |
| Profilový dílec | `IfcExtrudedAreaSolid` (přímý úsek) / `IfcFixedReferenceSweptAreaSolid` (po dráze), profil `IfcArbitraryClosedProfileDef` nebo parametrický `IfcRectangleHollowProfileDef`, `IfcCircleProfileDef`… |
| Profil v knihovně | `IfcProfileDef` sdílený odkazem (jako u trámů) |
| Grafika na dílci | `IfcSurfaceStyleWithTextures` (potisk) / `IfcAnnotation` + vlastnosti `Pset_` provedení (výpis) |
| Tyč, průchodka, elektro blok | `IfcSystemFurnitureElement` / `IfcDiscreteAccessory` (kování) |

## 4. Datový model (návrh; změny bez migrací, SCHEMA +1 v každé etapě s formátem)

```ts
// Dílec atypu (Cabinet.boards) – deska nebo profilový dílec.
type Part = Board | ProfilePart;
interface Board {                       // dnešní pole zůstávají
  /** Obrys v rovině desky (u po délce, v po šířce od rohu); chybí = obdélník length × width. */
  outline?: Contour;                    // A3
  /** Profil hrany po hranách obrysu (index hrany → profil); chybí = rovná hrana s olepením role. */
  edgeProfiles?: Readonly<Record<number, Id>>;   // A3
  graphics?: readonly PartGraphic[];    // A6
}
interface ProfilePart {                 // A3
  kind: 'profile'; id; role; name; gen?; locked?; materialId?;
  profileId: Id;                        // model.profiles
  path: readonly Vec3[];                // dráha v lokální soustavě (lomená čára)
  arcs?: readonly (number | null)[];    // vyboulení úseku (oblouk), chybí = úsečky
  roll: number;                         // natočení profilu kolem dráhy (°)
  joint?: 'miter' | 'butt';
}
interface Contour { points: Vec2[]; bulges?: (number|null)[]; holes?: Contour[] }

// Profil – knihovna projektu (A3), sdílí i trámy později.
interface Profile { id; name; source?: LibraryRef;
  shape: { kind: 'param'; form: 'rect'|'round'|'tube'|'rhs'|'oval'|'l'|'u'|'i'; dims: Record<string, number> }
       | { kind: 'drawn'; contour: Contour; origin: Vec2 } }

// Řídicí kóta editoru (A1): bod = odkaz na dílec, nebo volný bod.
interface CabinetDim { id; view; offset; points: DimAnchor[]; locked?: boolean[] /* po úsecích */ }
type DimAnchor = { kind: 'free'; p: Vec2 }
  | { kind: 'part'; partId: string; edge: 'x0'|'x1'|'y0'|'y1'|'z0'|'z1'|'axis'|'vertex'; index?: number };

// Šatní tyče (A2): CabinetSpace.rail → rails.
interface SpaceRail { id; kind: 'fixed' | 'pullout'; z: number; profileId?: Id; length?: number }

// Nezávislá čela (A2): chybí = čela z přihrádek jako dnes.
Cabinet.fronts?: GridNode<FrontCell>;   // FrontCell = front, hinge, overlay, drawers, handle, styleId
// Styl čela (A3): model.frontStyles: Record<Id, FrontStyle> – solid | frame{profileId, rail, stile, joint, infill} | profiled

// Stůl (A4): Cabinet.kind?: 'cabinet' | 'table'; Cabinet.table?: TableParams; doplňky jako kování.
// Sestava (A5): model.furnitureAssemblies: Record<Id, FurnitureAssembly>
interface FurnitureAssembly { id; ifcClass: 'IfcElementAssembly'; storeyId; status; variant; mark; name;
  memberIds: Id[]; parts: Part[];  /* společné díly v soustavě sestavy */ sharedGen?: SharedPartSpec[];
  position: Vec2; angle: number; elevation: number; library?: LibraryRef }
// Grafika (A6)
interface PartGraphic { id; face: 'front'|'back'|'edge'; edge?: number; u; v; width; height; angle;
  source: { kind: 'drawing'; shapes: SymbolShape[] } | { kind: 'text'; text; font; } | { kind: 'image'; assetId: Id };
  technique: 'print'|'engrave'|'mill'|'sticker'|'lettering'; depth?: number; color?: string }
```

- V kódu zůstane `Cabinet` / `model.cabinets` (přejmenování = stovky souborů); v rozhraní „Atyp“. Kóta
  k dílci sestavy: `partId` = `<atypId>/<dílec>`.

## 5. Etapy

Každá etapa = **funkce** s vlastním přepínačem, ukázkovou scénou, nápovědou a krokem scénáře AI. Etapy se
změnou formátu jdou do náhledu `nahledy/<jméno>` (SCHEMA +1 jedním commitem). Pořadí od koordinátora,
upravené podle kódu: šatní tyče v A2 s pevnými profily (ovál, kruh), vlastní profil tyče až s A3.

| Etapa | Obsah | Přepínač / náhled | Odhad | SCHEMA |
|---|---|---|---|---|
| ~~A0~~ | Zrušeno uživatelem 2026-12-15 – ukládání převezme A5 (kap. 6) | – | – | – |
| **A1** | Řídicí kóty, tah hran, nástroj Na plochu | `atyp-a1` / `nahledy/atyp-a1` | 3 dny (A1a–c) | 109 |
| **A2** | Šatní tyče, nezávislá čela | `atyp-cela` / `nahledy/atyp-cela` | 2 dny | +1 |
| **A3** | Editor profilu, dílec z obrysu, profilový dílec, profil hran, styly čel | `atyp-profily` / `nahledy/atyp-profily` | 4 dny (A3a–c) | +1 |
| **A4** | Stoly a doplňky | `atyp-stoly` / `nahledy/atyp-stoly` | 2 dny | +1 |
| **A5** | Sestavy, Uložit sestavu | `atyp-sestavy` / `nahledy/atyp-sestavy` | 2–3 dny | +1 |
| **A6** | Grafika na dílci | `atyp-grafika` / `nahledy/atyp-grafika` | 2 dny | +1 |

**Stabilní verze pro skutečný projekt** (PDF výkresu atypu) po A1 + A2. Souběh: A1 a A2 sahají do stejné
složky `cabinet/` a editoru → po sobě. A6 může běžet souběžně s A4 / A5 až po A3 (sdílí editor 2D tvarů).

### A1 – řídicí kóty, tah hran, klik na plochu

**Schváleno uživatelem 2026-12-15** (po dvou kolech připomínek), přepínač `atyp-a1` zapnut natrvalo, náhled
smazán; průběh a Rozhodl Code 1–15 v `STAV-nabytek-atyp.md`.

**A1a Řídicí kóty.** Akceptační příklady:
1. Kóta od levého boku k levé hraně police (čelo). Posunu polici tahem o 100 mm → kóta ukazuje nové číslo
   a drží se police.
2. Vyberu polici, přepíšu číslo kóty 300 → 450: police se posune, bok stojí. Jeden krok Zpět.
3. Kóta mezi příčkou a bokem, vybraná příčka, nové číslo → změní se šířka přihrádky (příčka zůstane
   generovaná, bez zámku).
4. Zamknu kótu mezi dvěma policemi a posunu spodní → horní jde s ní.
5. Smažu polici → kóta k ní zmizí; kóta k volnému bodu zůstane.
6. AI: `cabinet.setDimValue { cabinetId, dimId, segment: 0, value: 450, move: "d7" }` = stejný výsledek.

**A1b Tah hran.** 7. Vybraná police, tah pravé hrany k příčce → přichytí se na líc příčky (značka „líc“),
tracker ukazuje délku, Tab + 600 = délka 600. 8. Alt = bez přichycení po 1 mm, Shift = zámek směru.
9. Tah hrany ve 3D náhledu editoru po ose = stejný výsledek jako v pohledu.

**A1c Na plochu.** 10. Klik „Rozdělit“ na bočnici ve výšce 1 200 → dva dílce 0–1 200 a 1 200–konec.
11. „Přidat desku“ klik na bočnici → police od bočnice k nejbližší příčce, tloušťka role police.
12. „Otvor“ klik na záda → obdélníkový výřez 100 × 60 na místě kliku, rozměr z info boxu.

Soubory: `cabinet/types.ts` (CabinetDim), `cabinet/user-dims.ts`, nové `cabinet/dim-anchors.ts`,
`cabinet/dim-drive.ts` (přepočet a vazby), `cabinet/board-edges.ts` (tah hran ve všech pohledech),
`cabinet/face-tool.ts` (rozdělit, přidat do prostoru), `commands/cabinet/dims.ts`, `commands/cabinet/boards.ts`,
web `ui/cabinet-editor/` (DimInput, user-dim-drag, editor-input, nový `face-tool.ts`), `interaction/plane-drag.ts`.
Příkazy AI: `cabinet.addDim` (body jako odkazy), `cabinet.setDimValue`, `cabinet.lockDim`,
`cabinet.setBoardEdge {boardId, edge, value}`, `cabinet.splitBoard {boardId, axis, at}`,
`cabinet.addBoardAt {boardId, face, point, role}`; dotaz `cabinet.dims` (kóty s hodnotou a odkazy).

### A2 – šatní tyče a nezávislá čela

**Schváleno uživatelem 2026-12-15** (připomínka: značka zásuvky v půdorysu – obdélník vysunutí a šipka),
přepínač `atyp-a2` zapnut natrvalo, náhled smazán; průběh a Rozhodl Code 1–9 v `STAV-nabytek-atyp.md`.

1. Přihrádka šatny 1 000 × 2 200: dvě pevné tyče s osou 1 000 a 2 000 nad podlahou; tah horní tyče → výška
   po 10 mm, kóta k ose tyče je řídicí.
2. Přihrádka hloubky 600: výsuvná tyč pod polici → délka 450 (podle hloubky), kreslí se kolmo k čelu.
3. Výpis kování: pevná tyč (délka, 2 držáky), výsuvná tyč (délka) – zvlášť řádky.
4. Skříň se dvěma přihrádkami 600 + 400, zapnu nezávislá čela, rozdělím čelo na 3 × 333 → příčka stojí,
   dvířka mají 333 (spáry 3 mm), u dvířek přes příčku hláška „pant na příčce chybí“.
5. Čelo se zásuvkami přes dvě přihrádky → hláška; výsuv zásuvky podle přihrádky s větším překryvem.
6. Vypnu nezávislá čela → dotaz, pak čela podle přihrádek.
7. AI: `cabinet.setRails`, `cabinet.setFrontsIndependent`, `cabinet.splitFront`, `cabinet.setFront`; dotaz
   `cabinet.fronts`.

Soubory: `cabinet/rails.ts` (seznam, výsuvné), `cabinet/types.ts`, `cabinet/fronts.ts` → nové
`cabinet/front-grid.ts` (mřížka čel, kontroly), `cabinet/drawers.ts`, `cabinet/handles.ts`, `glazing.ts`,
`commands/cabinet/spaces.ts`, nové `commands/cabinet/fronts.ts`, web `SpaceProps.tsx`, nový `FrontProps.tsx`.

### A3 – profily, dílce z obrysu, styly čel (A3a editor profilu, A3b dílce, A3c styly čel)

1. Editor profilu: nakreslím obrys vlysu 70 × 20 s drážkou 8 × 10 – ortho, přichycení, délka číslem, kóty
   řídicí (změna 70 → 60 tvar přepočítá). Uložím jako profil „Vlys 60“.
2. Bočnice: „Upravit obrys“ → seříznu horní roh obloukem R 200; řez, pohled, 3D i výpis (obalový rozměr +
   poznámka „tvar dle výkresu“) to ukazují.
3. Profil hrany R3 na přední hraně police → v řezu zaoblená hrana, ve výpisu u dílce „hrana: R3“.
4. Profilový dílec: lišta z profilu „sokl tvarovaný“ po dráze přes čelo a bok (roh pokosem).
5. Styl čela „Rámová – dub“ (vlys 60, pokos, výplň deska 6 mm) přiřadím dvířkům → výpis vlysy 2 × svislý,
   2 × vodorovný a výplň s rozměry; dnešní prosklená dvířka = rámový styl s výplní sklo (stejný výsledek).
6. Šatní tyč s vlastním profilem z editoru.
7. Editor značky předmětu používá stejnou kreslicí plochu (výjimka RK5 zmizí z `tools/kresleni-plochy.json`).
8. AI: `profile.create / update / delete`, `cabinet.setBoardOutline`, `cabinet.setEdgeProfile`,
   `cabinet.addProfilePart`, `frontStyle.create / update`, `cabinet.setFrontStyle`; dotaz `profile.list`.

Soubory: nové `packages/core/src/profile/` (typy, parametrické tvary z `beam/profile.ts`, rozklad na konvexní
části, oblouky), `cabinet/solids.ts`, `cabinet/section.ts`, `cabinet/parts.ts` (výpis), `cutout/plate.ts`,
nové `cabinet/profile-part.ts`, `cabinet/front-style.ts`, `glazing.ts` (převod na styl), `commands/profile/`,
web nové `ui/shape-editor/` (sdílená plocha 2D tvarů: profil, značka, grafika) a `ui/profile/ProfileEditor.tsx`.

### A4 – stoly a doplňky

1. Nábytek › Stůl → 1 600 × 800 × 750, podnož „rám z jeklu 40 × 40“ → deska + rám jako profilové dílce;
   změna profilu na 60 × 30 se projeví na celé podnoži.
2. Kulatý stůl ø 1 200 s centrální nohou (profil trubka ø 80 + patka z obrysu).
3. Tah hrany desky stolu → podnož se přizpůsobí (generovaná), zamčená noha zůstane.
4. Průchodka ø 60 klikem na desku; elektro blok výklopný 3 × 230 V + 2 × USB; šuplík pod deskou 500 × 400.
5. Výpis stolu: deska, nohy / rám (profil, délka, počet), doplňky jako kování; výkres atypu stolu (pohled,
   bokorys, půdorys).
6. AI: `cabinet.createTable {width, depth, height, base, profileId}`, `cabinet.setTable`, `cabinet.addAccessory
   {kind: grommet | powerBlock | drawer | cableTray, point}`; krok ve scénáři AI (kancelář).

Soubory: nové `cabinet/table.ts` (generátor), `cabinet/accessories.ts`, `cabinet/catalog.ts` (šablony stolů),
`commands/cabinet/table.ts`, `item/templates` (dnešní stoly-předměty zůstanou pro rychlé zařízení), web
`ui/cabinet-editor/TableProps.tsx`, nástroj Nábytek.

### A5 – sestavy a Uložit sestavu

1. Vyberu 4 skříňky → „Vytvořit sestavu“ → „Kuchyňská linka“ A10, skříňky A10.1–A10.4 s vlastními názvy.
2. „+ Společný díl › horní krycí deska“ → deska přes všechny horní skříňky, přesah 0 / zadaný; změna šířky
   jedné skříňky desku prodlouží.
3. Posun a otočení sestavy jako celku; vyjmutí člena (deska se zkrátí).
4. Výpis: sestava jako nadpis, členové a společné díly pod ní; výkres atypu sestavy.
5. „Uložit sestavu…“ a vložení v novém projektu z Moje atypy › sestavy (se spotřebiči a pracovní deskou).
6. AI: `assembly.create {memberIds, name}`, `assembly.addMember / removeMember`, `assembly.addSharedPart`,
   `assembly.setName`, `atypLibrary.save {kind: atyp | sestava}`, `atypLibrary.place`; dotaz `assembly.list`.

Soubory: nové `packages/core/src/furniture-assembly/` (typy, společné díly, follow), `furniture/marks.ts`
(podřízená označení), `schedule/source-furniture.ts`, `cabinet-library/` (druh položky), `transform/`
(posun sestavy), `commands/assembly/`, web info box sestavy, editor atypu pro sestavu.

### A6 – grafika na dílci

1. Šuplík na tříděný odpad: na čelo vložím piktogramy plast / papír / bio z knihovny, provedení gravura 0,5 mm.
2. Recepce: nahraji logo firmy (SVG, vymyšlené pro ukázku) na čelo pultu, potisk; v 3D vidím logo, ve výkresu
   obrys loga, ve výpisu řádek „Grafika: čelo pultu, potisk, 600 × 200, logo.svg“.
3. Text „RECEPCE“ frézovaný, výška 80, hloubka 3.
4. Tah grafiky po ploše s přichycením ke středu dílce, kóta k okraji je řídicí.
5. Poškozený obrázek v projektu → rámeček s křížkem, projekt se otevře (základ 35).
6. AI: `cabinet.addGraphic`, `cabinet.updateGraphic`, `cabinet.removeGraphic`, `asset.add` (data od webu);
   dotaz `cabinet.graphics`.

Soubory: nové `cabinet/graphics.ts`, `packages/core/src/asset/` (obrázky v projektu), `cabinet/solids.ts`
(potisk jako textura), `cabinet/section.ts`, výpis, web `ui/shape-editor/` (z A3), import SVG
`apps/web/src/platform/svg-import.ts`.

## 6. Knihovna skříní SK → „Uložit atyp / Uložit sestavu“

SK (`nahledy/knihovna-skrini`, SCHEMA 109) má hotové jádro, které se hodí: položka = balíček kopie mezi
projekty (`ClipPackage`), úložiště přes Platform, odkaz `Cabinet.library`, aktualizace z knihovny, sady,
export / import. Přestavba:

1. **A0 zrušena (uživatel 2026-12-15: „ukládání se bude ještě měnit, tak to neřeším“).** SK zůstává mimo
   `main` ve větvi `nahledy/knihovna-skrini`; A1 staví na `main` (SCHEMA 108 → 109). Přejmenování na
   „Uložit atyp…“ / „Moje atypy“, `kind: 'atyp'` a spotřebiče jako součást atypu udělá **A5**, která z větve SK
   vyjde a převezme ukládání atypu i sestavy celé.
2. **A3:** balíček nese i profily a styly čel (párování „Název (2)“ jako typy).
3. **A4:** stůl se ukládá stejně („Uložit atyp…“, druh v seznamu Skříně / Stoly).
4. **A5:** `kind: 'sestava'` – balíček sestavy (členové, společné díly, pracovní deska, spotřebiče);
   „Uložit sestavu…“ v info boxu sestavy; vložení jako celek; „Aktualizovat z knihovny“ nahradí celou sestavu
   a zachová polohu, označení a stav (jako u atypu).
5. **A6:** balíček nese obrázky grafiky (`assets`).

## 7. Rizika a co se nepodařilo ověřit

- Rozklad nekonvexních tvarů na konvexní kusy (obrys s oblouky, profil s drážkou) zvětší počet těles – výkon
  3D a řezu ověřit na kuchyni s rámovými dvířky (cíl: překreslení pod 50 ms, `STAV-vykon.md`).
- Zámky kót s cykly a řetězy: řešit jednoduše (posun v jednom kroku, cyklus = hláška), žádný obecný řešič vazeb.
- Nezávislá čela + spotřebiče (integrovaná dvířka myčky) – integrované čelo musí krýt přihrádku spotřebiče
  (kontrola s hláškou).
- Soubory `cabinet/` jsou blízko limitu 400 řádků – nové věci do nových souborů (základ 33).

## 8. Rozhodl Code (potvrzeno uživatelem 2026-12-15)

1. **Atyp z dílců ve stávajícím datovém prvku `Cabinet`** (pole `kind`), ne nový prvek – editor, výkres
   atypu, označení, výpis a knihovna fungují dál; v rozhraní „Atyp“.
2. **Řídicí kóta podle Revitu:** přepsat číslo jde u vybraného dílce a posune vybraný dílec; bez výběru
   nabídka, který dílec posunout. Generovaný dílec jde přes generátor (velikost přihrádky), jinak zámek.
3. **Zámek kóty** jen jako jednoduchá vazba „posuň s sebou“, žádný obecný řešič vazeb.
4. **Profil = položka knihovny projektu** sdílená celým programem; trámy ji převezmou v pozdější funkci.
5. **Jedna kreslicí plocha pro malé 2D tvary** (profil, značka předmětu, grafika) přes `interaction`;
   převod editoru značky (RK5) je součástí A3.
6. **Šatní tyč patří přihrádce** (seznam tyčí), šířku bere z přihrádky; výsuvná tyč pod horní deskou.
   Výška se ukládá od spodku skříně, v rozhraní i nad podlahou.
7. **Nezávislá čela = samostatná mřížka čel** (Polyboard), zapnutí kopíruje dnešní čela; vnitřek se
   nehlídá zákazem, jen hláškou.
8. **Styl čela jako položka knihovny**; dnešní prosklená rámová dvířka se stanou stylem (stejný vzhled).
9. **Stůl = atyp druhu stůl** se svým generátorem; stoly-předměty (`item/templates`) zůstávají pro rychlé
   zařízení bez výroby.
10. **„Zásuvky“ stolu: obojí** – elektro blok i šuplík (různé doplňky v jedné nabídce).
11. **Sestava je nový prvek** (`IfcElementAssembly`), ne skupina; společné díly se počítají z členů jako
    pracovní deska; pracovní deska zůstává samostatná a může být členem.
12. **Podřízené označení A10.1, A10.2…** (označení sestavy + pořadí zleva doprava).
13. **Grafika: nahrané soubory v projektu, limit 1 MB**, SVG převedené na tvary ve webu; piktogramy
    vlastní kresbou.
14. ~~A0 před A1~~ – **zrušeno uživatelem 2026-12-15**: A1 staví na `main`, ukládání (SK) převezme A5.
15. **Pořadí etap A1 → A6** podle koordinátora; vlastní profil šatní tyče až s A3.

## 9. Rozhodnutí uživatele (2026-12-15)

Návrh schválen, Rozhodl Code 1–15 potvrzeny (bod 14 upraven). Pořadí **A1 → A2 → A3 → A4 → A5 → A6**
(„vezmi to logicky za sebou“). A0 zrušena (kap. 6).

## Zdroje

- imos iX – parametrický návrh: https://dev.to/akshay_nikhare/parametric-furniture-design-with-imos-ix-22cf,
  https://www.ligna.de/product/ix-design/440855/S825087, https://imos3d.com/en/industries/cabinet/
- Polyboard – čela a dělení (fórum Wood Designer): https://wooddesigner.org/forum/polyboard/equal-door-sizes/,
  https://wooddesigner.org/forum/polyboard/overpassing-draw-fronts-on-internal-draws/
- Kóty v editoru skříní (CabinetSense, Mozaik): https://sites.google.com/a/cabinetsensesoftware.com/cabinetsense-wiki/dimensioning-your-model,
  https://mozaik.support.cyncly.com/hc/en-us/articles/44831885477905
