# BIM-light – standard ručního kreslení (každá plocha, kde se kreslí myší)

Zadání uživatele 2026-12-13: každá plocha s ručním kreslením (půdorys, řez, výkres, razítko, editor skříně,
editory typů…) má hned od začátku pomůcky běžné ve všech 2D programech. Nic se nemá popisovat znovu.
Navazuje na základ 20 (interakce je jedna společná služba) a 22 (2D kresba jedno jádro).

**Vztah k ostatním dokumentům.** Podrobné chování stěn, přichytávání a dočasných kót v půdorysu je
v `katalog-kresleni-sten-kotovani.md` (části 2–3) a v `pravidla-interakce-bim-light.md` (kóty, výběr, přesun
a kopie). Tento standard ty části nepřepisuje: shrnuje je do povinné sady, která platí **pro každou plochu**,
a doplňuje, co tam chybí. Při rozporu platí `pravidla-interakce`, pak `katalog-pohledy-styly`, pak
`katalog-kresleni`, pak tento standard. Značení: **[R]** = rozhodl uživatel, **(Code)** = podle praxe
Revitu / Archicadu / AutoCADu, platí, dokud uživatel nerozhodne jinak.

## 1. Průzkum praxe

Zdroje: oficiální nápověda AutoCAD LT a Revit (help.autodesk.com), Archicad 27–30 (help.graphisoft.com),
SketchUp (help.sketchup.com). Ardit Designer (designer.ardit.cz) je technologický demonstrátor bez nápovědy;
na stránce je jen přepínač rastru a údaj souřadnic. Jeho kreslicí pomůcky se proto berou ze screenshotů
uživatele, ne z dokumentace.

| Schopnost | AutoCAD | Archicad | Revit | SketchUp | Bereme (BIM-light) |
|---|---|---|---|---|---|
| Ortho a polární úhly | Ortho F8; Polar F10, krok 90° (volby 45/30/22,5/18/15/10/5°), až 10 přídavných úhlů, absolutně nebo k poslednímu úseku | krok úhlu, vodicí čáry v krocích | úhlové kroky podle zoomu (např. 90/45/15/5/1°) | osy R/G/B, magenta = rovnoběžně / kolmo | kroky vůči předchozímu úseku: 0°, 90°, 45°; obecně po 15°; Shift jen 0/90° |
| Body přichycení | OSNAP F3: konec, střed, průsečík, kolmo, tečna, nejbližší, střed, kvadrant, uzel, prodloužení | automaticky podle tvaru kurzoru; zvláštní body (dělení) | SE, SM, SI, SP, ST, SN, SC, SQ…; Tab střídá kandidáty | konec, střed, na hraně, průsečík, střed kružnice | konec → průsečík → střed → kolmo / tečna → na čáře (nejbližší) → střed oblouku, kvadrant; klávesa C střídá |
| Sledování od bodů (vodítka) | Object Snap Tracking F11: najetí bod „nabere“ (+), vektory 0/90° | Snap Guides: najetí zvýrazní bod / hranu, Q nabere hned | vyrovnávací čáry k hranám jiných prvků | podržení kurzoru „povzbudí“ inferenci, tečkovaně | tečkované světle modré čáry vodorovně / svisle a v úhlových krocích z rohů a položených bodů; průsečík dvou vodítek |
| Délka a úhel číslem | Dynamic Input F12: délka, Tab, úhel, Enter; po Tab se pole zamkne | Tracker: Vzdálenost / Úhel, psaní čísla rovnou vstoupí do pole, Tab, Enter | „naslouchající kóta“ – číslo se píše při kreslení | Measurements: po kliku číslo, Enter | Archicad Tracker + zámek pole jako AutoCAD |
| Dočasné kóty s přepsáním | – (Dynamic Input) | – (Tracker) | po umístění i výběru; klik na číslo = nová hodnota, prvek se posune | – | Revit: u vybraného prvku i při kreslení |
| Posun a kopie o vektor | MOVE / COPY: základní bod, druhý bod nebo délka | Posunout / Kopírovat s Trackerem | Move / Copy, délka číslem, Multiple | Move, Ctrl = kopie, délka; `3x` / `3/` pole | základní bod → pomocná čára → číslo; vícenásobná kopie; pole |
| Zarovnat a rozmístit | ALIGN | Zarovnat (vlevo / vpravo / nahoru / dolů / střed), Rozmístit | Align (AL), Array | – | Zarovnat (L) a Rozmístit rovnoměrně |
| Text k účaří | počáteční bod textu na účaří | – | – | – | účaří textu se přichytí k čáře a k účaří jiného textu |
| Rastr a krok | F7 rastr, F9 krok | Snap Grid, Construction Grid | pracovní rovina | – | rastr vypnutý (zapnout v nastavení); délka myší zaokrouhlená na krok plochy |
| Zámek směru | Shift přepne Ortho | Shift = vodicí čára / vodorovně / svisle | Shift = vodorovně / svisle | Shift zamkne inferenci, šipky zamknou osu | Shift = jen 0° / 90° vůči předchozímu úseku |
| Značka a popis přichycení | značka + tooltip, terčík 10 px | tvar kurzoru (Mercedes, fajfka…) | tvar značky + popisek | barevná tečka + popisek | světle modrý čtvereček + popisek s pořadím („konec 2/4“) |
| Esc / Enter / Backspace | Esc zruší, Enter ukončí, U vrátí úsek | Enter potvrdí, Esc zruší | Esc dvakrát ukončí nástroj | Esc zruší | Esc zruší rozkreslené, Enter dokončí, Backspace ubere bod |

