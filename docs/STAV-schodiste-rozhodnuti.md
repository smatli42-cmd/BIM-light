# Schodiště a zábradlí – Rozhodl Code (k potvrzení)

Přesunuto z `docs/STAV-schodiste.md` 2026-12-07 se souhlasem uživatele (základ 33, soubor měl 42 KB). Nová rozhodnutí se zapisují sem, číslování pokračuje.

Rozhodl Code 1–67 (stará řada S1–S5, 2026-12-01 až 2026-12-04) jsou v `docs/STAV-schodiste-rozhodnuti-s.md`
(rozděleno 2026-12-08). Zde K1a dál.

68. (K1a) **Adaptér kostra → `StairLayout`** místo přepisu odběratelů: řez, 3D, IFC, zábradlí, otvor a půdorys čtou
    ramena, podesty a stupně jako dosud, vstupem je kostra. Rameno nese navíc `width`, `going`, `rise`, `zEnd`.
69. Čára se šířkou zůstává u schodiště jako **rychlé vytvoření stopy** (`footprintFrom: 'line'`): `stair.update`
    s čárou, šířkou, polohou čáry nebo lomy vytvoří stopu znovu z čáry (dnešní nástroj a úchopy fungují dál). Změna
    výšky nebo typu stopu nemění – dřív se poslední rameno samo prodloužilo, teď to ohlásí kontrola s opravou.
    U stopy `zones` jsou `points` jen osa pro odběratele; `stair.update` se šířkou, polohou čáry nebo lomy se
    odmítne s odkazem na `stair.setFootprint`.
70. Špendlíky jsou uložené u zón: rameno `risers`, podesta `level` = výška **nad nástupem** (Revit *Relative
    Height*); výjimky stupňů ve `steps` podle čísla výšky od nástupu.
71. Špendlík výšky podesty platí **přesně**; h se pak mezi úseky liší a kontrola nabídne „dát na násobek h“ nebo
    „zrušit špendlík“. Zaokrouhlení na násobek h by špendlík tiše měnilo.
72. Špendlík, který nejde dodržet (podesta mimo sousední úrovně, hrana mimo rameno), příkaz odmítne; stane-li se
    nedodržitelným později (změna výšky), kostra ho vynechá a kontrola hlásí nález `pins`.
73. Pevné b (`going` číslem): stupně od začátku zóny; zbytek zóny je vodorovný kus v úrovni horního konce ramene,
    přesah zóny je nález `zone` s opravami (prodloužit zónu / b podle zóny).
74. Podesta `auto` = plocha mezi rameny z průsečíků okrajů (rovně, do L). Ramena proti sobě (U) plochu nedají –
    chyba „zadejte obrys“.
75. Rameno s jedinou výškou bez stupnice je zóna s okraji nulové délky (směr výstupu kolmo k hraně).
76. Adresování v příkazech: `zone` od 1 (`stair.setFootprint`), `flight` od 1 a `landing` k = podesty nad ramenem k
    (`stair.setDivision`), `step` = číslo výšky od nástupu (`stair.setStep`).
77. Opravy míří na b = max(nejmenší b sady, ⌊ideál 2h + b − 2h⌋); první rameno se mění u nástupu, ostatní u svého
    konce (podesta se nehýbe). Vždy se nabízí i „o výšku méně / více“ a zrušení špendlíku.
78. „Stávající schodiště (bez kontrol)“ je další sada pravidel (`silent`), přiřazuje se typu jako ostatní; migrace
    ji doplní do projektů, které už sady mají.
79. Výsledek příkazu nálezy nenese (tvar výsledku je společný všem příkazům) – AI volá `stair.check`. Zvážit v K0.
80. Půdorysná kresba (značka, popis, výstupní čára) zůstává dnešní, jen čte b a šířku po ramenech; popis podle U2,
    `flush` v kresbě a výstupní čára podle E8 patří do K1b.
81. Info box: táž oprava se nabízí jen u prvního nálezu; schodiště se stopou po zónách nenabízí úchopy bodů čáry
    (tažení by stopu vytvořilo znovu z čáry).
82. (K1b) **Nástroj:** klik = konec ramene (hrana přesně v kliku, C4); druh podesty podle směru dalšího kliku – odklon
    pod 45° rovně, do 135° do L, víc do U (Revit *Run* + Archicad *zalomení*). Hloubka podesty = šířka ramene, zrcadlo
    U = pole *Zrcadlo (U)*; zalomení „kosé stupně“ v rohu L sloučí obě ramena do jedné zabíhavé zóny, u U je podesta.
    Mezerník = poloha čáry (jako u stěn), přichycení konce ramene 12 px, otvory ve stropě téhož a horního podlaží.
83. Předvolba tvaru se uloží po zónách (`footprintFrom: 'zones'`), podesty mezi rameny sloučené v jednu (konvexní
    obal); počty výšek ramen se nepřipíchnou (dělení je dál volné).
