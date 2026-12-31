# BIM-light – stav: řezy, pohledy, výškové kóty a záložky pohledů

Rozděleno z `docs/STAV.md` 2026-11-27 (čisté přesunutí, souhlas uživatele, základ 33).

## Hotovo

### Okno řezu a pohledu na společné službě interakce, 2026-12-22 (nálezy 61-1, 61-3; etapa RK3 standardu ručního kreslení)

Okno řezu mělo vlastní obsluhu myši a kláves; teď jde přes `Controller` a společnou tabulku kláves nad plochou
řezu (`interaction/section/surface.ts`: výřez, kurzor, nástroje v rovině řezu). Přesun, Kopie, Pole, 2D kresba
a její úpravy jsou tytéž třídy jako v půdorysu (`tools/commands/space.ts` = rovina zadání). Chování zachytily
testy `apps/web/src/interaction/section/*.test.ts` (ovladač `testing/section-driver.ts`, bez prohlížeče) ještě
před převodem, sjednocené chování drží `unified.test.ts`. Kde se řez lišil od půdorysu:

| Co | Řez před převodem | Půdorys a pravidla | Výsledek |
|---|---|---|---|
| Ctrl + rámeček | přidá | odebere (standard 2.7a) | jako půdorys |
| Vzhled rámečku | jen obrys | výplň a obrys jednou funkcí (2.7a, 2.11) | jako půdorys |
| Esc v nástroji bez rozdělaného kroku | 2D kresba a Spojit zůstaly zapnuté | vrátí Výběr (2.12) | jako půdorys |
| F3 a F8 u přesunu, kopie, pole, trámu, jeho konce a úchopů hran (u nich F3) | nepůsobily (jen u 2D kresby) | platí všude (2.2, 2.10, 2.19) | jako půdorys |
| Klávesy F3–F11, C, Home, Z, šipky, Ctrl+C, Ctrl+G, Alt+G, Ctrl+T, písmena nástrojů | jen M, K, P | jedna tabulka kláves (2.12) | jako půdorys, písmena jen u nástrojů, které řez umí |
| Kopie a pole skupiny | vždy podle výchozí volby jádra | Propojená / Samostatná z panelu (Skupiny 5) | jako půdorys |
| Tracker přesunu, kopie, pole a trámu | jeden řádek textu | pole délka a úhel, aktivní zvýrazněné (2.4) | jako půdorys |
| Zpět během tažení úchopu nebo 2D kresby | tah běžel dál | rozdělaná operace končí (revize 50-2) | jako půdorys |
| Klik do výkresu při otevřené nabídce | nabídka zůstala | nabídka i pole čísla se zavřou | jako půdorys |
| Kolečko | krok 15 % na událost | podle velikosti posunu kolečka | jako půdorys |
| Rámeček a kóty řezu | kóty, popisy a 2D čáry nevybere | vybere vše (kóty 12) | zůstává, ve frontě |
| Shift při psaní čísla (Shift, směr, číslo) | směr zůstal zamčený | půdorys směr po puštění Shiftu ztratil | zamčený v obou |
| C (další kandidát přichycení) | není | přepíná kandidáty | bez účinku: řez nabízí vždy jen nejbližší bod |
| Krok myši 10 mm a rastr (F9) | není | zaokrouhluje volný bod (2.10) | zůstává bez kroku |
| Krok úhlu 15° (F10, dosah 4°) u trámu, jeho konce a 2D kresby | jen přesun, kopie a pole | platí pro všechno kreslení (2.2) | jako půdorys |
| Dvojklik na název podlaží a tažení úrovně při zapnutém nástroji | fungovalo i v Kótě, Přesunu… | úpravy značek dělá Výběr | jen ve Výběru |
| Pravé tlačítko v nástroji Spojit | nabídka prvku | zruší první klik, pak nástroj | jako půdorys |
| Druhý klik do základního bodu (M, K, P) | nic | kopie přesně na originálu, prázdný přesun | nic, opraveno i v půdorysu |
| Tažení vybraného prvku za tělo | jen vybere | posune prvek (2.7) | zůstává, posun nástrojem Přesun |
| Pravé tlačítko na stropu, trámu, střeše | jen vybere | půdorys má nabídku jen u stěny a otvoru | zůstává |

### Okna a dveře v řezu, překlad, 2026-12-07 (etapa 4, katalog okna-dveře 20; scéna `?ukazka=rez-okno-dvere`, Řez A domu)