**Společný jmenovatel všech programů:** přichycení k bodům se značkou a popisem, Shift zamyká směr, po prvním
kliku jde rovnou psát číslo a potvrdit Enterem, další bod je **relativně k předchozímu** (délka, úhel),
nikoli absolutní x, y, Esc ruší, přesun a kopie přes základní bod a délku. To je minimum každé plochy.

Výchozí hodnoty z nápovědy: AutoCAD terčík přichycení 10 px (1–50), polární krok 90° s nabídkou 45/30/15°;
Archicad dosah přichycení kurzoru 1–9 px (doporučeno 3–4 px), Tracker relativně k počátku úpravy, psaní
rovnou do pole zapnuto; Revit úhlové kroky podle zoomu, Tab střídá přichycení, Shift vodorovně / svisle.

## 2. Povinná sada schopností každé plochy

Každá plocha, kde uživatel kreslí, umisťuje nebo táhne tvar myší, má všech dvanáct schopností. Hodnoty jsou
výchozí a jdou změnit v nastavení (jedna hodnota pro celý program, ne pro plochu).

### 2.1 Ovládání levým tlačítkem [R]
- Všechno jde levým tlačítkem a klávesnicí. Pravé tlačítko je jen zkratka navíc (uživatel ho nepoužívá).
- Dokončení řetězu: Enter, dvojklik nebo klik na první bod (uzavře obrys). Nabídka prvku nebo úchopu se
  otevírá levým klikem (tlačítko u prvku nebo v plovoucí liště), ne jen pravým.
- Klik nikdy nedělá dvě věci najednou (pravidla-interakce). Tah začíná po posunu o 4 px; menší pohyb je klik.

### 2.2 Ortho a polární úhly
- Úhel se měří **vůči předchozímu úseku**; u prvního úseku od vodorovné.
- Stěny: kroky 0°, 90° a 45° [R, katalog kreslení 2]. Ostatní kreslení, přesun a kopie: krok 15° a navíc
  rovnoběžně / kolmo k hranám jiných prvků (polární sledování).
- Směr se přitáhne ke kroku, když je od něj do 4°. **Shift** drží jen 0° / 90°.
- **Zámek směru má přednost před bodem na čáře** (připomínka uživatele 2026-12-13, AutoCAD Ortho / polární
  úhel): když je směr zamčený a kurzor dojede na čáru, líc nebo hranu, bod je **průsečík zamčeného směru**
  s ní („na čáře + 90°“); bod na čáře mimo směr se nenabízí. Pevné body (konec, střed, průsečík) dál vyhrávají.
  Platí v půdorysu i na papíře – služba `resolveSnap` (`snap/face-snap.ts` `lockedRay`), test
  `snap/direction-lock.test.ts`.

### 2.3 Body přichycení
- Druhy: konec, průsečík, střed úseku, kolmo z předchozího bodu, tečna, bod na čáře (nejbližší), střed
  oblouku a kružnice, kvadrant, roh obrysu, úchyt vybraného prvku. Pořadí priorit podle katalogu kreslení 2.1.
- Dosah 10 px na obrazovce (AutoCAD 10 px); líc pro kótu 12 px.
- Víc kandidátů na jednom místě střídá klávesa **C** (Tab je obsazený polem trackeru). **Alt** podržený
  přichytávání dočasně vypne.
- Přichytává se i k právě vybraným a posouvaným prvkům (k originálu při kopii), ne jen k ostatním.

### 2.4 Tracker u kurzoru: délka a úhel [R]
- Pole: **Vzdálenost** a **Úhel** (u oblouku Poloměr, Středový úhel, Tětiva; u obdélníku Šířka, Hloubka).
  Navíc smí být ΔX a ΔY **od předchozího bodu** (koncepce rozhraní, část 2 I).
- **Absolutní souřadnice x, y u kurzoru nikdy** – uživatel je nechce. Hlídá test (část 5).
- Číslo stačí začít psát, jde do aktivního pole. Tab přepne pole a vyplněné pole se zamkne (směr nebo délka
  drží, myš dál volí zbytek). Enter potvrdí bod a pokračuje se dalším. Zadané číslo má vždy přednost
  před přichycením.
- Úhel: 90° = zatáčka doprava, 270° doleva, 180° rovně [R, pravidla-interakce].