84. **Úchopy:** konec ramene posune jeho hranu; sousední podesta (jen sousední zóna) hranu sleduje – u L a rovného
    zůstane obdélníkem, u U, kde zadní hranu sdílejí obě ramena, dostane zub (druhé rameno stojí, základ 25). Bok
    ramene posune body podesty v jeho přímce. Schodiště z čáry má dál úchopy bodů čáry.
85. **Značka patří stylu pohledu** (U4, E10), výchozí podle ČSN: zlom se zalomením, výstupní čára po ramenech, popis
    po ramenech, čísla krajních stupňů. Typ může zlom určit sám (*Čára řezu* jiná než „podle stylu“ – dřív
    „výchozí (dvojitá)“). Popis a čísla od střední podrobnosti, v hrubé jen čáry a výstupní čára.
86. Výstupní čára nad řezem zůstává čerchovaná se dvěma tečkami (`LINE_USE.above`, pravidlo projektu 2026-12-06),
    i když norma uvádí „plná i nad řezem“ – k rozhodnutí uživatele (Otevřené).
87. Popis ramene „n × h × b“ (h na 0,1 mm, b na mm, desetinná čárka); výstupní stupeň (`flush`) se stejnou délkou jako
    ostatní se nepíše zvlášť, s jinou délkou „(n − 1) × h × b + h × b′“. Číslo stupně = číslo výšky od nástupu.
88. Zábradlí po okrajích kostry jen u stopy po zónách bez zabíhavé zóny; schodiště z čáry a zabíhavé zóny drží dnešní
    trasu z osy (výsledek u nich stejný; zabíhavé v K1c). Ve vnitřním rohu bez místa na zalomení svislý skok
    o výšku stupně (jako dosud).
89. (K1c) Schéma beze změny: zóny už obecné; b po tětivě změní b dnešních zabíhavých o ≤ 1,5 mm a hrany ≤ 15 mm.
    Stopa z čáry dál řeže zóny podle délky oblouku. Přetečení posledního stupně se hlásí až nad 0,25 b.
90. Lom = sousední ramena přes podestu nebo zalomení v zabíhavé zóně (stejná strana, mezera < šířka). Převod na
    zabíhavé: L průsečíky přímek okrajů, U vnější okraj po hloubce podesty, vnitřní přímo přes zrcadlo.
91. Oprava „jiná metoda vyrovnání“ se nabízí, jen když spočítaný nejužší stupeň splní mez.
92. Půlkroužek jen v podlaží výstupu (celé schodiště plně), když přímka hrany výstupu prochází nástupem ramene
    (±5 mm) a rameno vede od podlahy; kreslí se polovina na straně ramene.
93. Číslování průběžně (výchozí, ČSN): schodiště navazuje, když spodní končí ve výšce nástupu (±1 mm), je ve stejné
    budově a půdorysy se překrývají; volba stylu „každé od 1“. Souběh čar dvou schodišť nad sebou zůstává otevřený.
94. (K2) **Skladba = seznam dílů v typu** (`StairType.assembly`, návrh 2.6 „skladba = typ“, základ 21). Bez skladby
    (chybí / `null`) platí dosavadní konstrukce `structure` beze změny kresby; převod čtyř konstrukcí na skladby
    migrací se odkládá (změnil by kresbu dnešních projektů). Pole je volitelné – `SCHEMA_VERSION` beze změny.
95. Pole konstrukce typu (`structure`, `slabThickness`, `materialId`, `treads`, `stringers`, `landing`) se ze skladby
    odvozují (`stair/parts/sync.ts`) – kontrola konzolového, kotvení zábradlí z boku, IFC, otvor ve stropě
    a zabíhavá ramena je čtou dál. Název typu „Skladba h/b“, dokud ho uživatel nepřejmenuje.
96. Stavebnice v K2: díly `body`, `stringer`, `tread`, `riser` (C7, body 5–6 uživatele). `member`, `frame`, `free`
    přijdou s potřebou; podpory a patky zůstávají `supports` / `startFooting`, rám podesty = `stringer` s `landings`.
97. `stair.setAssembly` / `stair.setPart` u schodiště se sdíleným typem typ nejdřív zkopírují (další značka) – AI
    tak nezmění jiná schodiště; `stairType.setAssembly` / `setPart` mění celý typ (info box, jako Revit).
98. Tloušťka tělesa (`body`) se měří kolmo od kořenů stupňů (Revit *Structural depth*). Dosavadní monolit ji měří
    od čáry hran, v kořeni stupně tak zbývá t − h · cos α (~5 mm) – fronta K2-1; kresbu starých typů K2 nemění.
