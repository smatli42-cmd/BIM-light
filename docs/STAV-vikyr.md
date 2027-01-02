# BIM-light – stav: vikýř

Zadání: `docs/rozhodnuti-prvky-stavby.md` sekce 15 (Otvory ve střeše, Vikýře) a plán „Hned po krovu – vikýř“
v `docs/STAV-krov.md`. Pokyn uživatele 2026-11-30: „Ano, vikýř“ – jeho první projekt je půdní vestavba se
zachovaným krovem (stojatá stolice), nová střecha a **pultový vikýř s francouzskými okny**.

## Průzkum (2026-11-30)

- **Revit:** vikýř se staví z dílů – střecha vikýře (Roof by Extrusion), stěny čela a bočnic s *Attach Top* ke
  střeše vikýře a *Attach Base* k hlavní střeše, *Join/Unjoin Roof* napojí střechu vikýře na hlavní střechu,
  nástroj *Dormer Opening* vyřízne otvor do hlavní střechy (svisle podle obrysu dílů). Každý díl je samostatný
  prvek (výkaz stěn, střech). Okno je běžné okno ve stěně čela.
- **Archicad:** knihovní prvek *Dormer* (typy sedlový, valbový, pultový, volské oko…) s parametry šířka, výška
  čela, sklon a přesahy střechy, okno; nebo vikýř z nástrojů Stěna + Střecha s oříznutím ke střeše (SEO, *Trim
  to Roof*). Pultový vikýř = střecha s jedním sklonem, boky a záda jako štít.
- **Česká praxe kreslení:** v půdorysu podkroví se čelo a bočnice kreslí řezem, pokud je rovina řezu protne,
  jinak čárkovaně (nad rovinou řezu); obrys otvoru v hlavní střeše čárkovaně. V řezu vikýř řezem – čelo s oknem,
  střecha vikýře, otvor v hlavní střeše, výměny. V pohledu čelo s okny, bočnice jako trojúhelníky na střeše,
  napojení na hlavní střechu oplechováním (úžlabí / lemování).
- **Konstrukce:** krokve v místě otvoru se přeruší a uloží na **výměny** (dolní u čela, horní u úžlabí), výměny
  nesou krajní (často zdvojené) krokve vedle otvoru; bočnice stojí na krajních krokvích, čelo na dolní výměně,
  krokve vikýře na pozednici čela a na horní výměně / krokvích hlavní střechy. Francouzské okno do podlahy
  znamená čelo v líci fasády (přeruší okap a nadezdívku), jinak je parapet nad krytinou hlavní střechy.

## Hotovo

### Nadezdívka pod rohem čela a boční zdi (nález 2027-01-01, opraveno 2027-01-01)

- U čela v líci fasády býval pod šikminou od podlahy trojúhelníkový výřez, protože boční zeď začíná až na střeše. Čelo teď
  pod ní končí rovně u nadezdívky, nad ní zůstává spojené s boční zdí. Boční zeď má v tloušťce čela vodorovný spodek.
- Omítka v ostění přerušené nadezdívky tam není, zdi na sebe dosedají. Platí i pro odpojený vikýř, čelo na střeše se
  nemění. Jen výpočet (`wall-roof/corner-foot.ts`, `reveal/filled.ts`), hlídá `dormer/corner-foot.test.ts`.

### Podhled pod boční zdí vikýře (bod 5 nálezů ze skutečného projektu, 2027-01-01, potvrzeno uživatelem 1. 1. 2027) – scéna `?ukazka=podhled-bok-vikyre`

- U vikýře v líci fasády jde obložení šikminy, rovný strop s vatou i kaslík na trám pod boční zdí dál až k jejímu vnitřnímu
  líci a zeď začíná nad nimi. Platí i pro odpojený vikýř: pozná se podle zdi uložené na spodním líci střechy
  (`roof/cheek-strips.ts`, `wall-roof/cheek-base.ts`). Formát dat se nemění. Hlídá `dormer/cheek-lining.test.ts`.
- Dodělky ze zkoušky vydání 6: obložení pod zdí končí v otvoru svého vikýře (dřív šlo za hřeben a viselo v protějším), pata zdi
  a konec obložení jsou v pohledu jedna plocha bez čáry, Kontrola nehlásí trám zakrytý kaslíkem v rohu do L ani trám, který
  u hrany podhledu jen končí (`beam-box/protrude-corner.test.ts`).
  Čára mizí jen u paty a jen vůči střeše pod zdí; horní a svislé hrany zdi zůstávají (`section/occlude-lined.test.ts`).
- Volný konec čela u pozednice (nález z vydání 6): obklad nebo omítka zahnutá přes čelo zdi jde až pod střechu a zakryje výplň i konec
  pozednice. Pozednice vytažená skrz obklad má v něm otvor jen ve svém průřezu (`wall-roof/plate-cap.test.ts`).
- Složit zpět na vikýř říká, co nesedí (nález z vydání 6): chybějící stěnu, která na místě stojí, ale není připojená nebo je moc
  daleko, a u dílů míru v modelu, spočítanou a rozdíl. Šířku, která v modelu stojí, odmítne tehdy, když je střecha vikýře
  nakreslená kratší, než vychází ze sklonu a výšky – spočítaná by přešla přes nároží (`dormer/compose-why.test.ts`).