- **Okno / dveře v řezu napříč stěnou:** díly okna jsou hranoly v (x, z) × hloubka v (`window/prisms.ts` –
  společné pro 3D i řez); řez je protne svislou čarou (`window/section-cut.ts`) a kreslí průřez
  (`section/fill-cut.ts`): rám a sloupek perem řezu, křídlo, sklo, parapety a zábradlí perem pohledu,
  dveřní křídlo a práh perem řezu, vnější parapet s okapničkou. Tři podrobnosti: hrubá = obdélník hloubky
  rámu + osa skla, střední = průřezy dílů + sklo čarou, jemná = zasklení jako balík. Pera a barvy přes
  `resolveGraphics` otvoru, parapety vypíná podprvek stylu `window.sills`.
- **Za rovinou:** líc ostění (otvor se už „neprohlédne“ skrz) a vzdálený bok rámu jako pohledové hrany;
  průřez okna zakrývá to, co je za ním.
- **Překlad** (`window/lintel.ts`): data typu `WindowType.lintel { on, height, bearing, materialId }`, nový typ
  ze šablony 250 / 150 mm, Železobeton; v řezu další vrstva stěny nad nadpražím s hranicí vrstvy a šrafou.
  Příkaz `windowType.update` (`lintel`), dotaz `windowType.list` (`lintel`), kontrola celistvosti zná
  materiál, info box Typ › **Překlad (řez)**.
- `section.elements` vrací `fills` (okna v řezu s díly). Testy `section/fill-cut.test.ts`, `window/lintel.test.ts`,
  AI `scenario-section-windows`, e2e `rez-okna.spec.ts`; nápověda `anotace/okna-v-rezu.md`.

### Řezy dál – kóty terénu, plné praporky, Řez A / B ve 3D, 2026-12-07 (STAV Další krok 1; scény `?ukazka=rezy-praporky`, `?ukazka=rez-3d&3d`)

- **Kóty terénu v řezu:** nový odkaz výškové kóty `{ kind: 'terrainMark', planLevelDimId, which: 'rt' | 'ut' }`
  navázaný na kótu terénu u nároží v půdorysu (kroužek RT / UT). Hodnota i popisek („UT=-0,150“ podle
  `terrainLabels` stylu řezu) jdou za ní; praporek stojí u rohu (uložené `at` = posun od rohu na výkrese),
  plný (ČSN 01 3420). Roh je v řezu vidět v šířce výkresu a v pásmu pohledu (na rovině nebo za ní); rohy
  promítnuté na stejné místo zastoupí bližší (`level-dim/terrain-section.ts`). Smazaná kóta terénu vezme
  praporky s sebou ve všech cestách mazání (`followTerrainLevels` v `commands/follow.ts`). Kontrola
  celistvosti zná nový odkaz. Příkaz `levelDim.terrain` (sectionId, planLevelDimIds, which), roh je i cíl
  nástroje Výšková kóta (`levelDim.targets`), karta kóty ukazuje „upravený / rostlý terén“.
- **Plné praporky:** tlačítko v záhlaví okna řezu (příkaz `style.setLevelMarkFill` stylu řezu, existoval jen
  pro AI); stav vidí AI v `style.dimensionSettings` (`levelMarkFilled`). Od NZ6 položka `levelDim.mark`, volba `filled`.
- **Okótovat…** v záhlaví okna řezu: Terén (RT / UT) a Parapety a nadpraží (`levelDim.openings`).
- **Řez A / Řez B ve 3D:** rozbalovač Řez v liště 3D okna nabízí řezy projektu; příkaz
  `view3d.cutBySection` uloží rovinu z `section.list → cutPlane3d`, kamera se natočí kolmo na řez;
  `view3d.list` má `cutSectionId` (pozná se porovnáním roviny, `view-3d/cut-section.ts`).
- Testy `level-dim/terrain-section.test.ts`, `view-3d/cut-section.test.ts`, AI `scenario-sections-terrain`,
  e2e `rezy-teren-3d.spec.ts`; nápověda `anotace/vyskove-koty.md` (Kóty terénu, Plné praporky),
  `anotace/rez-ve-3d.md`; kóty terénu i v Řezu A ukázkového domu.

### Výšková kóta šipkou s odkazovou čarou, hranice vrstev skladby, 2026-11-30 (pokyn uživatele se vzorem detailu R1; scéna `?ukazka=vyskova-sipka`)