99. **Obklad:** stupnice na tělese ho sníží o svou tloušťku, podstupnice posune dozadu o svou; hotové hrany zůstávají
    na kostře. Stupnice sahá pod vyšší podstupnici, podstupnice stojí na nižší stupnici (první na podlaze) a vede
    ke spodnímu líci vyšší stupnice, poslední k úrovni výstupu ramene (pod pochozí vrstvu podesty).
100. **Zakončení (C6):** `horizontal` (uložení na nosnou desku) / `vertical` (do líce) / `notch` (ozub) + `depth`
     (skladba podlahy – nosná na nosnou) + `length`. Dole se nosný díl vždy ořízne nosnou úrovní a dostane
     dosedací plochu / nos; nahoře jen doplněk (dosedací plocha v tloušťce podlahy, nos pod nosnou úrovní). Ozub
     se do desky jen zakreslí (U5). Platí na začátku prvního ramene a na konci posledního, když končí v podlaží
     nad; spoj s podestou dělá deska / rám podesty.
101. Výchozí zakončení dole „na nosnou desku“ s délkou 0 (jen ořez) a nahoře „do líce“ – stejný tvar jako dosavadní
     monolit. Skladba „dva středové pásy“ má dole i nahoře dosedací plochu 150.
102. Rozměry Z3 uživatel nedodal – Code zvolil rovné, šířka 1000, H 3000, pásy P15 × 200 odsazené 150, dřevěné
     stupnice 40 s přesahem 20 do stran, podlaha 100. Po dodání se upraví scéna `schodiste-z3` a zadání
     `z3-stredove-pasy`.
103. **Podrobnost:** hrubá – řez jedním obrysem se šrafou nosného materiálu, půdorys bez dílů; střední – řez po
     materiálech, pásy pod stupni osou skrytou čarou; jemná – oba líce pásů. Boční schodnice a přesah stupnic do
     stran od střední. 3D vždy všechny díly.
104. Zabíhavé rameno se skladbou kreslí dosavadní generátor z odvozených polí (s tělesem jen deska bez obkladu) –
     díly po zabíhavých stupních přijdou s K4 (oblouky).
105. Díl jen na některých ramenech (`flights`) jde zatím jen příkazem (AI, konzole); info box ukazuje pole bez
     seznamů. Pole formuláře dílů se tvoří z popisu parametrů (`STAIR_PART_FIELDS`, základ 15).
106. (K2, po kontrole kroku) U typu se skladbou `stairType.update` odmítne `structure`, `slabThickness`, `treads`,
     `stringers`, `landing` (skladba je zdroj pravdy, mění se díly); info box tloušťku desky u skladby neukazuje.
     Dva díly téhož druhu (těleso, stupnice, podstupnice) se nesmí krýt na rameni ani na podestě – jiná ramena
     `flights` nebo `landings: false`; schodnic může být víc. Materiály dílů hlídá mazání materiálu i kontrola
     celistvosti.

### K3a atyp stupně a kolize (2026-12-07)

107. **Atyp stupně ve 3D:** blok od úrovně stupně pod ním po spodek stupnice + deska stupnice (tloušťka ze skladby,
     jinak z typu); vypočtená stupnice a díl tělesa pod atypem se vynechají. Půdorys kreslí obrys stupně, čáry
     ramene uvnitř obrysu se skryjí (výstupní čára zůstane). Obrys je jen výjimka stupně (`Stair.steps`), bez
     migrace schématu; stupeň mimo stupnici (podesta) atyp nemá.
108. **Kolize se stěnou:** tělesa schodiště (stupně, desky, schodnice, sloupky) × obrys stěny v rozsahu její výšky;
     tolerance 2 mm. Průchozí otvor kolizi ruší, když těleso projde celé pod nadpražím. Konzolové schodiště do své
     stěny, bourané stěny a stěny jiných variant se nehlásí. Hloubka = nejhlubší průnik kolmo ke stěně.
109. **Prostor dveří:** šířka dveří × (tloušťka stěny + 1000 mm na obě strany), od prahu k nadpraží; dveře = průchozí
     otvor s parapetem do 50 mm. Hloubka je v sadě pravidel (`doorClearance`, *Prostor před dveřmi*).
110. **Druhy nálezu u dveří:** stupně v prostoru; schodiště nad prostorem výš než 1000 nad prahem, ale pod
     nadpražím („nad prostorem dveří“); rameno, které hned za prahem klesá o 20–600 mm („chybí podesta“). Nástup
     v úrovni prahu (±20) je v pořádku.
111. **Opravy kolizí se zkoušejí nanečisto:** nabídne se jen posun / zkrácení, po kterém kolize zmizí a jiná
     se nezhorší (nová stěna, hlubší průnik); posun = hloubka + 1 mm, u dveří nejvýš dvě nejkratší. Totéž hlídá
     opravy ostatních nálezů (fronta K0-1): změna stopy, která by vedla za líc stěny, se nenabídne.