### Složit zpět na vikýř (docs/navrh-podkrovi-detaily.md 4, 2027-01-01) – scéna `?ukazka=slozit-vikyr`

- Vyber kterýkoli díl odpojeného vikýře → *Složit zpět na vikýř* (`dormer.compose`). Díly se poznají podle tvaru
  (`dormer/recognize.ts`), míry se přečtou z nich (`dormer/measure.ts`), v souboru není nic nového. Jiný díl zůstane se
  zámkem, chybějící program pojmenuje a nic nezmění. Hlídá `dormer/compose.test.ts`, AI `ai/scenario-slozit-vikyr.test.ts`.

### Složit zpět na vikýř s odchylkami (přání z praxe, 2027-01-02) – scéna `?ukazka=slozit-odchylky`

Uživatel schválil 2. 1. 2027, zapnuto natrvalo.

- Nesedí-li díly, okno ukáže díl, dnešní míru, míru podle vikýře a rozdíl; složí se až tlačítkem. AI: první volání `dormer.compose`
  vrátí seznam (podrobně dotaz `dormer.composePlan`), druhé s `confirm: true` složí. Formát dat se nemění. `dormer/deviations.ts`,
  `dormer/own-roof.ts`, hlídá `dormer/deviations.test.ts` a `ai/scenario-slozit-vikyr.test.ts`.

### Rovný podhled vikýře (docs/navrh-podkrovi-detaily.md 4, 2027-01-01) – scéna `?ukazka=podhled-vikyre`

- Vikýř › *Rovný podhled* (výchozí vypnuto) a *Světlá výška* (2 500). Podhled je díl vikýře, ale zároveň běžný podhled:
  řez, 3D, výkaz, IFC i světlá výška místnosti ho čtou stejně. Vzadu končí u šikminy, čelem, nebo na stejně vysokém
  podhledu místnosti. Program píše hloubku, čelo a nejvyšší možnou výšku, vyšší odmítne.
- Hlídá `dormer/flat-ceiling.test.ts`, AI `ai/scenario-podhled-vikyre.test.ts`.

### Okap vikýře „Dutý bedněný“ (docs/navrh-podkrovi-detaily.md 3, 2027-01-01) – scéna `?ukazka=okap-vikyre`

- Vikýř › *Okap*: *Jako typ střechy* (výchozí) nebo *Dutý bedněný* s *Výškou čela okapu* (300), tloušťkou prken (20)
  a materiálem. Spodek podhledu a nejmenší výšku čela program počítá a píše. Totéž v typu střechy: dlaždice podbití
  okapu *Dutý bedněný*. Nižší čelo, než dovolí střecha, odmítne; podhled pod horní hranou okna ohlásí.
- V dutině nejsou krokve ani zateplení, podhled i čelo jdou i po bocích vikýře ve sklonu. Stejně v řezu, pohledu,
  3D, výkazu střech, krovu a IFC. Hlídá `dormer/hollow-eave.test.ts`, AI `ai/scenario-okap-vikyre.test.ts`.
- **Vodorovné podbití okapu nově končí na vnějším líci zateplení (bod 5), bez přepínače.** Týká se střech, jejichž typ
  má podbití okapu *Vodorovně* a stěna má zateplení vně nosné části; výměra podbití je tam o pruh zateplení menší.
  Vikýře a ostatní střechy se nemění.

### Vikýř přes celou délku budovy (nález z praxe 2026-12-28) – scéna `?ukazka=vikyr-siroky`

- Mez šířky 12 m → **60 m**, okna v čele nejvýš 6 → **40**; skutečnou šířku hlídá rovina hlavní střechy.
- Hláška u nároží řekne největší šířku na tom místě; boční přesah přes nároží jen upozorní (`dormer/side-room.ts`).
- Ověřeno na valbě 28,6 × 19 m, 22°, vikýř 19 310 mm, 3°, čelo v líci fasády: půdorys, řezy, 3D, otvor, výkaz
  stěn, krov s výměnami; sedlová střecha s vikýřem 24 m (`ai/scenario-vikyr-siroky.test.ts`, e2e `vikyr.spec.ts`).
- **Neřešeno:** Výkaz střech plochu hlavní střechy o otvor pod vikýřem nezmenšuje a Klempířské prvky počítají
  okap i v přerušeném úseku (platí pro každý otvor a vikýř, ne jen široký).

### Vikýř na hřeben bez otvoru u hřebene – střecha vikýře jako druhá rovina téže střechy (připomínka uživatele 2026-12-01) – scéna `?ukazka=vikyr-strecha`

Uživatel: „měl by navazovat, jako kdyby to byla normální střecha, jenom s jiným sklonem. Tady totiž vlastně
nebude žádný otvor ve střeše.“ Test `dormer/roof-ridge.test.ts` (klín hlavní střechy pod vikýřem u hřebene,
pokos vrstev s protější rovinou) bez opravy padá.

- **Na hřeben bez posunu** (`roofTo: 'ridge'`, Pod hřebenem o 0): střecha vikýře sahá k hřebeni a se
  stejnou vrstvou protější roviny se spojí pokosem jako hřeben sedlové střechy (`joinRoof.under`,
  `roof/join-ridge.ts`); protější rovina se v šířce vikýře spočítá znovu s hranicí na ploše vikýře.