- Nový tvar značky výškové kóty v řezu `marker: 'arrow'` (vedle praporku `flag`): otevřená šipka (dvě čárky
  pod 45°, 1,25 mm papíru) hrotem na hranu, svislá odkazová čára k lomu (`rise`, výchozí 4 mm papíru), vodorovné
  rameno vpravo / vlevo (`side`), hodnota nad ramenem zarovnaná k jeho začátku, vždy se znaménkem. Jedno pero
  a barva z grafiky kót, velikost pevně na papíře (`level-dim/arrow.ts`). Praporek beze změny.
- Kótovat jdou **hranice vrstev skladby** desky a střechy: `ref: { kind: 'layer', elementId, boundary }`
  (shora, 0 = horní líc); u šikmé střechy se výška bere v místě kóty (`level-dim/layers.ts`). Cíle v řezu:
  u desky vnitřní hranice, u řezané střechy všechny (dřív střecha kótovat nešla).
- Příkazy `levelDim.create / update` s `marker`, `rise`, `side`; `levelDim.move` umí tažení ramene (hrot
  stojí). Dotazy `levelDim.list` (marker) a `levelDim.targets` (hranice vrstev). AI scénář
  `scenario-level-arrow`. Sandbox: volba **Tvar v řezu** v nástroji i v kartě kóty, **Strana ramene**,
  tažení ramene. E2E `vyskova-sipka.spec.ts`. Nápověda `anotace/vyskove-koty.md`. Šipka i v `dum` (Řez A).

### Oprava: skryté hrany v pohledu (fasádě), 2026-11-28 (hlášení uživatele se screenshotem; scéna `?ukazka=pohledy`)

- **Pohled byl vidět „skrz stěnu“:** okno ve stěně viděné z boku prořízlo její čelo (obdélníky u nároží)
  a byla vidět tloušťka stěn napojených kolmo k fasádě. Příčina: zakrývání porovnávalo jen nejbližší bod
  prvku – kolmá stěna začíná v líci fasády, takže ji fasáda nezakryla. Nově `section/front.ts`: hloubka
  předního líce svislého prvku (stěna, deska) v každém místě výkresu; bližší líc zakryje, dva prvky v jednom
  líci (napojené stěny) skryjí vnitřní hrany jeden druhému (`occlude.ts`). Otvor se vyřízne jen tam, kde
  prorazí přední líc stěny (`projection.ts`). Platí pro pohled i pro hrany za rovinou řezu; střechy beze
  změny (hloubka nejbližšího bodu). Test `section/hidden-lines.test.ts` (pohledy domu do L).

### Automatické pohledy 1–4, 2026-11-28 (pokyny uživatele se screenshoty Obsahu z Arditu; scéna `?ukazka=pohledy`)

- **Pohledy jsou v projektu samy** (jako Revit, kde jsou v šabloně projektu): 4 pohledy kolem budovy vzniknou
  s první stěnou nebo deskou a po každém příkazu jdou čáry za obálkou budovy (`commands/section/auto.ts`,
  `followElevations` v editoru jako `followSlabs`; jeden krok Zpět). Ručně posunutý pohled (čára změněná
  příkazem) se zamkne (základ 16, `auto.locked`) a přepočet ho nechá být. Smazaný automatický pohled se
  zapamatuje (`elevationsAround.removed`) a sám se nevrátí. Příkaz `elevation.create` je teď „Obnovit
  pohledy kolem budovy“: smazané vrátí, posunuté odemkne, může změnit odstup (`margin`). Dotaz
  `elevation.around` (odstup, smazané, zamčené), `section.list` má `auto` (follow / locked / null).
- **Názvy:** jen světová strana s velkým písmenem (Jižní, Východní, Severní, Západní) – skupina se jmenuje
  Pohledy. Migrace 42 → 43 zkrátí dosavadní výchozí „Pohled jižní“ → „Jižní“, přejmenované nechá, pohledy
  1–4 udělá automatickými, chybějící z 1–4 zapíše jako smazané.
- **Obsah:** pořadí skupin Podlaží, Řezy, Pohledy, 3D, Výkazy (Ardit); u pohledu číslo a název na jednom
  řádku („1  Jižní“, dlouhý název se zkrátí třemi tečkami – dřív se „Pohled východní“ lámal a název byl
  odsazený vpravo kvůli CSS pravidlu druhého prvku). Dvojklik přejmenuje (Enter / Esc), Delete smaže.
  Tlačítko + zmizelo; ⟳ „Obnovit pohledy kolem budovy“ je u Pohledů jen tehdy, když je co obnovit.
- Další pohled: nástroj **Řez** → Geometrická metoda **Pohled** (`section.create` `kind: 'elevation'`,
  rovná čára, další číslo 5, 6…, název podle strany fasády; není automatický).