### 2.5 Vodítka (sledování od bodů)
- Z rohů prvků, z položených bodů rozkresleného tvaru a z úchytů vybraných prvků vedou tečkované světle
  modré čáry vodorovně, svisle a v úhlových krocích. Bod se k vodítku přichytí; průsečík dvou vodítek je
  bod přichycení.
- Vodítko se ukáže, jen když je kurzor u něj (do dosahu přichycení). Popisek říká, odkud vede („od konce“).

### 2.6 Dočasné kóty
- Při kreslení: kóta délky právě kresleného úseku (a vzdálenost k nejbližší rovnoběžné hraně).
- Po výběru jednoho prvku: vzdálenosti k nejbližším hranám na obou stranách a jeho délka / velikost
  (katalog kreslení 3). Klik na číslo otevře přepis; nová hodnota posune **vybraný** prvek (základ 25).
- Pole hodnoty kóty (každá kóta v programu: dočasné, trvalé, výškové, Editor 2D, editory nábytku) se otevře
  s **celým číslem označeným** – první napsaná číslice ho přepíše (Revit, Archicad; pokyn uživatele 2026-12-19).
- Kolečko u dočasné kóty z ní udělá trvalou kótu (kde má plocha trvalé kóty).
- Při výběru více prvků se dočasné kóty nezobrazují.

### 2.7 Posun a kopie o vektor nebo rozměr
- Přesun (M) a Kopie (K): základní bod → pomocná čára → číslo ve směru čáry (Tab úhel) nebo cílový bod.
  Kopie pokračuje (vícenásobná), Esc končí. Pole (P): počet + rozteč nebo celková délka.
- Šipky posunou výběr o krok (model 10 mm, Shift 100, Ctrl 1000; papír 1 mm, Shift 10).
- Tah vybraného prvku myší má stejné přichycení a tracker jako přesun.
- **Tah za tělo** (připomínka uživatele 2026-12-13): prvek se chytí kdekoli (text kdekoli v rámečku, čára
  kdekoli po délce), ne jen za úchyt, a posune se celý výběr. Přichycení se počítá od **vložného bodu** textu
  (u čáry od nejbližšího úchytu), ne od kurzoru; Shift držený při tahu drží 0° / 90°. Shift nebo Ctrl při
  stisku jen přidá / ubere prvek z výběru (tah nezačne).
- **Zámek** (Revit Pin): zamčený prvek kóta ani tah neposune; kóta mezi dvěma zamčenými konci se odmítne
  s vysvětlením. Obrys razítka je zamčený automaticky.

### 2.7a Výběr oknem
- Tah do prázdna nástrojem Výběr táhne okno (připomínka uživatele 2026-12-13, AutoCAD / Revit): **zleva
  doprava** vybere jen prvky celé uvnitř (plná čára), **zprava doleva** i prvky, které okno protne (čárkovaná
  čára). Okno uvnitř uzavřené čáry ji nevybere – čára ho jen obklopuje; šrafu a text (plochu) ano.
- Bez klávesy výběr nahradí, **Shift** přidá, **Ctrl** odebere. Jedno pravidlo pro všechny plochy:
  `interaction/tools/select/box-op.ts` (`boxOpOf`, `applyBoxPick`), vzhled `drawSelectBox`.

### 2.8 Zarovnat a rozmístit
- Zarovnat (L): klik na cílovou hranu, pak na hranu prvku, který se srovná (Revit Align).
- Rozmístit rovnoměrně: vybrané prvky (nebo prvky mezi dvěma krajními) se rozmístí se stejnými mezerami
  (Archicad Distribute); u kót „Rozdělit rovnoměrně“ už platí (pravidla-interakce, kóty 8).

### 2.9 Text na účaří
- Kotva textu je na účaří (spodek písmen bez dolních tahů). Účaří se přichytí k čáře, k hraně a k účaří
  jiného textu; text nad čarou drží odsazení podle `sheet/text-place.ts` (jedna funkce pro výkres i model).

### 2.10 Rastr a krok
- Rastr je vypnutý; zapíná se v nastavení (katalog kreslení 2.6) a jeho uzly jsou body přichycení.
- Délka a poloha myší bez přichycení se zaokrouhlí na krok plochy: model budovy 10 mm [R]; editory výrobků
  (skříň, okno, značka předmětu) 1 mm; papír (výkres, razítko) 0,5 mm (Code). Zadané číslo je vždy přesné.
- **Tři nezávislé přepínače (pokyn uživatele 2026-12-15, AutoCAD; přepínač ed2):** **F3 úchop objektů** (body
  prvků a úhly), **F7 zobrazení rastru** (jen kreslí tečky / čáry, kurzor nepřitahuje), **F9 krok rastru**
  (kurzor skáče po uzlech rastru vždy, i když je F3 vypnutý; rozteč = rastr půdorysu nebo krok kurzoru, jinak
  100 mm; papír 1 mm, blok v mm modelu 10 mm). Všechny F-klávesy jsou vidět ve stavové liště (zapnutá =
  zvýrazněná). Bez F9 se volný bod zaokrouhlí jen pod hranicí viditelnosti (krok řady 1-2-5 nejvýš 2 px,
  nejvýš krok plochy) – v přiblížení kurzor jde plynule a nic nepůsobí jako rastr. Hlídá
  `apps/web/src/session/grid-snap.test.ts` a `packages/core/src/snap/step.test.ts`.