- **Otvor** v rovině pod vikýřem sahá od čela až k hřebeni – u hřebene žádná svislá hrana ani klín.
- **Pod hřebenem o > 0** zůstává zlom v ploše hlavní střechy (níže, Rozhodl Code 21–22).
- Platí pro 3D, řez, pohled, půdorys a IFC (stejná tělesa `roofSolidsCut`); plocha střechy bez otvoru.

### Zlom střechy vikýře a hlavní střechy – vrstvy přecházejí plynule (hlášení uživatele 2026-12-01, obrázek „jak by to mělo vypadat“) – scéna `?ukazka=vikyr-strecha`

Uživatel: „Nemůže pokračovat krytina pod navazující střechou vikýře.“ Test `dormer/roof-join.test.ts` (krytina
a pojistná hydroizolace hlavní střechy pod vikýřem) bez opravy padá.

- **Nastudováno** (rešerše 2026-12-01): napojení pultového vikýře na hlavní střechu je zlom (Baunetz Wissen
  „Schleppdachknick“). Pojistná hydroizolace jde přes zlom vcelku (ohne se, při napojení horní pás přes spodní),
  kontralatě se ve zlomu seříznou na pokos, latě zdvojené těsně nad a pod zlomem, krytina horní plochy přesahuje
  přes krytinu vikýře – u tašek zlomové tašky nebo zlomový plech (Knickblech) pod poslední řadou horní plochy,
  falcovaný plech jde přes zlom vcelku (Quetschfalz). Tepelná izolace mezi krokvemi navazuje v celé tloušťce,
  krokve vikýře leží na horní výměně. Zdroje: baunetzwissen.de/glossar/d/dachknick-227200 (zlom střechy),
  vzorový výkaz Rheinzink „Schleppdachgaube Stehfalzdach“ (falcované pásy přes zlom), heinze.de – doplňkové
  opatření přes zlom do strmější plochy; přednáška ČVUT FA Pozemní stavitelství IV – detaily šikmých střech.
- **Kresba (řez, pohled, 3D, půdorys, IFC – jedna tělesa, `roof/join.ts`, `roof/join-cut.ts`):**
  vrstvy nad nosnou vrstvou se ve zlomu spojí pokosem vrstva na vrstvu (od horního líce nosné vrstvy) –
  krytina, latě a pojistná hydroizolace hlavní střechy končí ve zlomu a přecházejí na vikýř; nosná vrstva
  (krokve s izolací) vikýře leží na nosné vrstvě hlavní střechy (izolace jedna plocha); parozábrana a obklad
  vikýře i nosná vrstva hlavní střechy končí **svislou hranou otvoru** tam, kde spodní líc nosné vrstvy vikýře
  dosedne na horní líc nosné vrstvy hlavní střechy (otvor v hlavní střeše končí tam). Vikýř na hřeben se navíc
  ořízne spojnicí rovin hlavní střechy (hřeben, nároží) – nepřeleze na druhou rovinu.

### Oprava vikýře v řezu – střecha vikýře na hřeben, napojení na hlavní střechu, střecha za řezem (hlášení uživatele 2026-12-01) – scéna `?ukazka=vikyr-strecha`

Uživatel: „Zobrazení vikýře v řezu není správné… Udělej nejdříve pouze samotnou střechu a z ní střechu vikýře
s otvorem ve střeše… Tu střechu vikýře chci mít navázanou na hřeben střechy.“ Šipky 1–4 mají každá test
(`dormer/roof-join.test.ts`, bez opravy padají všechny).

- **Střecha vikýře na hřeben** (nové výchozí, `roofTo: 'ridge'`): horní líc střechy vikýře vzadu leží přesně
  na hřebeni hlavní střechy, sklon se spočítá z výšky čela a odstupu (Revit / Archicad vikýř k hřebeni);
  **Pod hřebenem o** (`ridgeDrop`, výchozí 0) ho sníží. *Zadaným sklonem* (`roofTo: 'slope'`) = dosavadní
  chování. Migrace **61 → 62**: staré vikýře dostanou *Zadaným sklonem* (tvar se nezmění). `dormer.list` vrací
  skutečný sklon `slope`.
- **Napojení střechy vikýře na hlavní střechu** (šipky 2, 3; Revit *Join Roof*): nové pole střechy `joinRoof`
  – zadní hrana střechy vikýře končí na horním líci roviny hlavní střechy, každá vrstva se k němu seřízne
  (tělesa `roof/solids.ts`, tedy 3D, řez, půdorys i IFC stejně). Otvor v hlavní střeše končí tam, kde spodní
  líc vikýře dosedne na horní líc hlavní střechy; dál leží vikýř na střeše – žádný klín ani překryv.
- **Střecha za řezem** (šipka 1): řez a pohled promítají celá tělesa vrstev (`roof/projection.ts`), ne jen
  horní líc – rovina viděná z boku (od štítu, okraj otvoru) se dřív nekreslila vůbec a paty krokví pod ní
  „visely“ ve vzduchu.
- **Okap střechy vikýře** (šipka 4): všechny vrstvy končí svislým řezem na přesahu (test hlídá, že nic není
  useknuté). Useknutá stěna čela u šipky 4 je řez rohem čela a bočnice (pokos) – stěny se teď nerozšiřují.
- Scéna `vikyr-strecha`: jen sedlová střecha a dvě střechy vikýře s otvorem (vpředu na hřeben, vzadu sklonem
  15°), bez stěn a krovu (čelo a bočnice smazané). AI scénář `ai/scenario-dormer.test.ts` (na hřeben, pod
  hřebenem, sklonem).