112. **Zámek atypu:** výchozí zamčený (obrys zůstane na místě i po změně dělení – Revit „uzamknout náčrt“);
     odemčený si pamatuje přední hranu stupně a jde s ní (posun a otočení).
113. **Tvar z 2D kresby (`shapeId`):** obrys se zkopíruje (oblouky rozložené na úsečky), na kresbu se neváže –
     kresbu jde smazat. Uzavřený tvar = uzavřená lomená čára, kružnice nebo hranice šrafy. `input.shapes` přiřadí
     tvar ke stupni, když překryje aspoň 20 % jeho plochy.
114. **Ukázky po kontrole kolizí:** schodiště domu `dum` bylo 160 mm v nosné zdi a 98 mm v příčce – přestaveno mezi
     příčku a líc nosné zdi; hala do L (`schodiste-ai-hala-l`) má dveře v horní stěně, ne pod ramenem; zadání Z3
     po změně skladby pouští `autoFix` (přesah stupnic do stěny).
115. **`stair.context` limit (fronta K0-2):** nejvýš 40 položek na skupinu (`limit`), zbytek jako `truncated`
     s počtem a radou zúžit dotaz.
116. **Zkušební zadání:** rozsah 10–15 platí pro základní sadu K0; etapy K2, K3… přidávají svá zadání navíc.

### K3b návrh z prostoru a skladby podlah (2026-12-07)

117. **Nosná úroveň z modelu (`foot` / `head` › `auto`):** bod 150 mm před první hranou a za poslední hranou;
     nosná deska = nejvyšší nosná deska (typ nosný nebo funkce „nosná“) pod bodem, jejíž horní líc bez vrstev nad
     jádrem leží do 600 mm pod hotovou podlahou; hloubka = podlaha − nosný líc. Vrstvy skladby desky jsou zdola
     nahoru. Bez nalezené desky platí zadané `depth`. Výchozí `auto` je vypnuté (dosavadní skladby beze změny).
118. **Informace „první stupeň nosné konstrukce vyšší o …, poslední nižší o …“** (Kontrola, `floors`, ok):
     skladba podlahy dole − stupnice, nahoře skladba − stupnice; jen u schodiště se skladbou dílů a nenulovou
     skladbou podlahy.
119. **Nález nesouladu** (`floors`, neprošlo): nosný díl zakončený na desku (vodorovně, ozub) počítá s jinou
     skladbou, než je v modelu (rozdíl > 5 mm) – oprava `stair.setPart` › `auto: true`. Zakončení do líce se
     nekontroluje (na desku nedosedá). Ukázkový dům: těleso dole „podle skladby“ (anhydrit 150).
120. **`stair.propose` – kandidáti:** předvolby (bez trojramenného, jen na přání) ve čtyřech směrech podél
     nejdelší hrany prostoru, L a U otočené doleva i doprava; stopa se vloží do čtyř rohů prostoru v soustavě
     směru výstupu, nebo nástupem do zadaného `start`. Vejde se = plocha stopy mimo prostor do 1 000 mm².
121. **Pořadí:** předběžně podle prostoru dveří (stopa v něm = dozadu), vzdálenosti výstupu od `end` a plochy;
     u každého tvaru se nanečisto založí (i s otvorem ve stropě) tři nejlepší polohy a vybere ta s nejméně nálezy.
     Výsledek: nejvýš jedna varianta na tvar, bez nálezů dřív, 3–5 (výchozí 4).
122. **Hotové volání:** `stair.create` se stopou po zónách (ne předvolba – stopa B je jediný uložený tvar)
     a `railings` na volné straně (bok ramen, jehož úseky neleží u hranice prostoru; obě strany u stěny = bez
     zábradlí, žádná = obě). Nález „chybí zábradlí“ se proto v návrhu nehlásí.
123. Návrh je jen dotaz pro AI (varianta A), v aplikaci nemá vlastní ovládání; ukázka `schodiste-navrh` ho
     pouští v receptu (dotaz čte model, zapisuje jen hotové volání).

### K4a točité – rameno po oblouku (2026-12-07)

124. **Zóna po oblouku:** zóna ramene má `arc {center, sweep}` (° , kladný = doleva); okraje se ukládají jako
     [začátek, konec], konec se vždy dopočítá ze začátku a úhlu. První hrana leží na paprsku ze středu; vnitřní
     poloměr aspoň 20 mm, |úhel| nejvýš 360° (víc než otáčka = vřetenové po patrech, mimo rozsah).
125. **Výstupní čára po oblouku** podle zadání K4 (k ověření s ČSN 73 4130): šířka do 1 100 mm → 400 mm od vnějšího
     okraje (u užšího než 800 v ose), širší → 300 mm od vnitřního. Dosavadní pravidlo zabíhavých stupňů
     (300 / 400 / třetina / osa) se nemění; rozdíl obou pravidel je zapsán k ověření.
