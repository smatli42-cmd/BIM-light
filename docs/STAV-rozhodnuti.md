# BIM-light – Rozhodl Code (k potvrzení)

Vyčleněno z `docs/STAV.md` 2026-11-28 (souhlas uživatele, čisté přesunutí). Sem Code zapisuje rozhodnutí,
která udělal sám podle standardu Revitu / Archicadu a čekají na potvrzení uživatele; podrobnosti jednotlivých
oblastí jsou v jejich `docs/STAV-*.md`.

- **Odkazová čára popisky místnosti (pokyn uživatele 2026-11-30):** zakončení výchozí **tečka** – ISO 128-22
  (odkaz končící uvnitř předmětu = tečka); Revit má u popisek výchozí bez zakončení, šipka a nic jdou zvolit.
  Čára se **zapne sama**, když se razítko posune mimo obrys místnosti (Archicad Zone Stamp; v Revitu se volí
  ručně) – jen při posunu razítka, jiná úprava vypnutou čáru nezapne; zpět dovnitř ji nevypne. Body lomu
  a volný konec jsou v souřadnicích modelu (nepohnou se s razítkem, jako Revit Free End). Lom do 1 mm od
  přímky sousedů se zruší; v UI se při tažení do 6 px srovná do přímky (Revit: srovnaný lom zmizí). Začátek na
  razítku: čára míří na střed celého bloku razítka (připomínka uživatele 2026-11-30, výška bloku podle počtu
  zobrazených řádků, nic se neukládá) – rovná čára na spojnici středu bloku a konce; lomená (Revit: rameno
  k boku popisky) na levý / pravý bok ve výšce středu, když je první lom vedle bloku, jinak (lom nad / pod
  blokem) na spojnici se středem; mezera 1 mm na papíře. Velikost tečky / šipky = velikost
  zakončení kót stylu. Odebrání lomu: pravý klik → Odebrat lom, Del při tažení, tlačítko Rovná čára.

- **Spodní lišta v jednom řádku (připomínka uživatele 2026-11-30):** jako Revit (View Control Bar je jeden
  řádek) a Archicad (nápověda není samostatný řádek). V liště zůstává, co se mění často: zoom, rozvržení oken,
  trasování, přichytávání a krok, vrstvy, Kóty do. Méně používané jsou v nabídce **Zobrazení ⋯** s popisky
  (tloušťka čar, průchozí materiál, izolovat popisy, karty prvků, Odhalit, pozastavit skupiny, Pera a barvy,
  Zobrazit výběr / vše ve 3D, Grafické přepisy, Konstrukční zobrazení, Fáze, Měřítko šraf, Rovina řezu);
  výběr položky nabídku zavře. V úzkém okně ustupují do nabídky v pořadí rozvržení oken → trasování →
  vrstvy → Kóty do → přichytávání (zoom zůstane), číslo „+N“ u nabídky říká kolik. Nápověda nástroje zůstává
  v liště zkrácená „…“, celá v bublině (k ukazateli myši ji nedávám – tam je tracker). Fáze jde i v Nastavení
  pohledu (Obsah). Klávesy beze změny.
- **Nahoře o řádek méně:** záložky pohledů jsou v jednom řádku se záhlavím okna (výběr pohledu, Nový pohled,
  měřítko), jako Archicad; ve velmi úzkém okně záložky ustoupí spolu s Novým pohledem. Z hlavní lišty šly
  do nabídek položky pro jednorázové akce: **Exportovat IFC** do Souboru (Revit / Archicad mají export
  v Souboru), **Galerie napojení** (vývoj) do Nastavení, název jádra „BIM-light core“ do bubliny značky.

- **Skupiny prvků (2026-11-29):** členství drží skupina (index „prvek → skupina“), název patří typu skupiny,
  přenos změny do propojených instancí nahradí jejich prvky kopiemi (kóty k nim se ztratí), posun všech prvků
  o stejný vektor = posun instance; úprava prvku vybraného Tabem se přenese; otočit / zrcadlit jen skupiny ze
  stěn, nepřenositelná změna otočenou instanci odpojí – body 1–12 v `docs/STAV-skupiny.md`.