### Etapa 1 návrhu – typ vikýře, skladby, napojené rohy, přerušená nadezdívka, 2026-12-01 (scéna `?ukazka=vikyr-typ`, typ i v `dum`)

Uživatel schválil cestu A z `docs/navrh-vikyre.md` (2026-12-01: „Ano, cesta A“).

- **Typ vikýře** (`dormer/dormer-type.ts`, `model.dormerTypes`, migrace **60 → 61**): tvar (pultový), typ stěny
  čela, typ stěny bočnic, typ střechy vikýře (*Jako hlavní střecha* = bez typu), název, značka V1, V2…, odkaz na
  původ v knihovně (základ 21). Vikýř nese jen `typeId` + rozměry a polohu. Migrace dá každé dvojici „typ stěn +
  typ střechy“ starých vikýřů vlastní typ (díly se nezmění). Výchozí typ **„Pultový – dřevěná rámová stěna“**
  se zkopíruje s prvním vikýřem i s typem stěny **„Rámová stěna vikýře 260“**.
- **Změna typu přestaví všechny vikýře typu** (přepočet není ruční úprava – díly se nezamknou).
- **Rohy čela a bočnic jsou uložená napojení** (`dormer/joins.ts`, ATSTART / ATEND jako běžný roh): referenční
  čáry se potkají ve vnějších rozích, vrstvy v rohu řeší společné napojení podle priorit (stejné skladby =
  pokos vrstva na vrstvu). Smazání vikýře napojení odebere, odpojení je nechá.
- **Přerušení nadezdívky pod čelem v líci fasády** (`dormer/knee-gap.ts`): stěna podlaží, kterou čelo v půdorysu
  překrývá, dostane prázdný otvor v šířce čela přes celou výšku (díl vikýře `kneeGap:<id stěny>`, zámek,
  smazaný se nevrátí). Sleduje posun a šířku vikýře i změnu stěny; zmizí, když čelo není v líci fasády.
  Otvor, který by se do stěny nevešel (okno v nadezdívce), se vynechá – vikýř se kvůli němu neodmítne.
- **Příkazy** `dormerType.create`, `dormerType.update`, `dormerType.duplicate`, `dormerType.delete`; `dormer.create`
  a `dormer.update` mají `typeId`. **Dotaz** `dormerType.list` (skladby, tloušťky, počet vikýřů), `dormer.list`
  navíc `cornerIds` a `kneeGapIds`.
- **Rozhraní:** pole *Typ vikýře* v info boxu nástroje i vybraného vikýře, tlačítko *Upravit typ vikýře…*;
  **Editor typů › Vikýře** (seznam, vrstvy čela / bočnic od vnějšího líce, střecha, Nový, Duplikovat, Smazat
  jen nepoužitý).
- Testy `dormer/dormer-type.test.ts`, AI `ai/scenario-dormer.test.ts` (etapa 1), e2e `vikyr-typ.spec.ts`;
  nápověda `docs/napoveda/prvky/vikyr.md` (Typ vikýře).

### Vikýř – pultový vikýř, otvor ve střeše, výměny v krovu, nástroj a úchyty, 2026-11-30 (scéna `?ukazka=vikyr`, vikýř i v `dum`)

- **Prvek vikýř** (`dormer/`): generátor uložený v modelu (`model.dormers`, migrace **58 → 59**) navázaný na
  okapovou hranu (rovinu) hlavní střechy; nastavení: typ (zatím jen pultový, data připravená pro další),
  **čelo na střeše / v líci fasády**, spodek čela nad podlažím (u fasády), šířka, výška čela, odstup od okapu,
  sklon a přesahy střechy vikýře, typ stěn a typ střechy, poloha středu čela podél okapu.
- **Díly jsou samostatné prvky** se zámkem (základ 16, klíče `front`, `cheekA`, `cheekB`, `roof`, `hole`):
  čelní stěna, dvě bočnice, střecha vikýře (běžná střecha – kreslí se ve všech výstupech a třech podrobnostech
  jako každá střecha), otvor v hlavní střeše. Ručně upravený díl se zamkne, smazaný si vikýř pamatuje; *Vrátit
  generátoru*, *Odpojit* (díly zůstanou jako ruční prvky), *Smazat vikýř*. Smazání hlavní střechy vikýř zruší.
- **Spodek stěny na střeše** (Revit *Attach Base*, `wall.roofBase`, příkaz `wall.attachRoofBase`): spodek
  sleduje horní líc skladby střechy – bočnice je trojúhelník mezi hlavní střechou a střechou vikýře. Půdorys
  (část nad rovinou řezu čárkovaně), řez, pohled, 3D, výkazy i IFC počítají šikmý spodek.
- **Otvor ve střeše** (základ 19, `roof/holes.ts`): stejný prvek jako otvor v desce (SlabOpening) s hostitelem
  střechou, svislý řez obrysem. Vrstvy střechy se kolem otvoru rozdělí na kusy (3D, řez); půdorys střechy kreslí
  obrys otvoru na horním líci (nad rovinou řezu čárkovaně) a průsečík s rovinou řezu v otvoru vynechá.
- **Napojení na hlavní střechu:** střecha vikýře končí svisle tam, kde se potkají spodní líce obou střech
  (schovaná ve skladbě hlavní střechy); otvor v hlavní střeše končí, kde se potkají horní líce (úžlabí).