126. **b po tětivě na výstupní čáře** (E8): zbytek úhlu při pevném b je vodorovná část (podesta) na konci ramene;
     přečnívání se ohlásí jako u přímého ramene. Rameno po oblouku je v rozvržení obecné rameno (`winders`)
     s údaji `arc` – půdorys, zábradlí, 3D, řez a otvor jedou po rozložených polylinách (krok 3°).
127. **Nejužší stupeň = tětiva na vnitřním okraji** (text „nejužší stupeň u vnitřního okraje“), mez jako u kosých
     stupňů (130 mm / b/2). Oprava = vnitřní poloměr zaokrouhlený nahoru na 10 mm, jen když zbude šířka ≥ 600 mm;
     vyzkouší se nanečisto.
128. **Předvolba Točité (`curved`):** nástup = střed první podstupnice, střed na straně otočení ve vzdálenosti
     poloměr + šířka/2; prázdný úhel = (n − 1) stupnic × úhel tětivy b; víc než otáčka se odmítne s radou.
     Výchozí vnitřní poloměr v nástroji 500 mm. `stair.propose` točité nenabízí (jen na přání).
129. **Úchopy ramene po oblouku:** konec (úhel, začátek stojí), vnitřní a vnější okraj (poloměr, šířka aspoň
     100 mm); příkaz `stair.setFootprint` › `sweep` / `inner` / `outer` mění jednu zónu po oblouku, směr otáčení
     zůstane. Zrcadlení obrátí znaménko úhlu.
130. **3D monolit po oblouku:** stupeň se dělí na výseče po nejvýš 3°, spodní plocha každé výseče jsou dva
     trojúhelníky (rovinné plošky), podhled leží o tloušťku desky kolmo pod spojnicí hran stupňů a nejvýš 10 mm
     pod stupnicí, nejníž na podlaze. Půdorys kreslí okraje ramene souvisle (čárkování se nepřerušuje
     u úzkých stupňů).

### K4b vřetenové, díly po oblouku, řez, IFC, AI (2026-12-07)

131. **Až dvě otáčky:** zóna po oblouku má |úhel| nejvýš 720° (E14 – zkouška 450°); úchop konce bere z možností
     úhlu tu nejbližší dosavadní hodnotě, takže přes počátek nepřeskočí a nad 360° zůstane v téže otáčce.
132. **Vřeteno = díl skladby `member`** (`at: center`, průměr, přesah nad poslední stupeň, uložení dole): stojí ve
     středu oblouku jen na rameni po oblouku (na rovném rameni nic). 3D jako 24úhelník od nosné úrovně u nástupu,
     v půdorysu obrys kruhu plně (stojí přes rovinu řezu), v IFC `IfcMember POST`.
133. **Vřetenové – kontroly:** nejužší stupeň u vřetena se neposuzuje (stupně se u vřetena sbíhají ze své
     podstaty; posuzuje se b na výstupní čáře, k ověření s ČSN 73 4130); místo toho nález „vřeteno zasahuje do
     stupňů“ s opravou vnitřního poloměru. Typ s vřetenem nehlásí chybějící stěnu konzolového schodiště
     a `stair.create` k němu stěnu nepřiváže.
134. **Díly na zabíhavém rameni a po oblouku (fronta K2-2):** těleso = monolit z kostry s tloušťkou dílu, snížený
     o stupnici (po oblouku šroubový podhled); stupnice po obrysu stupně (přesah a boční odsazení se tu
     nepoužijí); podstupnice u tělesa před hranou stupně, jinak za ní; pásy po úsecích čáry (boční po okrajích,
     pod stupni v poměrné poloze mezi okraji); ze zakončení jen nosná úroveň dole (ozub a svislý řez ne).
     Úsek pásu, který by u nástupu ležel pod podlahou, se vynechá (i u dosavadních zabíhavých).
135. **Předvolba Vřetenové (`spiral`):** bez `typeId` vezme typ projektu s vřetenem, jinak založí „Vřetenové“
     (kopie typu konzolového se skladbou `vretenove` – vřeteno Ø 160 + dřevěné stupnice 50 – a sadou pravidel
     „vedlejší a do podkroví“); vnitřní poloměr = poloměr vřetena, šířka 900; úhel = méně ze dvou: ze stupňů
     a b typu, nebo tolik, aby o otáčku výš zbyla podchodná výška ((360/Δθ − 1)·h ≥ potřebná + hloubka
     konstrukce).
136. **Podchodná výška nad sebou:** z bodů u přední hrany každého stupně k vyššímu stupni téhož schodiště, jehož
     obrys bod obsahuje; spodní líc = stupnice − (stupnice + těleso skladby, nebo deska / stupnice typu).
     Kontrola hlásí nižší z výšky k desce stropu a k vlastnímu stupni.