- **Pozednice a volba Vršek (2026-11-28):** stěna připojená ke střeše končí pod vodorovným trámem, který na
  ní leží (podél stěny v celé tloušťce, napříč jen v šířce trámu); volba Vršek má „Ke střeše“ a jiná volba
  vazbu na střechu zruší – podrobně v `docs/STAV-strechy.md`.
- **Krov v půdorysu (2026-11-28):** metoda umístění podle role (pozednice na zeď, sloupek bodem s vrškem
  k prvku, pásek mezi sloupkem a vaznicí, párová kleština, krokev do střechy, ostatní dva body), jde změnit
  v info boxu. Pozednice: výchozí na střed zdi, výška = vršek zdi bez střechy; vnější líc = líc dál od
  středu stěn podlaží. Vaznice ve dvou bodech má výchozí „pod krokvemi“ (vazba na střechu). Pásek: úhel 45°,
  rameno 800 mm od osy sloupku, strana podle kliku, jen ve svislé rovině vaznice (napříč ke kleštině zatím
  ne). Kleština: výška osy z „Výška začátku“, konce k hornímu líci krokví. Upozornění na podlaží: trám výš
  než konstrukční výška podlaží + 1,5 m nebo níž než −0,5 m; návrh výšky = nejvyšší horní líc nosné desky
  jiného podlaží nad úrovní tohoto podlaží.
- **Kresba krovu (2026-11-28, ČSN 01 3420 nedostupná v plném znění):** úhlopříčky jen u příčného řezu
  dřevem (česká zvyklost pro průřez trámu), v jemné podrobnosti místo nich šrafa dřeva; podélný řez bez
  úhlopříček. Hranice příčný / podélný = úhel osy a roviny řezu nad 45°. Vodorovný prvek do 5° sklonu.
  Rostlé a lepené dřevo se zatím kreslí stejně (rozliší materiál, šrafa podle materiálu). Značení prvků
  v půdorysu krovu (pozice) až s kusovníkem S4d. Kreslicí nástroje (stěna, deska, střecha, trám, místnost,
  řez, výškové kóty, popis skladby) ukazují v info boxu svoje nastavení i při výběru; výběr zůstává.
- **Typy střech, výběr v řezu:** vrstvy shora dolů, ref. rovina při změně tloušťky stojí, úchop jen ref.
  čáry – podrobně v `docs/STAV-strechy.md`.
- **Skrýt v pohledu a Zobrazit skryté prvky (2026-11-28):** ikona Skrýt ve 3D = **trvalé** skrytí v pohledu
  (Revit Skrýt v pohledu – prvky; uložené v datech pohledu, bez rámečku), Alt+H / Alt+I zůstávají **dočasné**
  (tyrkysový rámeček). Žárovka = skryté prvky **červeně** (krytí 85 %), ostatní bledě šedé a průhledné (18 %) –
  ve WebGL čitelnější než čárkované hrany; červený rámeček okna; klik odkryje jen skrytý prvek, Esc / druhý
  klik konec. Režim žárovky ukazuje jen trvale skryté (dočasné vrací „Zobrazit vše“). Otevření 3D pohledu
  z Obsahu / záložky už dočasné skrytí neruší (dřív ho rušilo – proto se střecha po návratu ukázala); ruší ho
  jen Shift+F4 / Zobrazit vše / F4 bez výběru. Podrobně v `docs/STAV-3d.md`.
- **Skrývání ve 3D:** Alt+H / Alt+I / Alt+R místo HH / HI / HR, dočasný stav uložený v pohledu (Undo), panel
  Vrstvy řídí aktivní 3D okno, povrchy zůstávají ve vrstvě Desky – podrobně v `docs/STAV-3d.md`.