- Později (ED2b): nastavení úchopů – které body (konec, střed, průsečík, kolmo, tečna…) se nabízejí.

### 2.11 Značka a popis přichycení
- Pomůcky jsou **světle modré** [R]: značka přichycení (čtvereček), popisek u kurzoru s pořadím kandidáta
  („konec 2/4“), vodítka, dočasné kóty, úchopy. Na výkres ani do tisku nejdou.
- Na všech plochách stejně velké (px) a stejně vykreslené (jedna funkce pro všechny plochy).

### 2.12 Klávesy během kreslení
| Klávesa | Význam |
|---|---|
| číslice | píše do aktivního pole trackeru |
| Tab | další pole trackeru (vyplněné se zamkne) |
| Enter | potvrdí číslo / dokončí řetěz |
| Backspace | při psaní maže znak, jinak ubere poslední bod |
| Esc | zruší rozkreslené; druhý Esc vrátí nástroj Výběr; ve Výběru zruší výběr (2.15) |
| Shift (držet) | jen 0° / 90° |
| Alt (držet) | bez přichycení |
| C | další kandidát přichycení |
| Mezerník | strana / směr (u stěny strana tloušťky) |
| Ctrl+Z / Ctrl+Y | Zpět / Znovu – celý tah nebo celý tvar je jeden krok |

**Ctrl+Z při kreslení** (schváleno 30. 12. 2026): dokud je na ploše rozkreslený tvar, smaže rozepsané číslo, jinak
ubere poslední bod a projekt nechá být. Teprve bez rozkresleného tvaru vrací kroky projektu. Ctrl+Y v rozkresleném
tvaru nedělá nic.

Klávesy berou výkres, když je nad ním myš (katalog kreslení 2.9). Každá změna modelu je jeden příkaz
z registru (základ 6), takže stejný výsledek dá AI jedním příkazem.

### 2.13 Úpravy 2D kresby: výběr → živý náhled → klik nebo číslo (pokyn uživatele 2026-12-15)
- **Pořadí:** nejdřív výběr kliky (u Zaoblit / Zkosit dvě čáry, u Odsadit položka, u Otočit / Měřítko / pole
  výběr a základní bod), pak se tvar **živě mění podle kurzoru** (poloměr = vzdálenost od rohu, odsazení =
  vzdálenost od položky, poměr = vzdálenost od základního bodu / referenční, úhel od středu). Dokončí se
  **klikem**, nebo **napsaným číslem a Enterem**. Číslo napsané předem je zkratka, nikdy není povinné.
- **Výběr klikem:** klik na čáru ji přidá a zvýrazní (znovu = ubere), výběr se skládá postupně; okno tahem
  nebo dvěma kliky do prázdna podle 2.7a. Enter, mezerník nebo pravé tlačítko výběr ukončí. Žádná výběrová
  čára (plot) ani gumová čára od kliknuté položky; gumová čára jen od zadaného bodu.
- **Ikony podle zvyklostí CAD** (AutoCAD, BricsCAD, LibreCAD): obrázek ukazuje výsledek úpravy, jak ho
  uživatel zná (zaoblit = roh s obloukem, oříznout = odstřižený konec, odsadit = rovnoběžky, kopírovat
  vlastnosti = štětec, měřit = kóta). Kreslené vlastní, jedna sdílená sada `ui/icons/paths-cad.ts` pro lišty
  ploch i paletu Editoru 2D.
- Hlídá `apps/web/src/interaction/tools/draft-edit/ops.test.ts` (každé pole úpravy má živou hodnotu nebo
  výchozí; ikony lišty jsou ze sady CAD) a e2e `apps/web/e2e/upravy-2d.spec.ts`.

### 2.14 Zvýraznění pod kurzorem (pokyn uživatele 2026-12-15)
- Čára pod kurzorem se zvýrazní barvou pomůcek vždy, když plocha čeká na výběr: ve **Výběru** a v krocích
  úprav, které vybírají kliknutím (zaoblit, oříznout, odsadit…). Je vidět, co klik vybere (AutoCAD rollover).
- Po kliku zůstane zvýrazněná jako vybraná; další klik (ve Výběru Shift / Ctrl) přidá další, pokud to
  nástroj potřebuje.
- **Vzhled (pokyn uživatele 2026-12-15):** zvýrazněná čára změní barvu **a ztloustne** o pevný počet px obrazovky
  nad skutečnou tloušťkou: pod kurzorem +2 px (světle modrá), vybraná +3 px (tmavě modrá). Ztluštění nezávisí
  na měřítku a platí i s vlasovými čarami; tisk se nemění. Stejně **kóty** – kótovací i vynášecí čáry a číslo
  (text se obtáhne). Jedna funkce grafiky výběru `apps/web/src/render/highlight.ts` pro všechny plochy; hlídá
  `apps/web/src/render/highlight.test.ts`.