- Testy: jádro `section/elevation-create.test.ts` (vytvoření, obálka, zámek, smazaný, migrace), AI krok
  v `scenario-sections`, e2e `pohledy.spec.ts`.

### Popis skladby v řezu, i na střeše (2026-11-28) – v `docs/STAV-popis-skladby.md`

### Úchopy v řezu, 2026-11-28 (pokyn uživatele 2026-11-27; scéna `?ukazka=rezy-uchopy`)

- Jádro `section/edge-level.ts`: posun vodorovné hrany prvku na výšku z = volání stávajícího příkazu
  (`wall.setHeight`, `slab.update`, `opening.update`); příkaz `element.setEdgeLevel` (stejný výsledek jako
  tažení, jedno Undo). `section/grips.ts`: úchopy vybraných prvků v řezu a výšky pro přichycení (úrovně
  podlaží, vodorovné hrany ostatních prvků). Dotaz AI `section.grips`. Testy `grips.test.ts`, AI
  `scenario-section-grips.test.ts` (scenario-sections.test.ts je u limitu velikosti).
- Sandbox `ui/section/section-grips.ts`: vybraná stěna, deska a otvor mají modré trojúhelníky na horní
  a spodní hraně; tažení nebo klik + klik posune jen uchopenou hranu, náhled z příkazu (preview), přichytí se
  k úrovni / hraně (čárkovaná čára, Alt vypne), tracker u kurzoru (Výška, Spodek, Horní / Spodní líc,
  Parapet, Výška otvoru) – číslo jde napsat, Enter potvrdí, Esc zruší. Ctrl+Z / Ctrl+Y fungují i v okně řezu.
- E2E `rezy-uchopy.spec.ts` (vršek stěny tažením i číslem, Esc, Undo; parapet okna).

### Starší kroky z 2026-11-27 – v `docs/STAV-rezy-archiv.md`

## Rozhodl Code (k potvrzení)

- **Okno řezu na společné službě (2026-12-22, RK3):** (1) Kde pravidla interakce nebo standard kreslení chování
  určují, řídí se řez jimi (tabulka nahoře); kde ne, zůstalo, jak bylo. (2) Nástroj, který řez neumí (Stěna,
  Deska…), se v něm chová jako Výběr a jeho písmeno v řezu nic nezapne. (3) Vložit (Ctrl+V, Ctrl+D) a Měřítko
  jdou jen v půdorysu, řez to řekne hláškou. (4) Radiální pole je v řezu lineární (otáčí se v půdorysu).
  (5) Šipky posouvají výběr po čáře řezu a svisle. (6) Směr zamčený Shiftem drží i při psaní čísla, v řezu
  i v půdorysu.

- **Okna v řezu (2026-12-07, Revit / Archicad, formulář okna-dveře sloupec řez):** (1) Okno se řeže jen řezem
  napříč stěnou (úhel řezu se stěnou nad 60°); řez podél stěny okno neřeže a ukáže ho pohledem. (2) Šikmý řez
  bere polohu x každého dílu ve středu jeho hloubky. (3) Křídlo, sklo, parapety a zábradlí perem pohledu
  (formulář: střední „obrys tence“), rám, sloupek, dveřní křídlo a práh perem řezu otvoru. (4) Okapnička
  30 mm svisle dolů na přední hraně vnějšího parapetu. (5) Za rovinou se kreslí líc ostění místo průhledu
  otvorem (Revit). (6) Překlad: nový typ ze šablony ho má zapnutý (250 mm, uložení 150, Železobeton projektu,
  jinak materiál jádra stěny); typ bez údaje (starší projekt) překlad nemá – bez migrace. Překlad zabírá
  tloušťku nosného jádra, ne zateplení ani omítky, a kreslí se jako další vrstva stěny (hranice vrstvy).
  Vše nastavitelné v typu okna.