- **Rozhodnutí 2026-11-28:** migrace výškových kót – kóta ze společné skupiny jde do skupiny prvního pohledu
  svého podlaží (v ukázkách Studie), v řezu do Řezy a pohledy; prázdná skupina „Výškové kóty“ se smaže.
  Odstíny elektro skupin (data modrá, řízení vínové) – v `docs/STAV-elektro.md`.
- **Krov S4a – Spojit prvky a zakončení podle střechy** (vztah v zakončení, klávesa E, automatika roh / k líci):
  v `docs/STAV-krov.md`.
- **Krov S4a – oprava v řezu** (mezerník = kreslená čára, výchozí podle role, zarovnání nechá těleso,
  zakončení k prvku): v `docs/STAV-krov.md`.
- **Krov S4a** (kategorie a role → IFC, zarovnání osy, kresba v podrobnostech, vrstva Krov, klávesa J,
  kopie s polem, výběr, editor typů Trámy): v `docs/STAV-krov.md`.
- **Střechy S3** (stěna ke spodnímu líci skladby, čára 1,30 m v půdorysu, IFC Brep…): v `docs/STAV-strechy.md`.
- Priority spojování, střechy S1–S2, popis skladby: **potvrzeno uživatelem 2026-11-28** (v `STAV-materialy`,
  `STAV-strechy`, `STAV-popis-skladby`).
- **Řezy, výškové kóty a záložky pohledů:** v `docs/STAV-rezy.md` (úchopy, barva fáze, fáze a napojení,
  stěna na nosné desce a nástroj Řez potvrzeny 2026-11-28; ostatní body dál k potvrzení).

- **Podlaha pod dveřmi:** A = místnost u referenčního líce stěny, B = u protilehlého. Sokl (obvod podlahy)
  zůstává podle místnosti, proužek ho nemění. Volba platí jen pro průchozí otvor k podlaze (parapet ≤ 1 mm).

- **Typy desek v editoru:** Duplikovat v editoru dá kopii **vlastní skladbu** (jako Duplikovat v Revitu –
  úprava kopie nemění původní typ); AI může kopii se sdílenou skladbou (`ownComposition` vynechat). Vrstvy
  desky se v editoru ukazují shora dolů (jako řez a Revit „Upravit skladbu“), „+ vrstva“ přidá navrch.
  Smazat jde jen typ bez desek (bez náhrady – na rozdíl od stěn). Nový typ desky jen duplikováním (Nový typ
  a načtení z knihovny zatím ne). Náhled desky má jen řez (půdorys a 3D vrstev desky nic nového neukážou).

- **Vazba desky:** obrys vázané desky se ukládá jako poslední spočítaný (přepočítá ho editor po každém
  příkazu), aby kresba, 3D, IFC, výkazy, otvory i kóty četly jedno `outline` – zdroj pravdy je vazba.
  Revit: podlaha z hranice místnosti je po místnostech; příčka ji rozdělí (podlaha zůstane v místnosti
  s bodem). Ruční podlaha přes více místností se v půdorysu ani 3D neořezává, jen výkaz odečte stěny
  (stěny ohraničující místnosti, výška 1200 nad podlažím); nosná deska se neodečítá. Na místnost jde navázat
  jen podlaha (nosná deska → podle stěn). Posun i kopie vázané desky = ruční (kopie bez vazby). Ruční nový
  obrys u podlahy s ostrovy ostrovy ponechá. Neuzavřená místnost / chybná smyčka stěn: deska drží poslední
  obrys (vazba trvá a po opravě se obnoví). Kóty k ostrovům a přichytávání k nim zatím nejsou.