- **Výměny v krovu** (`roof-frame/trimmers.ts`, „Vytvořit výměny“ v okně krovu – dřív zašedlé): u každého
  otvoru krajní krokve vedle otvoru, krokve v otvoru přerušené na dolní a horní výměně (průřez krokví),
  pozednice přetnutá otvorem (čelo v líci fasády) rozdělená. Výměny a krajní krokve mají stav *nový* i ve
  stávajícím krovu. Střecha vikýře dostane vlastní krov s krokvemi, když ho má hlavní střecha. **Kusovník
  krovu** je počítá (role Výměna, krokve vikýře).
- **Okno v čele:** při vložení okna rovnoměrně po šířce (výchozí jedno; u čela v líci fasády francouzské
  s parapetem 0, jinak dvoukřídlé s parapetem nad krytinou); okno je běžná výplň otvoru v čele (info box okna).
  Při změně šířky se okna rozloží poměrně.
- **Nástroj Vikýř** (paleta vlevo, ikona vikýře): náhled celého vikýře pod kurzorem, klik do roviny střechy
  = střed čela; info box nástroje s poli z popisu parametrů jádra (základ 15), počtem oken a šablonou.
  **Info box vybraného dílu** → sekce *Vikýř* (všechna pole, poloha, spočítané výšky, zámky, tlačítka).
  **Úchyty v půdorysu:** střed čela posune vikýř, konce čela mění šířku (pohne se uchopený konec, základ 25).
- **Příkazy** `dormer.create`, `dormer.update`, `dormer.delete`, `dormer.detach`, `dormer.restore`,
  `wall.attachRoofBase`; **dotaz** `dormer.list` (díly, zámky, okna, výšky spodku čela a krokví nad čelem, hloubka).
- **Kontrola stěn** nehlásí nenapojené konce stěn, které se výškově nepotkají (stěna vikýře nad obvodovou
  zdí), ani mezi díly jednoho vikýře.
- Testy `dormer/dormer.test.ts`, `roof/holes.test.ts`, `samples/krov-sample.test.ts`, AI
  `ai/scenario-dormer.test.ts`, e2e `vikyr.spec.ts`; nápověda `docs/napoveda/prvky/vikyr.md`.

## Rozhodl Code (k potvrzení)

1. **Vikýř = generátor dílů** (Revit: díly; rozhodnutí 15: „každá část je samostatný BIM prvek“), ne jeden
   prvek s vlastní kresbou. Díly se kreslí stávajícími generátory stěn a střech (tři podrobnosti, styly, IFC).
2. **Výška čela** = od spodku čela (horní líc hlavní střechy na vnějším líci čela; u čela v líci fasády spodek
   stěny) ke **spodnímu líci krokví vikýře** (referenční čára střechy vikýře) na vnějším líci čela.
3. **Odstup od okapu** se měří vodorovně od referenční čáry okapu hlavní střechy (líc zdi) k vnějšímu líci čela.
4. **Čelo na střeše:** čelo i bočnice stojí na horním líci skladby hlavní střechy (krytina se k nim lemuje),
   otvor je mezi vnitřními líci stěn. **Čelo v líci fasády:** čelo stojí rovně (spodek nad podlažím, výchozí 0),
   otvor zasahuje přes celou šířku vikýře i přes okap, bočnice sahají na spodní líc hlavní střechy. Nadezdívku
   pod čelem si uživatel přeruší sám (stěnu vikýř nemění).
5. **Napojení střechy vikýře** na hlavní střechu je zjednodušené (Revit *Join Roof* přesně ořízne): střecha
   vikýře končí svisle v místě, kde se potkají spodní líce, otvor v hlavní střeše končí, kde se potkají horní
   líce. Při různé tloušťce skladeb je mezi nimi malý klín, kde se obě skladby v řezu překrývají.
6. **Stěny vikýře** mají typ „Stěna vikýře 200“ (dřevo 25 + minerální vata 160 + sádrokarton 12,5; vrstvy od
   vnějšího líce) – do projektu se zkopíruje při prvním vikýři (výchozí knihovna typů se neměnila, aby se
   neposunula id). Střecha vikýře má výchozí typ hlavní střechy.
7. **Styk čela a bočnic** je na tupo (bočnice od vnitřního líce čela) bez uloženého napojení stěn.
8. **Výměny** mají průřez krokví; krajní krokve vedle otvoru jsou jednoduché (ne zdvojené). Výměny se
   generují u každého otvoru ve střeše (i komín, prostup), ve stávajícím krovu jako nové prvky. Migrace zapnula
   „Vytvořit výměny“ ve všech krovech (dřív bez účinku – otvory ve střeše nebyly).
9. **Krov vikýře:** jen krokve (bez pozednice, vaznic a kleštin), rozteč a průřez z hlavní střechy.
10. **Výchozí hodnoty:** šířka 2600, výška čela 1800, odstup od okapu z kliku (u fasády 0), sklon 15°, přesah
    nad čelem 400, po stranách 250; okno u fasády francouzské (parapet 0), jinak dvoukřídlé (parapet nad
    krytinou na vnitřním líci čela + 50).
11. **Úchyty:** jen v půdorysu (střed čela a konce čela); výška čela a sklon se mění v info boxu.