- **Řezy dál (2026-12-07, standard Revit / Archicad):** (1) Terén v modelu stále není, proto kóta terénu
  v řezu bere výšku z kóty terénu u nároží v půdorysu (asociativně, jako Revit Spot Elevation na toposurface)
  – ne nové číslo; ruční `ref: terrain` zůstal. (2) UT nad čarou, RT pod ní (nepřekryjí se ani při stejné
  výšce); co se vkládá, říká `terrainLabels.show` stylu řezu. (3) Praporek terénu od rohu ven od budovy:
  vpravo 6 mm papíru, vlevo 18 + 6 mm (za značkami úrovní podlaží, jinak se texty překrývaly) – poloha se
  uloží v mm výkresu, změna měřítka ji nepřepočítá (jako ostatní praporky); jde táhnout. (4) Viditelnost rohu:
  v šířce výkresu, od roviny řezu (1 mm tolerance) do hloubky pohledu; zakrytí stěnou se nezkoumá (u pohledu
  rozhodne „bližší roh“). (5) Plné praporky jsou vlastnost stylu (ne kóty) – tlačítko je v záhlaví okna řezu,
  protože tam je styl řezu vidět; v okně Nastavení kót (styl půdorysu) není. (6) Řez ve 3D = jednorázové
  převzetí roviny (Revit Orient to View), ne trvalá vazba: posunutý řez 3D nepřesune, rozbalovač pak ukáže
  ruční rovinu. Zalomený řez = rovina prvního úseku. Hloubka pohledu řezu se ve 3D neuplatní (zatím jen rovina,
  ne kvádr). Pohledy (fasády) v rozbalovači nejsou. Kamera po volbě řezu vodorovně kolmo na řez (bez náklonu).

- **Výšková kóta šipkou (2026-11-30, vzor uživatele) – potvrzeno uživatelem 2026-12-01 („výšková kóta je ok“):** text ČSN 01 3420 ani ČSN 01 3495 není volně
  k dispozici (ověřeno vyhledáním; učební texty FAST VUT o tvaru značky nic neříkají), takže tvar podle
  **vzoru uživatele**; ze znalosti norem: ČSN 01 3420 předepisuje v řezech praporek (proto zůstal výchozí),
  šipka s odkazovou čarou a hodnotou nad ramenem je obvyklá v detailech (obdoba ISO 7519 – úroveň
  v řezu šipkou na čáru) – kde se liší, platí vzor. Rozhodl Code: tvar je vlastnost kóty (Revit: typ Spot
  Elevation, Archicad: tvar značky u kóty), **ne stylu** – výchozí zůstává praporek ve všech stylech, nástroj si
  pamatuje poslední volbu „Tvar v řezu“. Pole `marker / rise / side` jsou nepovinná: stará kóta bez nich =
  praporek, **bez migrace** SCHEMA_VERSION. Šipka 0,5 × `paperSizes.levelMark`, lom 4 mm, rameno = odhad
  šířky textu + 2 mezery, text 0,4 výšky písma nad ramenem. Tažení: hrot stojí, svisle lom (min. 2 mm),
  strana podle polohy myši vůči hrotu, myš pod hranou = šipka zespodu (text dál nad ramenem). Polohu hrotu
  po hraně mění jen příkaz (`levelDim.move` s `at`). Hranice vrstev: deska jen vnitřní (líce jsou hrany
  prvku), střecha všechny, kótuje se jen řezaná střecha (ne v pohledu); klik do plochy střechy = bližší líc.
  Hranice vrstev stěn (svislé) nekótujeme – výšková kóta je jen na vodorovné hrany.
- **Automatické pohledy (2026-11-28):** obálka pro čáry pohledů se počítá z os stěn rozšířených o tloušťku
  (bez výpočtu napojení, aby přepočet po každém příkazu byl levný) – čára je od fasády 3000 mm ± tloušťka
  stěny. Automatický pohled se pozná podle `auto` v datech (ne podle čísla). Ruční ⟳ zůstal jen jako
  „obnovit“ (smazané / posunuté), jinak není potřeba. Pohledy se v půdorysu dál nekreslí (české výkresy),
  posunout je jde jen příkazem `section.move` (AI) – značka pohledu v půdorysu podle screenshotu Arditu
  zůstává otevřená. Smazat pohled jde v Obsahu klávesou Delete (Revit: Delete v Project Browseru).
  Přepočet přejmenuje i výchozí název po otočení severu; ručně přejmenovaný zůstane.
- **Popis skladby** – v `docs/STAV-popis-skladby.md`.