- **Spárořez:** úzký řez = rozměr odřezu pod třetinou formátu, aspoň 50 mm, nejvýš polovina formátu
  (mozaika); 600 → 200 mm, sokl 80 → 40 mm. Každý odřez = jedna dlaždice (zbytky se znovu nepočítají),
  prořez se přičte nahoru na celé kusy za místnost a typ. Počátek je jeden pro celý líc stěny (všechny zóny
  a úseky), ostění má vlastní od rohu bez posunu. Půdorys kreslí jen podlahu; výchozí podle podrobnosti
  (hrubá = Studie ne, střední / jemná = Projekt ano), ve stylu jde zapnout / vypnout. Spáry jsou osy spár
  (jedna čára), šířka spáry je v dotazu pro 3D. Tažení křížku jen u podlahy, stěny číslem v info boxu.

- **Povrchy:** ve výkazu výchozí pravidlo podle rozpočtové praxe – otvory do 4 m² se neodečítají a jejich
  ostění se nepřičítá, větší se odečtou a ostění přičte (nastavitelné u výkazu). Ostění průchozího otvoru
  do poloviny tloušťky stěny (okna zatím nejsou), nika celá + dno. Strop ve výšce vršku místnosti, stěny do
  vršku stěny nebo místnosti (nižší). Zóny odspodu, poslední „ke stropu“; přidaná zóna nahoře dědí typ.
  Typ bez materiálu = šedá. Výběr líce klikem do 12 px od líce uvnitř vybrané místnosti (stěna má přednost
  těsně u čáry). Druh soklu přidán k zadaným šesti (kvůli délkám soklů).

- **Místnosti:** místnost je zvlášť (`model.rooms`), ne mezi prvky – IfcSpace nemá typ ani skladbu.
  Hranice = stěny protínající 1200 mm nad podlahou (Revit „Computation Height“), i z podlaží pod; nová
  místnost vidí stávající + nové stěny, stávající stávající + bourané. Výchozí výška = podlaží nad. Ve stejném
  prostoru je nadbytečná druhá místnost (Revit). Klik do místnosti má přednost před deskou, u hrany desky (6 px)
  deska. Číslo „podlaží.pořadí“ (1.01, 2.01, 0.01 pro 1.PP). Zkratka N (P je Pole). Dělicí čáry místností
  nejsou (dokumenty je nemají) – přijdou s 2D kresbou. Bez kategorie bez výplně; barvu dá kategorie (patro 1
  jako Archicad Zone Category), styl, pravidlo nebo přepis. Bez kategorie = užitková plocha. Razítko je
  v datech stylu (ne typ razítka), starší styl bez seznamu bere `labels`; v IFC kategorie = ObjectType.

- **Přesný otvor:** kóty při kreslení před 1. klikem jdou od kurzoru (jen informace), po 1. kliku od položených
  bodů (stojí, klik na číslo je posune; velikost pak trackerem) – Revit u náčrtu edituje jen položené.
  Měří se od krajní hrany (nebo krajního rohu) obrysu ve směru X / Y; líc stěny má přednost před hranou desky
  na něm; hrana desky ležící na líci = vzdálenost 0 se přeskočí (měří se k dalšímu prvku).

- **Velikost rozhraní:** je volba obrazovky (jako motiv), ne data projektu, proto bez příkazu a bez ukázkové
  scény. Malé (85 %) ≈ dřívější velikost. Panely v úzkém okně max. čtvrtina šířky; tažení dělítka se tam zastaví.

- **Desky D4:** vazba vršku je druh vršku ve výšce stěny (ne samostatný vztah) – jako Archicad „spojit
  s deskou“; celá stěna končí na spodním líci (Revit by stěnu ořízl po tvaru desky, šikmé desky zatím nejsou).
  Deska nad stěnou = obrys nad některým bodem osy, nejnižší spodní líc nad spodkem stěny (nosný strop, ne
  podlaha). Odpojení zachová výšku jako „podlaží + 1 + odsazení“. Kopie na jiné podlaží vazbu nenese.
  Schéma +1 (21 → 22) kvůli výchozímu výkazu desek. Roh desky se kótuje rovnoběžně s druhým lícem, dva rohy
  vodorovně / svisle podle větší vzdálenosti (Revit). Rozdělit rovnoměrně (EQ) jen u řady ke stěnám.
  Zámek kóty k desce brání posunu desky jako u stěn. Záložka Typ desky v info boxu nestihla → Otevřené.