## Rozhodl Code – etapa 1 (k potvrzení, otázky 2–5 návrhu; výchozí řešení podle koordinátora 2026-12-01)

12. **Otázka 2 – nosná konstrukce čela a bočnic** zatím jen jako vrstva skladby rámové stěny (KVH 60/160
    s minerální vatou = vrstva *Minerální vata* 160), ne jako trámy v kusovníku. Rozhodne se v etapě 2.
13. **Otázka 3 – nadezdívka pod čelem v líci fasády se přeruší automaticky** prázdným otvorem (jeden mechanismus
    otvoru v hostiteli, Revit *Wall Opening*); stěnu uživatele generátor nedělí ani nemaže. Výška otvoru = výška
    stěny podle vazby výšky (u nadezdívky s vrškem ke střeše zůstane nad ní klín pod šikmou střechou – viz
    Otevřené). Nahrazuje větu „nadezdívku si uživatel přeruší sám“ v bodě 4.
14. **Otázka 4 – výchozí typ „Pultový – dřevěná rámová stěna“**: čelo i bočnice „Rámová stěna vikýře 260“, vrstvy
    zvenku (typ je má od 2026-12-23 zapsané zevnitř ven jako ostatní stěny) omítka 10, EPS 60 (omítka na izolantu), OSB 15 (materiál *Dřevo*), KVH 60/160 + minerální
    vata 160, parozábrana 1, sádrokarton 12,5 – jen materiály z knihovny. Střecha vikýře *Jako hlavní střecha*.
    Nahrazuje bod 6 („Stěna vikýře 200“ zůstává ve starších projektech).
15. **Otázka 5 – pořadí tvarů:** sedlový, potom valbový; volské oko odloženo.
16. **Typ vs. instance:** v typu tvar a skladby (Revit typy dílů, Archicad Dormer); rozměry, poloha, čelo
    na střeše / v líci fasády a okna zůstávají u vikýře. Prázdný seznam typů = výchozí typ vznikne s prvním vikýřem
    (nový projekt nemá typ vikýře, aby se neposunula id).
17. **Rohy čela a bočnic** (nahrazuje bod 7): uložené napojení se doplní při každém přepočtu, když chybí; kdo
    nechce spoj vrstev, nastaví styl rohu *Nespojovat* (zrušené napojení generátor obnoví).

## Rozhodl Code – oprava v řezu (k potvrzení, 2026-12-01)

18. **Výchozí střecha vikýře na hřeben**, sklon se dopočítá; zadaný sklon jen u volby *Zadaným sklonem*. Ukázkový
    dům má *Zadaným sklonem* (valbová rovina s krátkým hřebenem, nízký vikýř 8°), scéna `vikyr` oba vikýře na
    hřeben (přední s čelem v líci fasády má sklon asi 30°).
19. **Napojení na hlavní střechu = seříznutí vrstev horním lícem hlavní střechy** (Revit Join Roof); hlavní
    střecha pod koncem vikýře zůstává (otvor jen do místa, kde spodní líc vikýře dosedne). Oplechování
    a úžlabí jako prvky stále chybí.
20. **Střecha za řezem jako průmět těles:** zakrývá i to, co leží ve skladbě střechy – v řezu krovem
    (`krov-vazby`, Řez V1) se krokve uvnitř skladby za řezem už nekreslí (délka pohledových hran krovu 322 →
    133 m); sloupky, kleštiny, vaznice a vzpěry pod střechou zůstávají vidět.

21. **Zlom = pokos vrstev nad nosnou vrstvou** (spárované od horního líce nosné vrstvy; při jiné skladbě
    vikýře se krytina potká jen přibližně), **nosná na nosné**, svislá hrana otvoru na horní výměně. Zlomový
    plech, zlomové tašky a zdvojené latě se nekreslí (jsou pod rozlišením skladby) – přijdou s oplechováním.
22. **Boky střechy vikýře** (boční přesahy): hlavní střecha pod přesahem zůstává celá až ke svislé hraně
    otvoru, dál se její horní vrstvy v šířce střechy vikýře i s přesahy seříznou pokosem. Mezi koncem bočnice
    a svislou hranou otvoru se spodní vrstvy přesahu vikýře a horní vrstvy hlavní střechy krátce překrývají
    (ve 3D u boku, v řezu středem vikýře ne) – vyřeší lemování boku vikýře.
23. **Vikýř na hřeben = hřeben, ne zlom** (jen při posunu pod hřeben 0; s posunem zlom): vrstvy párované od
    horního líce (krytina na krytinu), pokos přes všechny vrstvy jako u hřebene běžné sedlové střechy.
    Pruhy roviny pod vikýřem pod bočnicemi a bočními přesahy zůstávají jen pod spodním lícem střechy vikýře
    (úžlabí u boku vikýře přijde s lemováním); otvory komínů v protější rovině se v pásu vikýře zachovají.
24. **„Nastavit výšku podlaží“ u trámu mimo podlaží (2026-12-22)** opravuje chybně založené podlaží, neposouvá
    dům: změní se jen úroveň tohoto podlaží, **všechny jeho konstrukce zůstanou ve skutečné výšce** (stěny, desky,
    střechy, trámy, schodiště, zábradlí, vikýře; vršky „k podlaží“ míří na totéž podlaží) a ostatní podlaží stojí.
    Podlaží s místnostmi, nábytkem, elektrem nebo propojenou skupinou příkaz odmítne (tam je podlaha správně).
    Sloupky a díly krovu, které by generátor na nové podlaze postavil jinak, se zamknou. Vyšlo-li by čelo vikýře víc než 1 m pod novou podlahou, příkaz se odmítne. Příkaz `storey.update`
    s `keepElements`; bez něj jdou prvky s podlažím jako dosud (Revit *Level*, Archicad *Nastavení podlaží*).