- **Úchopy v řezu (bez screenshotu Arditu – standard Revitu / Archicadu):** **Potvrzeno uživatelem 2026-11-28.**  vršek stěny vázaný
  na podlaží nebo desku si vazbu nechá, změní se odsazení vršku (Revit Top Offset); nespojená stěna změní
  výšku. Spodek stěny = odsazení spodku, vršek stojí. Deska: tloušťku dává typ (skladba), proto horní
  i spodní úchop posune celou desku (horní líc nad podlažím, Revit Height Offset From Level); tloušťka se
  mění v editoru typů. Otvor: spodní úchop = parapet a nadpraží stojí (výška se dopočte), horní = výška.
  Tracker ukazuje: Výška stěny (od spodku, jak ho kreslí řez – i s prodloužením k nosné desce), Spodek
  (odsazení od podlaží), Horní / Spodní líc desky (od podlaží), Parapet, Výška otvoru. Úchopy jsou jen
  u výšek (vodorovné hrany); délka stěny a šířka otvoru se v řezu netáhnou (to je v půdorysu). Úchopy se
  ukazují do 30 vybraných prvků; tažení mění vždy jen uchopený prvek. Tvar úchopu = vlastní trojúhelník
  (Revit má modré šipky, Archicad čtverečky) – podle screenshotu Arditu lze upravit.

- **Barva fáze v řezu:** **Potvrzeno uživatelem 2026-11-28.** (standard ponechat) pohledové plochy v řezu a pohledu dostanou barvu povrchu z funkce
  grafiky (stejná jako ve 3D, bourání žlutě 50 %); řezané konstrukce mají dál výplň řezu z grafiky.
- **Fáze a napojení:** **Potvrzeno uživatelem 2026-11-28.**  zbouraný a nový prvek se nenapojují ani deska × stěna (Revit / Archicad
  nespojují bourání s novým); stávající se napojuje s oběma. Spodní lišta (Fáze) řídí aktivní okno, 3D má
  i dál vlastní fázi v záhlaví (je to totéž nastavení). Strop nad 1.NP v ukázce je „stávající“.
- **Stěna na nosné desce:** **Potvrzeno uživatelem 2026-11-28.**  spodek stěny se počítá, neukládá – stěna na skladbě podlahy
  (nosná deska do 300 mm pod vázaným spodkem, deska pod osou stěny z obou stran – 2026-12-09) sahá k hornímu líci nosné desky
  (česká praxe; Revit „Připojit spodek“ / základní odsazení −skladba, Archicad spodek k desce). Zvolil jsem
  pravidlo v jádře místo uložené vazby (obdoba D4), aby to platilo hned pro všechny stěny bez úprav dat;
  vypínač u stěny (stěna na podlaze, např. lehká SDK příčka na anhydritu) přijde, až bude potřeba. Hranice
  výškových pásů zůstanou ve stejné výšce, prodlouží se jen spodní pás; parapet se dál měří od čisté
  podlahy. Stěna nad jinou stěnou (2.NP obvodová) sjede jen k jejímu vršku.
  Vršek stěny ve skladbě podlahy nad nosnou deskou (do 300 mm) se zkrátí na horní líc desky, pokud na stěně
  nestojí stěna z patra (pozná se podle uloženého spodku stěny nad ní a půdorysu).
- **Uložení stropu:** vnější strana stěny = strana s vrstvou funkce „izolace“; bez izolace rozhodne, nad
  kterými vrstvami deska z větší části neleží (obě strany zakryté = vnitřní stěna, žádná vnější strana).
  Při stejné prioritě vyhrává deska. Vazba vršku stěny na spodní líc desky (D4) zůstává beze změny – celá
  stěna končí pod deskou (pro příčky); obvodová nosná stěna se nechává do výšky podlaží a deska se do ní
  uloží podle priority (Archicad: stěna k desce + priorita – zateplení přes čelo u vázané stěny zatím ne).
  Půdorys: deska v rovině řezu půdorysu se kreslí dál jen obrysem (uložení v půdorysu zatím ne). Otvor
  v desce u stěny se respektuje (výřez jen tam, kde deska je).

- **Výšková kóta jedním klikem:** volba „S odkazovou čarou“ platí v půdorysu (rámeček); v řezu je praporek
  vždy hrotem na hraně (poloha a „pod hranou“ se mění tažením). Klik do plochy prvku bere bližší z jeho
  horní a spodní hrany; úroveň podlaží jen do 12 px. Výchozí text kóty terénu je šikmo ven podle středu
  obálky modelu (u L-půdorysu může mířit dovnitř – pak ho stačí táhnout).

- **Kóta v řezu:** jen svislé a vodorovné kóty (ne šikmé); vodorovná kótuje okraje prvku tak, jak je řez
  vidí (řezaný prvek má přednost před prvkem v pohledu); řetězová kóta a kóta otvoru v řezu zatím ne.
  Skupina anotací Řezy a pohledy (vidět ve všech stylech). Hodnota v mm bez jednotky jako v půdorysu.