- Platí na všech plochách: půdorys, řez, výkres, razítko, okno Editoru 2D – jednou ve službě `interaction`
  (`draft-edit/surface.ts` › `rollover` a motor úprav `engine.ts` › `marked`). Hlídá
  `apps/web/src/interaction/tools/draft-edit/rollover.test.ts`.

### 2.15 Esc zruší výběr (pokyn uživatele 2026-12-15)
- Jako AutoCAD: běží-li nástroj, první Esc zruší rozpracovaný krok nebo nástroj (Výběr). Když nástroj neběží
  a něco je vybrané, Esc zruší **celý výběr** – čáry, kóty i prvky. Odznačit tedy nejde jen klikem vedle.
- Platí v půdorysu, řezu, na výkrese, v razítku i v okně Editoru 2D – jedna funkce
  `apps/web/src/interaction/escape.ts`. Zvýraznění pod kurzorem zhasne, jakmile myš opustí plochu (2.14).
  Hlídá `apps/web/src/interaction/escape.test.ts`.

### 2.16 Přiblížit na celé ukáže i kóty (koordinátor 2026-12-15)
- Home / `Z` (jako AutoCAD Zoom Extents) ukáže celou kresbu **včetně kót a bodu vložení** – kóta nad symbolem
  nesmí zůstat mimo okno. Hlídá `apps/web/src/interaction/editor2d/fit.test.ts`.

### 2.17 Navazující čáry kreslit jako jednu lomenou (pokyn uživatele 2026-12-15)
- Když se konce dvou samostatných čar nebo oblouků 2D kresby potkají v jednom bodě (stejné pero, barva a typ
  čáry), roh vypadá jako u jedné lomené čáry: **ostrý spoj bez zubu**. Volné konce zůstanou **ploché**
  (bez přesahu). Velmi ostrý úhel (pod ~29°) se zkosí, aby špička neutekla. T-spoj a křížení se nespojí.
- Jen vzhled: položky zůstanou samostatné. Platí všude (půdorys, řez, výkres, razítko, okno Editoru 2D,
  obrázek SVG) – jednou v `packages/core/src/drawing/join-lines.ts`, volané ze společného vykreslení.
  Hlídá `packages/core/src/drawing/join-lines.test.ts`.

### 2.18 Plovoucí volba u bodu uhýbá kurzoru (pokyn uživatele 2026-12-16)
- Volba u posledního bodu kreslení (druh dalšího úseku řetězu: úsečka / tečný oblouk / oblouk) stojí na
  **opačné straně bodu, než je kurzor**, a s pohybem se překresluje – nezakryje směr kreslení a kurzor přes ni
  nejede (stejně jako okénko s délkou a úhlem). Když kurzor dojde k bodu nebo na volbu, volba stojí a dá se
  kliknout. Jedno pravidlo `apps/web/src/interaction/dodge.ts` pro každou takovou volbu na každé ploše;
  hlídá `dodge.test.ts`, e2e `kresba-2d.spec.ts` a `tools/kresleni-plochy.test.mjs`.

### 2.19 Nastavení úchopů F3 a jednorázový úchop (pokyn uživatele 2026-12-16, zapnuto natrvalo 2026-12-16)
- „Přichytávání zvlášť rastr a zvlášť objekty“: F9 = rastr, F3 = objekty. U F3 ve stavové liště šipka **▾**
  (levý klik; pravý klik na F3 jen zkratka navíc) otevře zaškrtávací seznam druhů úchopu se značkou: koncový
  bod, střed, střed kružnice, kvadrant, průsečík, prodloužení, kolmo, tečna, nejbližší, bod vložení, uzel;
  dole Vybrat vše / Zrušit vše (AutoCAD Nastavení kreslení › Uchopení objektu).
- Sada platí na **každé ploše** (půdorys, řez, výkres, razítko, Editor 2D) jako filtr kandidátů služby
  přichytávání (`snap/osnap.ts`, `resolveSnap` › `osnap`; řez `resolveSectionSnap` › `osnap`) – žádná plocha
  nemá vlastní. Pamatuje se v nastavení uživatele (`session/osnap.ts`, `platform/stored.ts`), ne v projektu.
- **Jednorázový úchop**: zkratka `END`, `MID`, `CEN`, `QUA`, `INT`, `EXT`, `PER`, `TAN`, `NEA`, `INS`, `NOD`
  napsaná do příkazového řádku, když nástroj čeká na bod, platí jen pro příští klik (i s vypnutým F3).
- AI: nástroj mostu `app.osnap` (stejná změna jako seznam). Hlídá `snap/osnap.test.ts`, e2e `osnap.spec.ts`.