137. **IFC:** rameno po oblouku `IfcStairFlight CURVED` (s vřetenem `SPIRAL`), schodiště `CURVED_RUN_STAIR`
     (s vřetenem `SPIRAL_STAIR`).
138. **AI:** do sady nástrojů přibyl `stair.createPreset` (příklady U, točité, vřetenové); most má 26 nástrojů
     (hlídač počtu zvednut z 25). Pokyny pro AI zmiňují točité a vřetenové; zkušební zadání `k4-tocite`,
     `k4-vretenove` v prázdné hale `schodiste-ai-hala-ctverec`.
139. **Řez:** „točité vždy v pohledu“ (průzkum Z4) je pravidlo vedení roviny řezu ve výkresu (K5); když rovina
     oblouk protne, kreslí se skutečný průřez těles po ploškách.


### K5a výkres schodiště – kóty, řez, E6, E7 (2026-12-07)

140. **Hrany schodiště pro kóty:** obrys `stair` v odkazu kóty, číslo hrany = zóna · 32 + k (rameno: 0 nástup,
     1 konec, 2+ úseky levého okraje, 16+ pravého; podesta: hrany obrysu, u `auto` z kostry). Číslo zůstává při
     změně stopy, kóta zanikne jen se zánikem hrany (jako obrys desky). Dotaz `stair.drawing` hrany vypíše.
141. **Rameno po oblouku** dává pro kóty jen nástupní a koncovou hranu; oblouk se kótuje poloměrem (zatím ne).
142. **Rozvržení kót v půdorysu (`stair.dimension`):** řada podél ramen (délky ramen a podest) vpravo od směru
     chůze nástupního ramene, příčná řada (šířky ramen, zrcadlo) před nástupem; 600 od stopy, druhá řada celková
     o 400 dál (výchozí, parametry `distance`, `spacing`). Výška podesty v rámečku (čistá) v těžišti souvislých
     podest stejné výšky. Generované kóty nesou `generatorId` = schodiště: nové volání je nahradí, zamčené a ruční
     kóty zůstávají (základ 16). Kóty patří podlaží nástupu a skupině anotací pohledu.
143. **Řez schodištěm (`stair.section`):** osou nástupního ramene, 1000 za stopu na obě strany, pohled na stranu
     s větší částí schodiště (při shodě doleva), hloubka = rozsah schodiště + 300, měřítko 1 : 50, podrobnost
     střední (kvůli popisu a zakrytým hranám). Točité (první rameno po oblouku): čára 500 vně, celé v pohledu (139).
144. **Kóty v řezu:** u každé souvislé podesty čistá výška nad, hrubá pod (jen když se liší); světlá výška od
     podlahy podlaží a od každé podesty ke spodnímu líci nejbližší desky nad – bod v otvoru desky se přeskočí
     (nad podestou u otvoru pro schodiště proto kóta není). Kóty mají vazbu `stair` a zaniknou se zónou.
145. **Zakryté hrany v řezu** (střední a jemná podrobnost): čárkovaně jen hrany schodiště za jeho vlastním řezaným
     tělesem (hloubka > 1 mm), ostatní prvky ne – vzor Archicad „skryté hrany“ jen u schodiště.
146. **E6:** spoj schodiště × deska stejného materiálu bez čáry řeší obecné slučování řezaných ploch stejného
     materiálu (`section/cut-lines.ts`); priorita napojení se neměnila, hlídá test `section-e6-e7`.
147. **E7:** výstupní stupeň (`flush`) je v řezu vidět jako těleso v úrovni podlahy; popis ramene v řezu je týž
     text jako v půdorysu („n × h × b + h × b“), podél čáry předních hran, u přímých ramen rovnoběžných s řezem;
     volba stylu `sectionLabel` (Styl › Značka schodiště › Popis ramen v řezu).
148. **AI:** `stair.dimension` a `stair.section` jsou v registru (a tedy v nástrojích AI), do sady mostu MCP se
     nepřidávají (počet nástrojů mostu beze změny); kótu na hranu schodiště zadá AI i ručně `dimension.create`
     s obrysem `stair`.

### K5b úprava značky, podlaží nad, detaily, výpis (2026-12-07)

149. **E11 – ruční úprava značky** patří schodišti (podlaží nástupu), ne pohledu: `planMark` se zlomem na stupni
     č. (čára protne stupeň v polovině nášlapu), natočením zlomu (přepíše úhel typu) a posunem / natočením popisu
     ramene v osách ramene (along, across, angle) – jde se schodištěm, zrcadlení převrátí stranu a úhly. Zámek:
     úpravu nejde měnit ani obnovit (`lock-violation`), nejdřív odemknout. Stupeň, který po změně schodiště
     zmizí, se nepoužije (zlom zase podle roviny řezu). Myší jen u vybraného schodiště (první klik vybere, pak
     tažení popisu nebo čáry zlomu), natočení v info boxu.