- **Desky D3:** otvory v deskách mají vlastní seznam (`slabOpenings`), ne společný s otvory ve stěně –
  poloha je obrys v půdorysu, ne staničení po stěně; společné je IFC (IfcOpeningElement), kategorie
  „opening“ (vrstva, grafika, filtr) a mazání. V IFC jeden otvor modelu = jeden IfcOpeningElement na každou
  desku (IFC dovoluje jednoho hostitele). Čistá plocha odečte celý otvor (přesah přes okraj se neořezává).
  Kříž kreslím i u otvoru nad řezem (dvojčerchovaně od 2026-12-06). Šachta přes více podlaží a otvor ze schodiště až později.

- **Desky D2:** metoda „podle stěn“ jako Revit „Vybrat stěny“ (klik na stěny), ne klik do místnosti
  (kouzelná hůlka až s místnostmi); obrys vede po vnitřním líci, volba „líc nosného jádra“ (Revit „k jádru“).
  Stěny se řadí podle nejbližších konců, smysl oběhu z os. Ref. rovina zatím jen horní líc (Ardit nabízí
  4 – horní / spodní líc, líce jádra; doplním, až budou potřeba). Záložka Typ a úprava skladby desky v
  editoru typů zatím nejsou (skladba jen ke čtení). Klávesa nástroje **S**. Desky se vybírají až po
  otvorech a stěnách (leží pod nimi); z několika desek nad sebou je první ta s výš položeným horním lícem.

- **Desky D1:** referenční rovina = horní líc (Revit Floor, výchozí Archicad), vrstvy skladby od spodu.
  Úroveň podlaží = čistá podlaha: nová podlaha má horní líc 0, nová nosná deska −150 (výchozí skladba
  podlahy). Podlaha se exportuje jako IfcCovering FLOORING (IFC správně), v programu je to deska. Obrys zatím
  jen z úseček (oblouky v obrysu později), hrany se nesmí křížit. Deska v půdorysu bez šraf a vrstev
  (patří do řezu); výplň jen pravidlem grafiky. Hrany desky pod stěnou se v půdorysu nekreslí
  (2026-12-09, hlášení uživatele; `slab/plan-hidden.ts`). Profese nové desky „architecture“ jako u stěn.

- **Z10:** probourání a zazdívka jsou otvor se stavem (žádný nový druh prvku); jejich místo se kreslí
  grafikou opačného stavu (probourání = bourání, zazdívka = nový), jen obrys a výplň, bez vlastní šrafy
  zdiva u zazdívky (výplň podle pravidla). Kontrola: „nenapojený konec“ = volný konec blíž k referenční čáře jiné stěny než
  její tloušťka + 100 mm; překryv jen u přímých rovnoběžných stěn (oblouky zatím ne); mezery v obrysu
  místnosti až s místnostmi. Import ze zaměřování a kouzelná hůlka čekají na etapu 3 (otázka G).

- **Z9 pipeta:** výchozí přenos = typ, výška a vlastnosti (jako Archicad bez stavu); stav rekonstrukce
  jen na vyžádání (`include: ['status']`, v info boxu zatím ne). Spodní podlaží a poloha cílové stěny se
  nemění. Zdroj pipety se pamatuje jen do obnovení stránky. Výběr stejných výchozí „stejný typ na podlaží“
  (Revit „ve viditelném pohledu“). Mezera rozdělení je volba příkazu, výchozí 0 (rozdělení s rohem).