### 2.20 Kóta 2D po vzoru AutoCAD DIM (připomínka uživatele 2026-12-16, potvrzeno 2026-12-16)
- Vzor: AutoCAD chytrý příkaz **DIM** (2016+) a DIMALIGNED / DIMLINEAR, Revit Zarovnaná kóta (vybírá čáry,
  ne body), Archicad Lineární kóta (body, směr kótovací čáry podle tahu). Kóta se kótuje **podle toho, na co
  klikneš**: chycený bod (úchop konec, střed…) = bod; klik na čáru mimo úchop = **čára** (celá, navázaná).
- **Dva body** → podle tahu myši **vodorovná** (poloha nad / pod body) nebo **svislá** (vlevo / vpravo) kóta
  (Archicad, AutoCAD DIMLINEAR; pokyn uživatele 2026-12-16); volba **Z** = zarovnaná šikmo (DIMALIGNED).
- **Jedna čára** (najetí ukáže náhled, klik, pak umístění; nebo Enter v prvním kroku a výběr) → její délka.
  Oblouk → délka oblouku, kružnice → průměr (jako DIM při najetí).
- **Dvě rovnoběžné čáry** (odchylka do 0,5°) → **kolmá vzdálenost mezi nimi**; kótovací čára kolmo
  na čáry, vynášecí čáry vyjdou z obou čar v místě kurzoru (AutoCAD DIM, Revit). Bod + čára → kolmá
  vzdálenost bodu od čáry. **Dvě nerovnoběžné čáry** → úhlová kóta (AutoCAD DIM).
- **Umístění tahem myši** s živým náhledem; kótovací čára drží kótovaný směr a jen se odsouvá (offset),
  při tahu přes konec kóty se vynášecí čáry prodlouží. Kóta zůstane navázaná: posun čáry změní hodnotu.
- **Příklad (obrázek uživatele 2026-12-16):** vodorovné čáry A (0,0)–(6000,0) a B (2000,−3000)–(8000,−3000).
  Klik na A v (2000,0) a na B u levého konce (2100,−3000), poloha (4000,−1500) → **svislá kóta 3000**
  (kótovací čára svisle mezi čarami v x = 4000), ne šikmá kóta mezi kliknutými body. Chytí-li klik úchyt
  konce B, je to bod + čára – měří se také kolmo. Testy: jádro
  `scenario-editor-2d-ed34-vazby.test.ts` („standard-rucni-kresleni 2.20: dvě rovnoběžné čáry → kolmá
  vzdálenost“, i posun čáry B o 500 dolů → 3500; soubor `scenario-editor-2d-koty-cad.test.ts`) a e2e
  `kresba-2d.spec.ts` (stejné kliky myší). Ukázka `?ukazka=ed34`, řada 4.

### 2.21 Číslo kóty: dvojklik mění rozměr, přepsat text jen s pravidly (pokyny uživatele 2026-12-16)
- Ve Výběru **dvojklik na kótu 2D** otevře u textu pole s číslem; **Enter změní rozměr**, nikdy text (Revit:
  naměřenou hodnotu nejde nahradit jiným číslem). Navázaná kóta posune kótovanou čáru nebo bod, v profilu tvar
  (Hodnota kóty DV, `draft.setDimValue`); kóta bez vazby posune úchyt kresby pod svým koncem (jinak pod
  začátkem). Když nic nenajde: hláška „Kóta není navázaná – rozměr nelze změnit“ a nabídka „Přepsat text…“.
  **Esc** zruší.
- **Přepsat text** je samostatná vědomá volba v nabídce kóty: Změnit rozměr…, Přepsat text…, Vrátit skutečnou
  hodnotu. Nabídku otevře **levý klik** na tlačítko ⋯ vedle textu vybrané kóty; tytéž volby má panel vlastností,
  pravé tlačítko je jen zkratka (příkaz `draft.setDimText`). Smí: `<>` = skutečná hodnota s předponou / příponou
  („cca <>“, „<> světlá“; AutoCAD) – drží rozměr i po posunu čáry; nebo text **bez číslic** („EQ“, „dle
  skutečnosti“). Jiné číslo místo rozměru jádro odmítne s vysvětlením (i pro AI, i v `draft.create / update`).
- **Odlišení:** přepsaný text je na obrazovce podtržený (jen obrazovka, ne tisk; role primitiva
  `DIM_TEXT_OVERRIDDEN`). Kontrola modelu (`model.check`, druh `dimText`) ho vypíše jako „Kóta s přepsaným
  textem“ s tlačítkem „Vrátit skutečnou hodnotu“.
- Platí na každé ploše (půdorys, řez, výkres, razítko, okno Editoru 2D): jedna funkce
  `interaction/tools/draft-edit/dim-edit.ts` a jedna komponenta (`ui/DimActions.tsx`, pole a nabídka
  `Overlays.tsx` › `SurfaceFields` s plochou z `dim-surfaces.ts`), kótu pod kurzorem dává zvýraznění Výběru (2.14). Hlídají
  `scenario-editor-2d-dim-text.test.ts`, `draw-dim.test.ts`, `dim-steps.test.ts` a e2e `kresba-2d.spec.ts`.