25. **Tah za otvor vikýře = posun vikýře** (stejný výsledek jako úchyt ve středu čela), i příkazem
    `slabOpening.move` a `selection.move`; je-li ve výběru i hlavní střecha, jde vikýř s ní.
26. **Odkaz na rovinu střechy po úpravě obrysu** (`roof/rehost.ts`): vikýř, strop, připojená střecha a střešní okno
    drží rovinu podle směru a přímky okapu, ne podle čísla hrany. Rozdělený okap: strop dostane obě části, vikýř
    tu, na které stojí. Zmizelá hrana bez náhrady nechá odkaz, jak byl. Posun, otočení
    a zrcadlení střechy vezmou vikýř, okna i napojení s sebou.
27. **Kopie střechy vikýře** není díl vikýře; napojení na hlavní střechu si nechá jen nad toutéž rovinou, při
    společné kopii přejde na kopii hlavní střechy.
28. **Ruční úprava dílu** (zámek) = změna čehokoli kromě vzhledu (přepis grafiky, plochy, zobrazení v půdorysu).
    Smazání typu stěny s náhradou přepíše i typ vikýře; odkaz z typu vikýře se počítá jako použití typu.
29. **Plocha místnosti pod vikýřem (nález z praxe 2026-12-28):** stěna se spodkem výš než 300 mm nad podlahou
    místnost neohraničuje; se šikmým spodkem jen tam, kde k podlaze dosáhne (`room/hanging.ts`). Světlá výška
    pro hranici 1,30 m a objem se pod vikýřem bere ke střeše vikýře, ne k vyříznuté hlavní střeše.
30. **Výkazy kolem vikýře (nález z praxe 2026-12-28):** výkaz střech počítá rovinu bez svislých otvorů (vikýř,
    komín, prostup); střešní okna plochu dál nezmenšují. Přerušený okap nemá okapnici, žlab, prkno ani podbití,
    stejně ve 3D, řezu a IFC. Povrchy: v otvoru vyplněném jinou stěnou se počítá líc té stěny (čelo vikýře),
    bok vikýře jen vnitřním lícem. Čelo v líci fasády se pod začátkem boků počítá až do kraje, i když
    jeho těleso tam končí zkoseným rohem. Řádek střechy vikýře má ve značce „R1, vikýř V1“ (víc vikýřů téhož
    typu „č. 1, č. 2“, odpojený „vikýř 1“). Ruční výpočet je v `samples/vykazy-vikyr.test.ts`.
31. **Tah za střechu vikýře = posun vikýře (zkušební stavby 3-8, 2026-12-29)** jako u otvoru (bod 25): dřív se posunula
    jen střecha a čelo, okna i otvor zůstaly stát. Zamčená střecha a svislý posun v řezu dál hýbou jen střechou.
32. **Dutý bedněný okap (2027-01-01; potvrdil uživatel 1. 1. 2027):** vršek čela se měří na jeho vnějším líci pod krytinou; tloušťka prken platí pro
    čelo i podhled. Boční prkna jdou ve sklonu a vpředu klesnou na úroveň podhledu okapu. Zvýší-li nejmenší výšku čela
    až pozdější změna (sklon, skladba), čelo se samo zvedne na nejmenší možné. V typu střechy okap nahradí čelní prkno
    okapu a zavře dutinu z boku, štít zůstává podle svého nastavení. Půdorys se nemění. Výkaz má řádek „Čelo okapu,
    rozvinutá šířka N“. Krokve končí svisle na líci stěny. Ukázkový dům ho dostane až po schválení.
33. **Rovný podhled vikýře (2027-01-01; potvrdil uživatel 1. 1. 2027):** hloubka se měří od vnitřního líce čela. Dojde-li k šikmině dřív než na konec
    otvoru, nad zbytkem je zadní čelo a po stranách otvoru trojúhelníkové čelo k šikmině (v půdorysu se nekreslí).
    U čela v líci fasády je otvor ve střeše širší než vnitřek mezi bočnicemi, podhled se za koncem bočnic rozšíří k jeho
    hraně. Nemá-li místnost podhled, použije se PO1. Sníží-li se vikýř později tak, že zadaná výška nevyjde, podhled klesne
    na nejvyšší možnou a program to napíše. Leží-li stejně vysoký podhled místnosti přes celý vikýř, vlastní podhled vikýře
    není potřeba a po smazání toho místnosti se vrátí. Příklad 2 vychází 1 893, návrh má 1 892 (počítal se zaokrouhlenými čísly).