- **Skladby (krok 3 editoru typů):** úprava vrstev v editoru mění skladbu, tedy všechny typy, které ji
  sdílejí (to je smysl společné skladby; okno to píše). Duplikát typu dostane vlastní kopii skladby (jako
  Revit – kopii jde upravit bez vlivu na původní typ). Změna tloušťky stěny, která založí nový typ, založí
  i novou skladbu. Skladba, kterou žádný typ nepoužívá, v projektu zůstane (knihovna skladeb, jako
  v Arditu); smazat jde ručně příkazem. Typ stěny musí mít skladbu „pro stěnu“. IFC dál exportuje sadu
  vrstev po typech (IfcMaterialLayerSet) s názvem typu.
- **Stěna z čáry:** ikona z palety pryč, funkce přesunuta do metod nástroje Stěna (jako „Vybrat čáry“
  v Revitu); zkratka V zůstala.

- **Z8 výkazy:** délka stěny = délka osy po napojení (Revit měří po ose napojené stěny); plocha boku =
  délka osy × výška; niky se z ploch neodečítají (jen z objemu). Výchozí mez odečtu otvorů 0 (odečíst
  vše jako Revit); českou zvyklost (např. do 0,25 m²) jde nastavit u výkazu. Plocha vrstvy = objem / tloušťka,
  takže omítka obalená kolem volného konce má plochu i s čelem. Výkaz bere pás typu v rovině řezu
  (vícepásové typy zatím jako jeden pás); prodloužení vrstev nahoru / dolů se nezapočítává.
- **Okno výkazu** je zatím dialog nad výkresem (jako výkaz v Revitu, ale ne v záložce okna); na výkres
  (list) se výkazy vloží s etapou 7. Prosím o screenshot výkazu / legendy z Arditu – podle něj doladím vzhled.
- **Značka typu v půdorysu:** výchozí poloha uprostřed stěny u referenčního (vnitřního) líce; kroužek
  o poloměru 1,25 × výška popisu. Značka zatím nejde vybrat a táhnout myší – poloha a strana se mění v info
  boxu stěny (a příkazem `wallTag.move`). Nový typ dostane první volnou značku S1, S2…

- **Z7 vlastnosti:** hodnoty na typu + přepis u stěny (Revit), ne jen u instance (Archicad) – typ se
  vyplní jednou. Funkce a „vnější“ jsou nezávislé (obvodová funkce „vnější“ sama nezaškrtne).
  Požární odolnost a neprůzvučnost jsou volný text (bez seznamu tříd podle ČSN); u knihovních typů
  prázdné – hodnoty doplní projektant. Funkce jde do IFC jen jako PredefinedType (obvodová i vnitřní =
  STANDARD, rozliší je IsExternal); vlastní sada vlastností BIM-light zatím není.
- **Jen jádro nosných:** nenosné stěny zmizí úplně i se svými otvory (jako Archicad „Core of Load-bearing
  Elements only“); kóty zůstávají.
- **Kontrola v BIMvision** jsem nemohl udělat sám; export ověřuje knihovna web-ifc v testech (Pset typu
  i instance, PredefinedType). Prosím otevřít export v BIMvision.

- **Filtr rekonstrukce:** volba „podle okna“ z Arditu zatím není (výchozí je Vše); „Nový stav“ ukazuje
  nové stěny červeně, „Plánovaný stav“ normálně. Stav nových prvků se po obnovení stránky vrátí na Nový.
- **Z6 (podrobně v `STAV-steny.md`):** jemná podrobnost = střední + hranice nosného jádra perem řezu;
  pás stěny v půdorysu se dál bere z výšky 1000 mm (ne z roviny řezu); konstrukční zobrazení bez
  „jen jádro nosných“ (Z7). Fáze už nepřepínají grafické přepisy (opraveno filtrem rekonstrukce).
- Rozhraní (Změnit velikost, lekce, UI5, vzhled, UI2) a šrafy: v `docs/STAV-rozhrani.md` a `docs/STAV-srafy.md`.