## 3. Jak plocha schopnosti dostane

Plocha **nic z části 2 neprogramuje sama**. Dodá jen:
1. převod souřadnic obrazovka ↔ plocha (mm modelu, mm papíru, mm výrobku),
2. zdroj bodů a hran pro přichycení (co je na ploše),
3. vlastníka a příkaz, který výsledek zapíše.

Vše ostatní dává společná služba v `apps/web/src/interaction` a v jádře `packages/core/src/snap`:
`Controller` (rozvod myši a kláves k nástroji), nástroje (`Tool`, `Mode`), `DraftEngine` (2D kresba přes
`DraftHost`), `resolveSnap` (body, úhlové kroky, vodítka, rastr), tracker, dočasné kóty (`temp-layout.ts`),
přesun a kopie (`transform`). Půdorys je hotový vzor. Plochy v jiné soustavě (papír, skříň, značka) dostanou
**hostitele plochy**: stejný `Controller` nad jiným plátnem s vlastním převodem souřadnic a zdrojem bodů.
Rozšíření služby o papír právě dělá session V3 (etapa RK1) a další etapy ho použijí.

## 4. Soupis ploch a matice „co chybí“

Stav 2026-12-13 (čtení kódu `main`). **Služba** = jde přes `interaction` (Controller nebo DraftEngine).
Čísla sloupců odpovídají částem 2.2–2.12; ✓ má, ½ jen zčásti, – chybí, · nedává smysl.

| Plocha (soubory) | Služba | 2.2 úhly | 2.3 body | 2.4 tracker | 2.5 vodítka | 2.6 dočasné kóty | 2.7 posun | 2.8 zarovnat | 2.9 účaří | 2.10 krok | 2.11 značka | 2.12 klávesy |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Půdorys: stěny, desky, střechy, trámy, místnosti, schodiště (`canvas/DrawingCanvas.tsx`, `interaction/tools`) | ✓ | ✓ | ✓ | ✓ | ✓ | ½ stěny, otvory, desky, nábytek, trámy, schodiště a střechy | ✓ | ½ Zarovnat; Rozmístit | · | ✓ | ✓ | ✓ |
| Půdorys: 2D kresba, kóty, tvar atypu schodiště (`tools/draft`, `dimension-tool.ts`) | ✓ | ✓ | ✓ | ✓ | ✓ | čáry, texty a značky | ✓ | Rozmístit | text | ✓ | ✓ | ✓ |
| Okno řezu a pohledu (`ui/section/SectionCanvas.tsx`, `interaction/section/`) | ✓ (RK3, 2026-12-22) | ✓ | ✓ | ✓ | ½ | – | ✓ | – | – | – | ½ křížek u úchopů | ✓ |
| Výkres – kresby na listu (`ui/sheet/sheet-input.ts`) | – (V3 převádí) | ½ Shift | ✓ hrany, osy kreseb | – posun o číslo | ✓ | – odstupy od rámečku | ½ tah, šipky; bez čísla a kopie | – | · | ½ šipky 1 mm | ½ | ½ |
| Výkres – text a 2D kresba (`ui/sheet/sheet-drafts.ts`, `paper-draft.ts`) | ✓ DraftEngine | ✓ | ✓ | ✓ | ✓ | – | ½ | – | – | – | ✓ | ✓ |
| Editor razítka (`ui/sheet/TitleBlockEditor.tsx`, `block-*.ts`) | ½ kresba DraftEngine, zbytek vlastní | ✓ | ✓ | ½ **ukazuje absolutní x, y** | ✓ | – (jen trvalé kóty) | – | – | – | – | ✓ | ½ |
| Editor skříně (`ui/cabinet-editor/`) | – | – | ½ jen dílce | – | – | ½ klik na číslo kóty | – | – | · | ½ | – | ½ **Shift = bez přichycení** (má být Alt) |
| Výkres obkladu – dělení ploch, zóny, počátek, výřezy (`ui/room-elevation/`) | ✓ (RK4, 2026-12-27) | ½ Shift 0/90° u tahu, u Dělit = celá plocha (schváleno) | ✓ jádro `snapOnPanel` | ✓ číslo při tahu i kreslení | ✓ v přichycených osách | ✓ vybraná čára a díl | ½ tah a šipky; bez kopie | – | · | ½ Alt 0,1 mm | ✓ popis důvodu | ✓ |
| Editor značky předmětu – od Z3 okno Editoru 2D (`session/item-symbol.ts`, `interaction/editor2d/`) | ✓ DraftEngine (RK5) | ✓ | ✓ i podklad těles | ✓ | ✓ | – | ✓ | – | – | ✓ | ✓ | ✓ |