150. **Detaily nástupu a výstupu (`stair.details`):** dva řezy 1 : 20, jemná podrobnost, po výstupní čáře přes
     tři stupně a 800 mm podlahy před nástupem / za výstupem, výška oříznutá rozsahem řezu (600 pod podlahou,
     500 nad třetím stupněm / nad podlahou výstupu), pohled doleva do poloviny šířky ramene + 100. Detail, který
     přes nástup / výstup už vede (název a poloha řezu), tlačítko otevře a další nezaloží; jiné měřítko = nový.
     Po smazání schodiště detail zůstane jako každý řez projektu (fronta K5b-2).
151. **E12 – podlaží nad:** volba stylu `upper` = `whole` (výchozí, E10) / `fromBreak`; zlom v podlaží nad
     z úpravy E11, výšky řezu typu, jinak z roviny řezu pohledu podlaží nástupu (stejný styl, jinak jeho první
     pohled) – zlom je v obou půdorysech na stejném stupni (fronta K5b-4); část nad zlomem plně, pod ním nic.
152. **Výpis schodišť a dílů:** zdroje obecných výkazů `stairs` a `stair-parts` (fronta 40-3 pro schodiště);
     nejsou ve výchozích výkazech nového projektu – zakládá je tlačítko v info boxu (jeden na projekt) nebo
     `schedule.create`. Díly = díly skladby typu (dosavadní konstrukce bez skladby řádky dílů nemá), objem
     z těles 3D.
153. **AI:** `stair.setPlanMark`, `stair.resetPlanMark`, `stair.details` jsou v registru (nástroje AI), do sady
     mostu MCP se nepřidávají (E11: „do sady AI až podle potřeby“); úchyty značky vrací `stair.drawing` s viewId.
154. **Výběr v řezu:** plocha, do které klik padne přesně, má přednost před plochou jen v toleranci (dřív vyhrála
     menší hloubka) – detail výstupu v domě řeže stěnu podélně a 15mm proužek stěny vedle rámu dveří vybíral
     dveře (test `section/pick.test.ts` přes všechny řezy domu).
155. **MS1 – jedna funkce spojování v řezu** `section/joins.ts`: napřed trámy podle svých pravidel (výsledek beze
     změny), pak překryvy podle `joinRank`; při stejné úrovni pořadí druhu ze sloupce `sectionJoin` tabulky druhů
     (deska 4 > stěna, střecha 3 > schodiště 2), pak id. Řeší se jen páry se schodištěm (`resolve`) – stěny
     a desky mezi sebou spojuje geometrie napojení (junction) a jejich kresba se nemění.
156. **Spojení jen ve 2D průřezu** (řez), ne ve 3D ani IFC (návrh, Rozhodl Code 1): rychlé, stejný výsledek na
     výkresu.
157. **Šrafa materiálu schodiště v řezu je výchozí** (`CATEGORY_GRAPHICS.stair.hatch = 'material'`, migrace
     81 → 82; vlastní nastavení kategorie zůstane). Ověřením se ukázalo, že díly schodiště se dosud kreslily jen
     obrysem bez šrafy a výplně – požadavek „materiály v řezu“ to potřebuje. Mění kresbu všech řezů se
     schodištěm ve střední a jemné podrobnosti a sloupků / patek ocelového schodiště v půdorysu.
158. **Spára spojeného materiálu:** pohledová nebo zakrytá hrana tělesa za rovinou, která leží přesně na spáře
     dvou kusů stejného materiálu (ŽB těleso × ŽB deska), se nekreslí (`section/merged-seams.ts`) – jinak by tam
     zůstala tenká čára, kterou cut-lines právě vynechal.
159. **Podlaha u nástupu a výstupu podle priorit** (odpověď uživatele 2026-12-08 „Ano, podle priorit“): ŽB těleso
     prořízne anhydrit, izolaci i dřevěnou podlahu; dřevěný obklad stupně ustoupí potěru, kde se překryjí.
160. **Uvnitř schodiště** (pás × stupnice) a **zábradlí** se v MS1 nespojují – MS3; dotaz `section.content` (AI)
     schodiště zatím nevrací – MS2 (`section.joins`).

### Obrázky voleb v Editoru typů (2026-12-09)

161. **Jeden mechanismus obrázků = kresba jádra ze vzoru** (jako náhled Nastavení zobrazení, `display-preview/`),
     ne izometrie krovu (`beam-schema/`): obrázek krovu je ručně skládaná izometrie v UI pro výběr role, obrázky
     voleb musí odpovídat skutečné kresbě (zadání: jádro, funkce grafiky, žádné pevné barvy). Krov zůstává, jak je.
162. **Obrázek u sekce, ne u každého pole** (Archicad): sekce ukáže obrázek volby pod myší nebo v zaměření
     (klávesnice), jinak první volby sekce; věta pod obrázkem a v bublině. Kreslí se jen to, na co se uživatel
     dívá (rychlost: obrázek = řez kopie vzoru, pamatuje se u typu).