- **Výškové kóty a styly – změněno rozhodnutím uživatele 2026-11-28:** výškové kóty jsou samostatně ve
  Studii i v Projektu **stejně jako délkové kóty**: kóta v půdorysu patří skupině anotací stylu (aktivní
  skupině pohledu), ve kterém vznikla; kóta v řezu patří skupině Řezy a pohledy jako délková kóta v řezu
  (vidět ve všech stylech řezu). Společná skupina „Výškové kóty“ v novém projektu není. Rozhodl Code:
  migrace 45 → 46 přesune kótu v půdorysu ze společné skupiny do skupiny, kterou by dostala nová kóta
  (aktivní / výchozí skupina prvního pohledu jejího podlaží – v ukázkách Studie), kótu v řezu do Řezy
  a pohledy; prázdnou skupinu smaže (s jinými anotacemi ji nechá). Automatické kóty podlaží v řezu beze
  změny. Skupinu jde u kóty změnit příkazem (`planLevelDim.update` / `levelDim.update`, `annotationLayerId`). Trojúhelník praporku zůstal 2,5 mm (spodní mez ČSN 01 3420), text 1,8 mm; Ardit má
  praporek možná menší – lze změnit v `paperSizes.levelMark`. Kóta terénu u úrovní podlaží v řezu se
  automaticky nekreslí (terén není v modelu); jde vložit ručně (`ref: terrain`).

- **Záložky pohledů:** zavření aktivní záložky přepne na sousední vpravo, jinak vlevo (jako prohlížeče
  a Revit); poslední záložka okna se zavřít nedá (okno nesmí být prázdné). Pracovní okno podlaží má
  v záložce název podlaží („1.NP“), uložený pohled svůj název. Lišta záložek je samostatný řádek nad
  záhlavím okna (výběr pohledu, styl, měřítko zůstaly v záhlaví). Výkaz v okně nemá posun a přiblížení.

- **Výšková kóta v půdorysu:** kroužek = kóta terénu u nároží RT / UT (upřesnil uživatel). Na roh stěny se
  naváže, když je bod do 100 mm od rohu líce stěny; smazaná stěna = kóta zůstane na posledním bodě. Kóta
  rámečku odkazuje
  na desku, která byla pod bodem při vložení – posun kóty desku nemění. Rámeček má velikost podle odhadu
  šířky textu (jádro písmo nezná). Bez nové položky velikostí: text = výška popisu, kroužek = `levelMark`.
- **Výškové kóty v řezu:** relativní kóta má prázdný trojúhelník (rozhodl uživatel 2026-11-27, ČSN 01 3420);
  přepínač stylu `style.setLevelMarkFill` (vždy plné jako Ardit) zůstal jen jako volba přes příkaz. Kóta patří řezu (ne podlaží jako kóty
  v půdorysu) – v jiném řezu by měla jinou polohu. Kótovat jde úroveň podlaží a horní / spodní hranu stěny
  nebo desky (hrany vrstev desky, parapety a terén zatím ne). Hrana prvku má při přichycení přednost před
  úrovní podlaží ve stejné výšce. Text praporku je nad trojúhelníkem uprostřed (screenshot Arditu), raménko
  1,6 × výška trojúhelníku na každou stranu. Automatické kóty podlaží zůstávají spočítané (nejsou data).

- **Řez v okně:** styl a měřítko řezu jsou v záhlaví okna řezu (spodní lišta dál patří půdorysu, protože
  nástroje kreslí do půdorysu). Výběr prvků v řezu funguje jako v půdorysu (pokyn uživatele 2026-11-27,
  staré „klik jen aktivuje okno“ zrušeno); kreslicí nástroje dál pracují s půdorysem okna; 2D kresba se v řezu kreslí a patří řezu (2026-12-01, `docs/STAV-kresba-2d.md`).
  Řez otevřený přes 3D okno nahradí 3D okno půdorysem s řezem na stejném místě (stejně jako podlaží).

- **Nástroj Řez (podle Arditu):** **Potvrzeno uživatelem 2026-11-28.**  výchozí hloubka nového řezu je teď **neomezená** (prázdné pole jako
  v Arditu; dřív 15 m) a výchozí vrstva značky je nová skupina anotací „Řezy a pohledy“ (dřív „Kresba 2D“).
  Strana pohledu třetím klikem (Archicad; Revit dává směr hned a otáčí se šipkami – to umí „Otočit směr“).
  Zalomení jen kolmá, první a poslední úsek řeže (Revit); hloubka se měří od roviny každého úseku.
  Vzdálená oblast = celý prvek, jehož nejbližší bod je dál než hranice (Archicad dělí i prvek); grafika
  tenké pero + šedá z nastavení zobrazení, přebije styl i pravidla, přepis prvku ji může změnit. Styl
  řezu přebije hloubku a vzdálenou oblast instance (pole jsou pak jen ke čtení); smazaný styl nechá
  hodnoty v řezech. Ardit „Styl“ chápu jako pojmenovanou předvolbu řezu (ne styl zobrazení). Metoda
  vybraného řezu je jen ke čtení (změna rovný ↔ zalomený = nový řez). Dvojklik se pozná podle času dvou
  stisků (400 ms). Vrstva nabízí jen skupiny anotací (značka je anotace, základ 28).