Mimo standard (nekreslí se v rovině): 3D okno a úchyty ořezu (`view3d/`), 3D náhledy editorů, editory
materiálů, šraf a typu schodiště (jen formuláře a obrázky), dělítka panelů. Seznam je v
`tools/kresleni-plochy.json › neni-kresleni`.

**Nejčastější díry:** dočasné kóty mimo stěny (2.6), zadání čísla při tahu (2.4), vodítka (2.5), Rozmístit
(2.8) a text na účaří (2.9) chybí skoro všude mimo půdorys; editor skříně má Shift opačně než zbytek programu.

## 5. Hlídač

`tools/kresleni-plochy.test.mjs` (běží ve `npm run test` i v CI):
1. Každý soubor v `apps/web/src` mimo `interaction/`, který sleduje pohyb myši (`mousemove`, `pointermove`,
   `onMouseMove`, `onPointerMove`), musí být v `tools/kresleni-plochy.json` ve skupině **sluzba** (hostitel,
   který předává události do `interaction/`), **neni-kresleni** (s důvodem) nebo **prevod** (výjimka).
   Nová plocha mimo seznam = test spadne s odkazem na tento standard.
2. Hostitel ze skupiny **sluzba** opravdu importuje z `interaction/`.
3. Zápis, který už neplatí (soubor zmizel nebo už myš nesleduje), test ohlásí – převedenou plochu je třeba
   ze seznamu odebrat.
4. Tracker nesmí mít pole „x“ / „y“ (absolutní souřadnice, 2.4), mimo výjimky z **prevod**.

## 6. Plán převodu

Výjimky ze seznamu **prevod** a etapy, ve kterých zmizí. Pořadí podle toho, co uživatel používá nejvíc
(razítko a editor skříně hlásil opakovaně). Každá etapa = funkce za přepínačem, odebere svůj zápis z
`tools/kresleni-plochy.json` a doplní scénář do testu plochy. Nová výjimka jen se souhlasem uživatele
a se zápisem sem.

| Etapa | Plocha (výjimka) | Odhad | Co doplnit do společné služby |
|---|---|---|---|
| **RK1** | Výkres a editor razítka – `ui/sheet/` (session V3 právě převádí) | 1–2 dny | hostitel plochy pro papír (mm papíru, krok 0,5 mm); tracker bez x, y; dočasné kóty kresby k rámečku a k okrajům razítka; posun / kopie o vektor na listu |
| **RK2** | Editor skříně – `ui/cabinet-editor/` (po dokončení E4e) | 1–2 dny | hostitel pro soustavu výrobku (čelo, řez, půdorys skříně); body a hrany dílců jako zdroj přichycení; tah dílce s trackerem a číslem; Shift / Alt podle 2.12; dočasné kóty dílce k sousedům |
| **RK3** | Okno řezu a pohledu – `ui/section/SectionCanvas.tsx` | 1 den | **hotovo 2026-12-22:** rozvod událostí přes `Controller`; zbývá: dočasné kóty vybraného prvku v řezu; jednotná značka přichycení |
| **RK4** | Výkres obkladu – `ui/room-elevation/RoomElevationCanvas.tsx` | 1 den | **hotovo 2026-12-27:** tahy přes `interaction/plane-drag.ts`, čísla u Dělit a Plocha, dočasné kóty čáry a dílu, šipky; Shift u Dělit zůstal „přes celou plochu“ (schváleno v `navrh-deleni-ploch.md`); zbývá: kopie, Rozmístit |
| **RK5** | Editor značky předmětu – dřív `ui/item/SymbolCanvas.tsx`, zrušen v Z3 | 0,5 dne | **hotovo:** značka se kreslí v okně Editoru 2D přes `DraftEngine` (Značky 2D Z3); schopnosti hlídá `session/item-symbol-draw.test.ts` (2026-12-27) |
| **RK6** | Editor okna – tažení příček | – | **hotovo 2026-12-23:** členění v náhledu Editoru typů (`window-types/grid/`) jde přes službu `interaction` |
| **RK7** | Doplnění v půdorysu (bez výjimky) | 1–2 dny | **hotovo 2026-12-28, zapnuto natrvalo 2026-12-29:** dočasné kóty 2D kresby, textu, značek a střech (předměty, schodiště a trámy hotové dřív), Rozmístit rovnoměrně, text účařím (akceptační list `STAV-kresba-2d.md`) |

RK1 a RK2 počkají na rozpracované session V3 a E4e (jejich soubory se teď nemění). Ostatní etapy jsou
nezávislé a mohou běžet souběžně, každá v jiné oblasti.

## Rozhodl Code (k potvrzení)
- Krok myši na papíře 0,5 mm a v editorech výrobků 1 mm (2.10); v modelu 10 mm platí [R].
- Tab po vyplnění pole pole zamkne (AutoCAD Dynamic Input), dosah přichycení 10 px (AutoCAD).
- Vodítka se ukazují jen u kurzoru, bez „nabírání“ bodu podržením (jednodušší než AutoCAD / Archicad, stejný
  výsledek s přichycením k rohům a položeným bodům).