34. **Složit zpět na vikýř (2027-01-01; potvrdil uživatel 1. 1. 2027):** hledá se od střechy vikýře (jeden okap, čtyři hrany, nad otvorem v hlavní
    střeše). Díl ručně posunutý do 300 mm se ještě pozná. Stěna musí držet na střeše vikýře, nebo stát na hlavní (nadezdívka a
    příčka se za díl nevezmou), otvor musí sedět pod střechu vikýře aspoň třetinou plochy. Smazaný výřez nadezdívky se
    znovu nevyřízne. Liší-li se díly mezi sebou, míry se vezmou z těch, které k sobě
    sedí, ostatní se zamknou; liší-li se víc než tři z pěti, složení se odmítne. Typ vikýře je ten z projektu, který sedí
    na nejvíc dílů, jinak vznikne nový. Sklon s dlouhým desetinným číslem se bere jako *Na hřeben*. Míry, které na dílech
    vidět nejsou (výška čela okapu u vikýře bez dutého okapu, světlá výška bez podhledu), se vrátí na výchozí.
35. **Hrany vikýře ve výkazu (2027-01-01, pokyn koordinátora):** závětrná lišta, prkno i žlab jsou jen na volných hranách.
    Zadní hrana napojená na hlavní střechu se nepočítá a boky končí tam, kde se krytina vikýře potká s krytinou hlavní
    střechy. **Délky ve výkazech stávajících vikýřů se tím zmenší.** Boční prkna dutého okapu stejné šířky a materiálu jsou
    jeden řádek (počet = boky, délka = součet).
36. **Dutý okap v typu střechy u nároží a úžlabí (2027-01-01):** nárožní a úžlabní krokev končí na líci fasády jako ostatní
    krokve, dutina je bez dřeva i v rozích.
37. **Složit zpět na vikýř s odchylkami (2027-01-02, k potvrzení):** meze jsou tři. **10 mm** = nepřesnost kreslení, vikýř ji srovná; větší
    posun je záměr a díl zůstane ruční. **300 mm** u zadního konce bočnice, protože je schovaný ve skladbě střechy. **600 mm** = víc než
    obvyklý přesah střechy vikýře; kdo obkreslí střechu až po okap, má stěny právě o přesah od jejího kraje, dál už stojí jiná stěna
    a program složení odmítne. Mez 600 se netýká toho, co jde složit i bez potvrzení (nejvýš tři jiné díly).
    - Střecha vikýře se vztahuje k lícům stěn: obrys a přesahy se přepíšou, tvar zůstane. Čelo v líci fasády proto smí stát až 500 mm před
      okapem (`eaveDistance` od −500, jen příkazem), čelo na střeše ne.
    - Vikýř s ruční střechou, která končí dřív, než vychází, se posuzuje podle toho, kam díly doopravdy sahají. *Vrátit generátoru*
      u něj odmítne s důvodem, dřív by nechal díly bez zámku a nespočítané.
    - **Po zkoušce na skutečném projektu (2. 1. 2027):** poloha se bere z čela. Bočnice smí být kratší než dnes, jen když pořád
      dosáhne ke střeše, která nad ní zůstane, jinak zůstane ruční i se spodkem. U stěn zapuštěných do skladby střechy (odsazení
      vazby) se s tím počítá v délce bočnice a střecha zůstane ruční. Seznam hlásí i posun podél okapu, spodek, zadanou výšku
      a každou výměru výkazů, která se změní.
    - **Ručně nakreslená pozednice** do 300 mm pod střechou vikýře ukončí čelo i u složeného vikýře, stejně jako u volné stěny.
      Dřív jí čelo prošlo a vytlačilo vatu nad zdivem. Pozednice níž je pozednice domu a čelo nad ní pokračuje. Ručně
      nakreslená vaznice má v bočnici otvor jen ve svém průřezu. Pro trámy z generátoru krovu se nic nemění. Platí i pro
      stávající vikýře a bez přepínače.
    - **Výřez v půdorysu** se kreslí jen po okraj hlavní střechy, i když otvor vikýře v líci fasády sahá před okap. Platí pro všechny
      otvory ve střeše a bez přepínače, otvor sám se nemění.
    - Zůstalo-li by ručních všech pět dílů, složení se odmítne, vikýř by neměl co řídit.

## Otevřené

- **Etapy 2–4 pozastaveny 2026-12-01 – uživatel studuje skladby vikýře; nepokračovat bez jeho pokynu.**
- **Návrh dalšího postupu** `docs/navrh-vikyre.md`: cesta A schválena (2026-12-01), etapa 1 hotová; otázky 2–5
  čekají na potvrzení (Rozhodl Code 12–15). Další: **etapa 2 – krov vikýře** (pozednice čela, zdvojené krajní
  krokve, přerušené vaznice a kleštiny, přesné napojení střech bez klínu).
- Nadezdívka s vrškem připojeným ke střeše: otvor pod čelem má výšku stěny podle vazby, klín nad ní pod šikmou
  střechou zůstává (u vikýře v líci fasády je tam otvor v hlavní střeše).
- Další typy vikýře: sedlový, valbový, trojúhelníkový, volské oko (data připravená – `kind`).
- Oplechování a úžlabí jako prvky (dnes jen napojení geometrií), přesné oříznutí střechy vikýře hlavní
  střechou (Revit Join Roof).
- Otvor ve střeše v IFC (IfcOpeningElement k IfcRoof) – dnes se exportuje jen otvor v desce; v IFC je hlavní
  střecha zatím celá.
- Samostatný otvor ve střeše nástrojem (komín, prostup, střešní okno) – mechanismus je hotový, chybí nástroj.
- Zdvojené krajní krokve a výměny podle statiky; přerušení vaznic a kleštin, které otvor zasáhne.
- Úchyty vikýře v řezu a ve 3D; posun výšky čela tažením.