- **Řezy a pohledy:** řez i pohled jsou jeden druh dat (`kind`), jako Revit Section / Elevation. Směr pohledu
  = doleva / doprava od čáry start → end (výchozí doleva); na výkrese je vpravo pravá ruka pozorovatele.
  Hloubka pohledu bez omezení (viz Nástroj Řez); výchozí styl = styl prvního půdorysu, měřítko 1:100.
  Šířka výkresu = délka čáry (Revit ořízne pohled šířkou čáry). Vícepásové typy stěn se v řezu kreslí
  celou výškou podle vrstev pásu v rovině řezu (jako 3D). Pohledové hrany: obrys části prvku v pásmu pohledu
  (stěna = šířka × výška minus otvory, deska = šířka × tloušťka), zakrytí podle nejbližšího bodu prvku;
  hrany splývající s hranou bližšího prvku zůstanou. Deska v řezu má šrafu materiálu (výchozí grafika
  kategorie Desky, migrace ji doplní; půdorys desky šrafu dál nekreslí). Úrovně podlaží: čerchovaná čára,
  název vlevo, výšková kóta vpravo (trojúhelník hrotem na čáře, metry na 3 místa). Značka řezu se kreslí
  v půdorysech podlaží, která řez protíná (bez rozsahu ve všech), ve skupině anotací viditelné ve všech
  stylech (výchozí „Kresba 2D“), aby byla vidět ve Studii i v Projektu (Revit: značka ve všech půdorysech).
  Velikosti značky jsou násobky výšky popisu (bez nové položky velikostí na papíře). Pohledy (fasády)
  značku v půdorysu nemají (české výkresy je nekreslí). Názvy pohledů podle strany, kam fasáda hledí
  (Pohled jižní…), označení 1–4. Okno řezu je zatím dialog nad výkresem jako okno výkazu.

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. **Pohled na fasádu má neprůhledné sklo** – interiér se skrz okna nekreslí (Archicad výchozí, česká praxe pohledů).
   V řezu zůstává průhledné (DP-15).
2. Pohled na střechu má čáru okapu pod krytinou; pás pod ní je čelo krokví nebo okapní prkno. Přeruší ji vikýř (DP-15).
3. Štít zčásti za rovinou řezu se promítne jen výškou, jakou má za ní, a střecha ho zakryje podle hloubky v daném
   bodě (DP-12).
4. Výšková kóta v půdorysu bere desku jen pod rovinou řezu pohledu (výchozí 1 000 mm nad podlahou), podhled nad ní ne (DP-13).
5. Střecha zakryje stěnu, trám, šrafu i barvu jen tam, kde je v daném bodě opravdu blíž: krokve pod krytinou nejsou
   vidět, čelo vikýře má obrys a v řezu je pod střechou vidět koruna zdi (DP-18).

## Rozhodl Code (nálezy z praxe 2026-12-30, k potvrzení)

1. **Místní úpravy se pamatují u stylu** (`localByStyle`, `view/by-style.ts`; schváleno 2026-12-31) u půdorysu, řezu,
   3D pohledu a pohledu místnosti. Přepnutí stylu úpravy odloží, návrat je vrátí (program je vyjmenuje), „Vrátit styl“
   smaže jen ty u aktivního stylu. Rozhodl Code: kombinace vrstev, skupina anotací a filtr rekonstrukce se k stylu
   nepamatují (kombinace je na stylech nezávislá); zamčený pohled je vrátí až po odemčení; smazání stylu nebo pravidla
   je odebere i z odložených; kopie pohledu a „Načíst nastavení okna“ je berou s sebou, převzetí nastavení mezi projekty ne.
2. **Pravidla grafiky** (`view.setRules`) platí i v řezu, pohledu na fasádu a ve 3D. `rule.delete` smaže pravidlo
   všude, kde se používá; pravidlo filtru rekonstrukce smazat nejde.