163. **Zvýraznění barvou motivu** (`currentColor` → `--accent`), ne kótou: kóta by u tloušťek kolmo ke sklonu
     překrývala kresbu; hodnota je hned vedle v poli.
164. **Vzor místo schodiště projektu:** obrázek je vždy stejné rovné schodiště s mezipodestou (vřetenové pro díl
     Prut), aby výřezy (nástup, výstup, stupně) byly vždy na stejném místě; typ, materiály, pravidla a nastavení
     zobrazení jsou z projektu. Zábradlí se v obrázcích schodiště nekreslí (čistší), u zábradlí ano.
165. **Nášlapy a schodnice dosavadní konstrukce** (bez skladby) mají obrázky taky; volby, které se v Editoru
     nenastavují (název, seznam ramen dílu), obrázek nemají.
166. **Bez příkazu a dotazu pro AI:** obrázky jsou nápověda rozhraní, model nemění; AI má `drawing_render`.

167. **Napojení ramene na podestu** (hlášení 2026-12-09; Archicad / Revit monolit): spodní líc ramene pokračuje
     pod podestu do průsečíku se spodním lícem její desky (zalomení v jedné čáře); deska podesty má tloušťku dílu
     svisle, deska ramene kolmo ke sklonu (jako dosud). Podesta kratší než průsečík klín utne svisle. Zubatý spodek
     dostane sloupek pod hranou podesty. Dosedací plocha u nástupu sahá až ke spodnímu líci ramene.
168. **Výchozí typ Monolitické** (bez skladby) měří tloušťku desky od kořenů stupňů jako skladba (dřív od čáry
     hran – deska byla tenčí a druhé rameno začínalo nad spodkem podesty). Mění řezy a pohledy starších schodišť.
169. **3D hrany schodiště a zábradlí** = obrys sjednocení kusů jednoho materiálu (`stair/solid-edges.ts`): spára
     ve stejné rovině, hrana uvnitř tělesa nebo zcela uvnitř jiného materiálu prvku a lom pod 20° (dílky oblouku)
     se nekreslí; hranice dvou materiálů na povrchu ano.
170. **Zabíhavé a točité rameno** (fronta PS1209-1, K2-1): platí pro ně body 98, 167 a 168 – tloušťka kolmo od
     kořenů stupňů (na výstupní čáře), klín pod podestou do průsečíku spodních líců. Do rovné podesty jde klín
     rovinou ve směru konce ramene, do vodorovného zbytku vlastní zóny po oblouku šroubovicí. Podhled zabíhavého
     ramene je na každé hraně stupně vodorovný a mezi hranami souvislý (jako bednění) – bez zubů mezi stupni.
171. **Anotace po změně zón a stupňů** (fronta K5a-1, K5a-2, K5b-1; doplňuje bod 140): vložená, ubraná nebo
     rozdělená zóna odkazy kót, výškových kót a ručně posunutých popisů přečísluje podle polohy – kóta zůstane
     na své hraně, popis u svého ramene. Co ve stopě už není, zanikne a příkaz to ohlásí (i zamčené, Zpět vrátí);
     zlom na stupni, který schodiště nemá, se vrátí na výchozí s hláškou. Schodiště, které teď nejde postavit,
     o kóty nepřijde – jen se nekreslí, po opravě se ukážou.

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. Otvor nad schodištěm do U: zrcadlo do šířky ramene se vyřízne s rameny (pruh desky by se nedal vybetonovat ani
   podchodit), širší zůstane deskou. Otvor je delší o obklad poslední podstupnice, ta ve stropě nestojí (DP-5).

## Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení)

1. **Konec ramene se chytá i na hranu desky** téhož podlaží (4-5): venkovní schody končí na hraně podesty, na kterou
   se klikne, ne na nejbližším celém stupni (126 mm před ní). Stejně jako líc stěny a hrana otvoru (doplněk E2).

## Rozhodl Code (testy prvků 2026-12-29, k potvrzení)

1. **Nové a bourané se nepotká** (Revit: fáze). Nové schodiště neproráží strop, který se bourá, a neomezuje ho
   podchodná výška; bourané neudělá díru v novém stropu. Číslování stupňů na bourané schodiště nenavazuje a zábradlí
   měří volnou hloubku jen k deskám, které stojí spolu s ním. Stávající se potká s obojím.
2. **Otvor ve stropě má stav svého schodiště** i po jeho změně. Zamčený otvor si nechá svůj.
3. **Bouraná střecha je až druhá na řadě:** střešní okno, vikýř i vršek stěny se chytí té, která zůstane; bouraná platí
   jen tam, kde jiná není. Osvětlení místnosti počítá okna své fáze. Na bourané ploché střeše se odvodnění ani atika
   nekontrolují.
