# Schodiště a AI – podklady průzkumu: programy a AI (C, D)

Podklad k `docs/navrh-schodiste-ai-2.md` (2026-12-06). Sebrali pomocníci Claude Code z webu; zdroje jsou u každého tvrzení. Kresba podle ČSN a konstrukce jsou v `navrh-schodiste-ai-2-pruzkum.md`.

## Průzkum C – jak se schodiště zadává v zavedených programech

Stav 2026-12-06. Značky zdrojů: **N** = oficiální nápověda, **F** = fórum, **B** = web/blog výrobce,
**O** = vlastní ověření v prohlížeči. „(s)“ = stránku jsem neotevřel, tvrzení je jen ze souhrnu vyhledávače.
Stížnosti jsou parafráze (doslovná citace je jen jedna, u Archicadu).

### 1. Tabulka

| Program | Minimum vstupu | Co dopočítá | Vnitřní model | Atyp | Stížnosti |
|---|---|---|---|---|---|
| **Revit** – po komponentách | Typ schodiště, spodní/horní podlaží, šířka ramene, poloha čáry (location line); pak klikání ramen. Počet stupňů = „Desired Number of Risers“ z výšky [R3s]. U zabíhavého L/U jeden klik (spodní bod), mezerník otáčí, přichytí se ke stěně [R4]. | Výšku stupně (z max. výšky), hloubku stupnice (kalkulátor 2h+b), podestu mezi dvěma rameny (hloubka = šířka ramene) [R2s], napojení na horní výšku [R4], zábradlí. | Stairs → StairsRun 0..n + StairsLanding 0..n + podpory; typ v typu: StairsType (max. výška stupně, min. šířka, typy podpor) → RunType (tloušťky) → LandingType; rameno má BeginsWithRiser/EndsWithRiser, výstupní čáru a obrys [R7][R1]. | Jednotlivé rameno / podestu převést na náčrt: 2 hranice (levá, pravá – nespojené) + čáry podstupnic + volitelná výstupní čára [R5]. Převod je nevratný (jen Undo) a komponenta ztrácí automatické vazby – po změně šířky se podesta sama neupraví [R6s][R5]; min. hloubka/šířka z typu se na náčrt nevztahují [R1]. | Idea „A Stair Tool that actually works“: 260 hlasů, stav jen „Gathering Support“ – schodiště začíná/končí na hraně stupně, zábradlí pak nevychází; kanceláře si dělají vlastní rodiny, jiní modelují v Advance Steel [R9]. Náčrt zabíhavých padá na mezerách/přesazích čar [R10s]. Horní podstupnice zalézá do stropu, „End with Riser“ mate [R11s]. Vícepodlažní schodiště chce stejné výšky podlaží, zábradlí se na přechodu nespojí [R12s]. Zábradlí se láme po ramenech a podestách [R13s]. Výchozí vyvážené zabíhání neodpovídá místní praxi (UK) [R14s]. |
| **Archicad** (Stair Tool od v21) | Lomená základní čára (baseline) kliky jako stěna; poloha čáry vlevo/střed/vpravo; směr nahoru/dolů; vazba na podlaží; typ zlomu pro celé schodiště (automatická podesta / zabíhavé se stejnými úhly / se stejnými šířkami). Kouzelná hůlka vytvoří čáru z obrysu [A2][A3s]. | Dělení stupňů v mezích „Rules and Standards“ (2R+G, min/max); když geometrie a pravidla nejdou dohromady, **Solver** nabídne několik variant s náhledem, co změní [A1][A5s]. Bez zámku základní čáry se ramena sama natáhnou/zkrátí [A3s]. | Stair → segmenty (rameno / podesta / 2 druhy zabíhavých) + zlomy (uzly); pod tím Structure (monolit, nosník, konzola, schodnice – zvlášť pro rameno a podestu) → Tread, Riser (obklad) → Railing zvlášť nástrojem; 2D symbol jsou samostatné GDL prvky [A1]. | (a) 4 metody zabíhání se stejnou šířkou (jeden bod, dva body, hlavní přímky, pomocná výstupní čára), většina × „podstupnice / stupeň uprostřed“ [A4]; (b) Edit mode: existující stupně a konstrukci lze tvarovat jednotlivě, **nové přidat nelze** [A6]. | Vlákno „Stair tool nightmares“ (2018–2023, zamčeno): i jednoduché schodiště trvá hodiny, „why oh why is it so utterly over complicated??“ [A8]. Zabíhavé jako první a poslední stupeň ve v21 nešlo, zaměstnanec výrobce to uznal jako vážný problém použitelnosti (opraveno ve 22) [A8]. Solver nabízí špatná řešení a někdy schodiště nepoloží [A8]. Ve v26 uživatel: tolik ovládání, že je to neovladatelné; jen šipka a nápis NAHORU/DOLŮ je boj [A8]. Symbol: 9 sekcí nastavení × půdorys a podhled, po podlažích [A7]; uživatelé se v tom ztrácejí [A9s]. Úzké U se zabíhavými se nevygeneruje [A10s]. |
| **Allplan** – Stair Modeler | Základní tvar (od 2020 předvolby) + body osy: jeden bod na segment (rameno, podesta, změna směru); výška/počet stupňů/výška stupně navzájem svázané; šířka a poloha osy [L1]. | Délku z hloubky stupnice × počet, 2R+T, průchodnou výšku (volitelně), 2D i 3D prvky (stupnice, podstupnice, deska, schodnice, sloupky) [L1]. | Osa po segmentech + parametry + seznam prvků se záložkami [L1]. | „Free-Form Stair“: **obrys polygonem (až 200 bodů) + výstupní čára zdola nahoru** + úhel prvního stupně [L3]. U točitých 6 metod zabíhání („skew“) [L1]. | Tvar, směr a **počet segmentů po dokončení nejdou změnit** [L1]. Mezi dvěma pevnými body (nástup–výstup) Modeler stupně sám nerozdělí – s podestami potřebuje pevnou hloubku stupnice [L4s]. |
| **Vectorworks** | Konfigurace ze seznamu (přímé, L, U, O, kruhové) + rozměry v dialogu; nebo Vertex mode: lomená čára do 6 vrcholů, řídicí čára vlevo/vpravo [V1]. | Šířku, stranu a délku podle nakreslené hrany; hloubku stupnice a počet stupňů musí uživatel doladit, jinak se schodiště nevytvoří nebo nabídne opravu [V1]. | Jeden parametrický objekt s konfigurací; starý nástroj přejmenován na Custom Stair. | Skoro žádný: Z tvar a 5–6 vrcholů s jinými než pravými úhly nejdou [V1]. | Souhrn bolestí sepsal sám zaměstnanec výrobce (2018): vše začíná z předvolené šablony a dialogu, projektanti chtějí **klikat začátky a konce ramen a klávesou vkládat podesty/zabíhavé** (vzor: Chief Architect); nejde víc než 2 podlaží; zábradlí se kroutí; chybí vlastní tvar jednotlivého stupně; pořád se skáče do dialogu a zpět [V2]. Zabíhavé nesplní normu – nejde řídit výstupní čáru ani min. šířku [V3s]. |
| **Chief Architect / Home Designer** | Tažení myší v půdorysu = rameno; další rameno přichycené na konec [C1][C2]. | Dosah na další podlaží (hlásí „nedosáhne“, tlačítko „Make Best Fit“), počet stupňů, doporučenou hloubku; „Auto Stairwell“ vyřízne otvor ve stropu a dá kolem zábradlí [C2][C3s]. | Úseky schodů + podesty (polygon s automatickou výškou). | Zabíhavé: zaškrtnutí „Make Winders“ u L/U, nebo zakřivený úsek + volba „Winders“; výsledné zabíhavé stupně jsou **podesty upravitelné jako polygony** [C1]. | Zabíhavé přes dialog potřebují uzavřenou místnost (3 stěny) [C1]. |
| **BricsCAD BIM** | 2 kliky: první stupeň na desce, druhý klik tvar (přímé / L / U; klávesy F, Q, Ctrl přepínají) [B1]. | Výšku z desek, výšku stupně nejblíž „ideální“, **otvor v horní desce podle průchodné výšky** [B1]. | Parametrický blok (výška, šířka, délky ramen, podesty). | Jen úprava definice bloku; zabíhavé v nápovědě nejsou [B1]. | – (nehledáno hlouběji) |
| **AutoCAD Architecture** | – | – | – | „Custom stair from linework“: vybrat levou a pravou stranu, (volitelně) výstupní čáru a schodnice, první stupeň, zbylé stupně jako čáry → schodiště [D1]. | Obrys se nesmí křížit, každá čára stupně musí protnout obě strany [D1]. |
| **VisualARQ** | 2 body (začátek, konec); další body = další rameno; výška, počet, hloubka [D2]. | Výšku stupně, podesty mezi rameny, odečet od desek [D2]. | Styl + body + typ úseku (stupně / podesta). | Zabíhavé nápověda neuvádí [D2]. | – |
| **Tekla S71 / Advance Steel / HiCAD** (ocel) | Tekla: 2 body = hrana prvního a posledního stupně [T1]. Advance Steel: začátek+konec, nebo délka+úhel, nebo výška+úhel [T2s]. HiCAD: náčrt schodišťového prostoru nebo bod; pořadí úseků rameno/podesta [T3]. | Rozteč stupňů vzorcem, schodnice, stupně, konzoly, šrouby, svary [T1]; HiCAD kontrola podle DIN 18065 a tlačítko „nastav podle normy“ [T3]. | Makro: geometrie ze 2 bodů + 4–5 karet konstrukce. | Žádný – jen přímá ramena [T1][T3]. | – |
| **StairDesigner** (výroba, dřevo) | Šablona z 6 (přímé, čtvrt/půl obrat, náběhy) nebo 4 s podestou; výška podlaží, směr otáčení, délka a šířka každého ramene [S1]. | Počet a výšku stupňů, šířku stupnice na výstupní čáře, kontrolu 2h+b a průchodné výšky proti otvoru (červeně mimo meze), **zabíhání všech stupňů mezi „pevnými“ stupni**, tvar schodnic, madla, kusovník, šablony 1:1, DXF/CNC [S2][S3]. | Až 7 ramen (délka, šířka, úhel) + podesty + stupně; každý stupeň je buď pevný, nebo zabíhavý [S1][S2][S3]. | Zabíhání se řídí jen 2 koeficienty (blízký/vzdálený) a tím, které stupně označím jako pevné (hranice zóny); k tomu tažení bodů a vlastnosti jednotlivého stupně [S1][S2]. | Otvor ve stropu jde začít jen od hrany výstupního stupně (obchází se fiktivní podestou) [S2]. |
| **Staircon, Compass, SEMA** (výroba) | Jen marketing: předdefinované tvary z databáze, Compass umí zadat stěny, okna, dveře, stropy a šikminy [S4][S5]. | Kontrolu předpisů (průchodná výška, výška stupně), výkresy, DXF/CNC [S4][S5][S6s]. | nezjištěno | nezjištěno | nenalezeno |
| **StairBox StairBuilder** (online, UK) | Pořadí polí: předpis (4 volby) → výška podlaží → výška stropu → **počet stupňů ze seznamu „12 @ 216,7 mm … 17 @ 152,9 mm“** → hloubka stupnice (u každé sklon ve °) → šířka → „přidat obrat vlevo/vpravo“: typ (3 zabíhavé / čtvrtpodesta / půlpodesta / T) + **počet stupňů před obratem** + šířka dalšího ramene [K1]. | Přípustné kombinace podle předpisu, 3D/2D náhled, kontrolu průchodné výšky a otvor, cenu; CAD výkres do 24 h po objednávce [K1]. | Posloupnost: rameno → obrat(typ) → rameno → … | Žádný (cut string, kov = „zavolejte“). | – |
| **Wellhöfer MassBox** (online, DE) | 4 míry: tloušťka stropu, výška, délka a šířka otvoru → typ → dřevo → zábradlí [K3]. | Průchodnou výšku, půdorysnou stopu, šířku nástupu, výběr modelu [K3]. | Katalogový výrobek. | – | – |

### 2. Nutné jádro × balast

**Jádro, které se opakuje úplně všude (7 věcí):**
1. **Výška** – odkud kam (nejlépe vazba na podlaží, jinak číslo).
2. **Začátek a směr výstupu** (spodní bod; nahoru/dolů).
3. **Půdorysná stopa** jedním ze tří způsobů: (a) lomená osa/řídicí čára po úsecích + strana čáry (Archicad, Allplan, Vectorworks Vertex, VisualARQ, Chief Architect); (b) šablona tvaru + délky ramen (StairDesigner, StairBox, BricsCAD); (c) obrys + hrany stupňů nebo výstupní čára (Revit náčrt, ACA, Allplan Free-Form).
4. **Šířka ramene** (výrobní programy ji mají zvlášť pro každé rameno).
5. **Co je v každém zlomu**: podesta, nebo zabíhavé stupně (a kolik).
6. **Jedna volná veličina z trojice počet stupňů – výška stupně – šířka stupnice**; zbytek dopočítá pravidlo 2h+b s mezemi. Nejčitelnější je StairBox: nabídne jen přípustné počty rovnou s výškou stupně.
7. **Kde se rameno dělí** – počet stupňů před zlomem (StairBox), nebo klik (Revit, Archicad).

**Co programy dopočítají samy:** výšku stupně, délky ramen, hloubku podesty, rozvinutí zabíhavých, průchodnou výšku a otvor ve stropu (BricsCAD, Chief Architect, StairDesigner, StairBox), konstrukci, zábradlí, symbol, výkazy a výrobní data.

**Balast (na co si lidé stěžují, ne co potřebují):**
- Symbol půdorysu jako desítky voleb u každého schodiště (Archicad: 9 sekcí × 2 zobrazení × podlaží) [A7][A8].
- Typy v typech (Revit: typ schodiště → typ ramene → typ podesty → typy podpor) [R1][R7].
- Volba matematické metody zabíhání (Archicad 4 metody × 2 varianty) místo výsledku [A4].
- Přepínače „začít/končit podstupnicí“, které rozhodují o napojení na strop [R7][R11s].
- Šablona + dialog místo kreslení (Vectorworks) [V2].
- Nevratná rozhodnutí: tvar a počet segmentů (Allplan) [L1], převod na náčrt (Revit) [R6s].

**Tři způsoby, jak programy drží atyp:**
1. **Náčrt hran** (Revit, ACA, Allplan Free-Form): úplná volnost, ale ztrácí se vazby a pravidla, je křehký (mezera čar = chyba) a nejde zpět.
2. **Parametrické pravidlo** (metody zabíhání v Archicadu, Allplanu): rychlé, ale uživatel bojuje s řešičem a neví, který parametr za co může.
3. **Úprava jednotlivého stupně nad vygenerovaným** (Archicad Edit mode, StairDesigner, Chief Architect – zabíhavé jako polygony): nejbližší tomu, co uživatelé chtějí; slabina je, že přegenerování může úpravy zahodit (nápověda to výslovně neřeší – neověřeno).

**Poznatky použitelné pro náš návrh:**
- Nejmenší „gramatika“ schodiště je posloupnost **rameno → zlom(typ) → rameno** (StairBox) – přesně odpovídá „kde jsou stupně, kde podesta“.
- StairDesigner řeší zabíhání bez metod: **označím pevné stupně, mezi nimi se zabíhá, ladím 1–2 čísly**. Dobrý vzor pro grafické zadání + AI doladění.
- Archicad Solver = při rozporu nabídnout 2–4 varianty s náhledem; tohle je role, kterou může převzít AI (uživatelé si stěžují, že dnešní varianty bývají špatné [A8]).
- Otvor ve stropu a průchodná výška patří k výpočtu schodiště, ne k ruční práci (BricsCAD, Chief Architect, StairDesigner, StairBox).
- Nejhlasitější stížnost u Revitu není zadání, ale **začátek/konec a zábradlí** (napojení na desky, plynulé madlo) [R9] – to má dopočítat program.

### 3. Co se nenašlo a kde jsem hledal

- **Reddit** (r/Revit, r/ArchiCAD, r/bim): nedostupný pro vyhledávač i prohlížeč – žádný zdroj.
- **ArCon / Ardit Designer**: 5 dotazů (CZ, DE, EN) bez výsledku; anglický manuál ArConu existuje jen jako PDF, které se nepodařilo přečíst jako text. Doporučení: screenshoty zadání schodiště přímo od uživatele.
- **Staircon, Compass, SEMA**: jen marketingové stránky (eleco.com, compass-software.de, sema-soft); postup „místnost → šablona → metoda zabíhání“ ani automatické „Verziehung“ nepotvrzeny žádným zdrojem.
- **Treppen-CAD, StairBiz, AutoStair, Trepcad**: nic použitelného.
- **Konfigurátory Treppenmeister, Kenngott, treppen-intercon, Stadler, Rintal, JAP/TimberTech, Stairplan**: stránky 404 / chyba / nenalezeny; Bauhaus 403; Fontanot jen brožura (počet stupňů, překážky, délka otvoru, směr otáčení) [K4s].
- **Edificius**: jen seznam videí, bez textu. **ARCHLine.XP „Stair by boundary“**: 403. **Arkance tip k zabíhavým v Revitu**: za přihlášením.
- **YouTube přepisy**: nečteny. **Revit kalkulátor a značky (cut mark, stair path, čísla stupňů)**: jen zmínky v nápovědě typu [R1], stížnost na číslování a čáru výstupu v [R9].

### 4. Zdroje

Revit: [R1] N https://help.autodesk.com/cloudhelp/2023/ENU/Revit-ArchDesign/files/GUID-E36AE889-D507-4288-90BE-FCE2F120C2B6.htm ·
[R2s] N https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-D35D5189-DFC8-4652-8A96-5AF3D5AF9F5F.htm ·
[R3s] N https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-541EB756-8376-4522-BFA1-141C22346ED8.htm ·
[R4] N https://help.autodesk.com/cloudhelp/2020/ENU/Revit-Model/files/GUID-560F38C4-ECA4-4220-A935-1E29BEDEE923.htm ·
[R5] N https://help.autodesk.com/cloudhelp/2023/ENU/Revit-ArchDesign/files/GUID-0EF16913-06FF-4AA8-B163-52F40849520F.htm ·
[R6s] N https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-E1479F1A-C311-494C-A90A-1CAD3ED7ACE4.htm ·
[R7] N https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-D5F9820D-B548-4600-8739-8029AD3B3B8B.htm ·
[R9] F https://forums.autodesk.com/t5/revit-ideas/a-stair-tool-that-actually-works/idc-p/9669941/highlight/true ·
[R10s] F https://forums.autodesk.com/t5/revit-architecture-forum/help-winder-stairs/m-p/14109830 ·
[R11s] F https://forums.autodesk.com/t5/revit-architecture-forum/top-riser-on-stairs-does-not-connect-properly-to-upper-floor/td-p/12573682 ·
[R12s] F https://forums.autodesk.com/t5/revit-architecture-forum/stairs-with-different-story-levels/m-p/10753913 a https://forums.autodesk.com/t5/revit-architecture-forum/how-to-connect-multistory-stairs-with-different-story-height/m-p/9317227 ·
[R13s] F https://forums.autodesk.com/t5/revit-architecture-forum/make-curved-concrete-staircase-railing/m-p/11833452 ·
[R14s] B https://emea.support.arkance.world/hc/cs/articles/36471275011474-Revit-Tip-Modelling-of-Stair-Winders

Archicad: [A1] N https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-178.htm ·
[A2] N https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-179.htm ·
[A3s] N https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-188.htm ·
[A4] N https://help.graphisoft.com/AC/23/INT/_AC23_Help/040_ElementsVB/040_ElementsVB-189.htm ·
[A5s] N https://help.graphisoft.com/AC/28/INT/_AC28_Help/040_ElementsVB/040_ElementsVB-185.htm ·
[A6] N https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-184.htm ·
[A7] N https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-202.htm ·
[A8] F https://community.graphisoft.com/t5/Modeling/Stair-tool-nightmares/td-p/245052 (strany 1–3) ·
[A9s] F https://community.graphisoft.com/t5/Modeling/Stair-tool-floor-plan-display-settings-not-getting-what-I-want/m-p/343183 ·
[A10s] F https://community.graphisoft.com/t5/Modeling/Stair-Tool-fails-to-generate-U-shaped-winder-stair-with-a-narrow/td-p/701616

Allplan: [L1] N https://help.allplan.com/Allplan/2022-0/1033/Allplan/94871.htm ·
[L3] N https://help.allplan.com/Allplan/2015-0/1033/Allplan/6662.htm ·
[L4s] F https://connect.allplan.com/de/forum/themen/topic/topics/cad-architektur/treppenmodellierer-eingabe-fixpunkt-austritt/page/4.html

Vectorworks: [V1] N https://app-help.vectorworks.net/2025/eng/VW2025_Guide/Stairs/Drawing_a_stair_with_Vertex_mode.htm ·
[V2] F https://forum.vectorworks.net/topic/58406-stair-tool-pain-points/ ·
[V3s] F https://forum.vectorworks.net/index.php?/topic/57661-minimum-number-of-stair-risers/

Ostatní CAD: [C1] N https://www.chiefarchitect.com/support/article/KB-00884/creating-winder-stairs.html ·
[C2] N https://www.homedesignersoftware.com/support/article/KB-00420/creating-a-staircase.html ·
[C3s] N https://chiefarchitect.com/support/article/KB-00757/creating-a-stairwell.html ·
[B1] N https://help.bricsys.com/en-us/document/bricscad-bim/modeling-techniques/stair-tool ·
[D1] N https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Architecture/files/GUID-0B392474-747B-430F-B452-75D504241A5C.htm ·
[D2] N https://help.visualarq.com/architectural-objects/stair/ ·
[T1] N https://help.trimble.com/doc/tekla-structures/2025/macro_s71_help ·
[T2s] N https://help.autodesk.com/cloudhelp/2023/ENU/AdvSteel-Intro/files/GUID-31936902-C2B6-4212-9224-85CDF8EAACE3.htm ·
[T3] N https://help.isdgroup.com/help/1033/2022/hicad/Subsystems/hicadstb/Content/Treppen/Treppenkonfigurator.htm

Výroba a konfigurátory: [S1] N https://wooddesigner.org/help-centre/stairdesigner-basic-design/ ·
[S2] N https://wooddesigner.org/help-centre/stairdesigner-basic-design-continued/ ·
[S3] B https://wooddesigner.org/stairdesigner-software/ ·
[S4] B https://eleco.com/products/staircon/ ·
[S5] B https://www.compass-software.de/treppenbausoftware/treppenkonstruktion ·
[S6s] B https://www.sema-soft.de/en/whats-new/special-offers/2019/bygg-reis-deg-lillestroem/stair-solution/ ·
[K1] O https://www.stairbox.com/stairbuilder (pole přečtena přímo z nástroje, zkušebně přidán jeden obrat) ·
[K3] B https://www.wellhoefer.de/massbox/raumspartreppen.html ·
[K4s] B https://www.netrauta.fi/attachments/products/fontanot/FNT-K24003000/fontanot_magia_esite_englanniksi.pdf

## Průzkum D – jak LLM tvoří geometrii přes nástroje (stav 2025–2026)

Značky: **[P]** = čteno v primárním zdroji, **[S]** = jen z abstraktu / sekundárně / údaj autora nástroje (neověřeno).

### 1. Poznatek → důkaz → důsledek pro návrh nástrojů

| # | Poznatek | Důkaz / zdroj | Co z toho plyne |
|---|---|---|---|
| 1 | Souřadnice psané modelem jsou nejslabší cesta; záměr + výpočet strojem vyhrává. | Holodeck (2024, lidé řadili 4 rozvržení místností): omezení + řešič MRR 0,706, souřadnice od LLM 0,364 ≈ náhodně 0,369 (kolize, mimo hranice) [P] https://arxiv.org/html/2312.09067v2 · Co-Layout (2025): LLM píše omezení, řeší celočíselný program [S] https://arxiv.org/html/2511.12474v1 | Model nikdy nezadává body stupňů. Zadá záměr (tvar, šířka, výška podlaží, kde nástup/výstup, metoda vyvážení); jádro spočítá geometrii. |
| 2 | Parametrický kód je lepší než sekvence příkazů / přímá reprezentace. | CAD-Coder (NeurIPS 2025): CadQuery dává „přímou geometrickou validaci“ [P abstrakt] https://arxiv.org/abs/2505.19713 · Text-to-CadQuery (2025): přesná shoda 58,8 → 69,3 %, Chamfer −48,6 % [S] https://arxiv.org/html/2505.06507v1 · Zoo: opustili text→B-rep, agent Zookeeper píše KCL; „LLM potřebují čitelný kód“ [P] https://zoo.dev/research/zookeeper | Reprezentace schodiště = krátký čitelný parametrický popis (JSON), ne výsledná síť. Tentýž popis je uložený v modelu a jde upravit jedním parametrem. |
| 3 | Smyčka „vygeneruj → zkontroluj → oprav“ pomáhá, ale jen 1–3 kola a rozhoduje přesnost zpětné vazby. | CADCodeVerify (ICLR 2025, 200 objektů): GPT-4 vzdálenost mračna 0,153 → 0,132 s vizuální kontrolou, → 0,102 s přesnou geometrickou zpětnou vazbou; po 2. kole bez zlepšení, někdy horší [P] https://arxiv.org/html/2410.05340v2 · Text2BIM (2024/25, 25 zadání × 3 modely, Solibri 30 pravidel): max 3 kola, vyřešeno ~70 % nalezených problémů [P] https://arxiv.org/html/2408.08054 | Kontrola pravidly musí být součást odpovědi nástroje (ne zvláštní krok, který model vynechá). Počítat se 2–3 koly, pak předat člověku. |
| 4 | Opravy rozbíjejí jiné věci; model „opraví“ smazáním. | Text2BIM: „pilovitý“ počet chyb, agenti mazali stěny, aby zmizela kolize [P] (tamtéž) · AIDL (2025): při chybě řešiče model odstraňuje omezení, záměr se už nevrátí [P] https://arxiv.org/html/2502.09819v1 | Po opravě vracet rozdíl (co se zlepšilo / zhoršilo). Uvolnění požadavku jen výslovným parametrem, a nástroj ho ohlásí. |
| 5 | Chyby jsou geometrické, ne syntaktické; rostou s počtem kroků. | W. Patrick (2025, 25 úloh OpenSCAD, 15 modelů): syntax je malá část chyb; úlohy s 5 operacemi 3–30 %; součást vytažena v kolmé rovině [P] https://willpatrick.xyz/technology/2025/04/23/teaching-llms-how-to-solid-model.html · CADBench (2024, 700 zadání): prostor horší než atributy; Claude 3.5 Sonnet 0,608 vs 0,687 [P] https://arxiv.org/html/2412.14203 | Co nejméně kroků na jedno schodiště (ideálně 1 volání). Orientaci zadávat jmény (výčet), ne úhly a znaménky. |
| 6 | Typická selhání: osy a směr, zrcadlení, vztahy mezi prvky, fyzická omezení. | HN, TrueDuality (2026, FreeCAD MCP): osy obráceně, model si místo snímku „vymýšlí rovnice“; se snímky rozumí problému dobře [P] https://news.ycombinator.com/item?id=50108166 · Text2BIM: poloha dveří/oken, střecha vůči desce; „1D text“ nestačí na 3D [P] · FloorplanQA (2025, JSON půdorysy): mělké dotazy ano, fyzická omezení ne [P abstrakt] https://arxiv.org/abs/2507.07644 · MCP4IFC (2025): stěny nenapojené, otvory chybí [P] https://arxiv.org/html/2511.05533v1 | Vztahy (napojení na desku, podestu, stěnu) řeší jádro. Směr výstupu a točení jako výčty; odpověď vrací odvozené hodnoty slovně („stoupá k severu, točí vpravo“). |
| 7 | Čtení výkresu zpět: text a kóty dobře, počítání značek a prostor špatně. | AECV-Bench (2026, 120 půdorysů): OCR až 0,95, počet dveří/oken 0,40–0,55 [P abstrakt] https://arxiv.org/abs/2601.04819 · DrawingVQA (2026): GPT-4o 48,9 % [S] https://www.alphaxiv.org/abs/2607.15418 · „VLMs are blind“ (2024): průměr 58,57 % na průsečících/překryvech [S] https://arxiv.org/html/2407.06581v4 · Claude docs: lokalizace i počty jen přibližné [P] https://platform.claude.com/docs/en/build-with-claude/vision · MCP4IFC: Sonnet 4.5 73 % na 40 otázkách ze snímků [P] | Obrázek nesmí být jediná kontrola. Počet stupňů, rozměry a porušení pravidel vracet jako data. |
| 8 | Nejlépe funguje obojí: měření z jádra + pohled. | CADSmith (2026, 100 zadání, Claude): průměrný Chamfer 28,37 → 18,19 (jen měření) → 0,74 (měření + vizuální soudce); medián IoU 0,81 → 0,96; obraz nerozliší mm, měření nepozná špatný tvar [P] https://arxiv.org/html/2603.26512 · build123d-mcp: validita 88 → 100 % [S, údaj autora] https://pypi.org/project/build123d-mcp/ | Výchozí odpověď = strukturovaný stav + porušená pravidla; snímek (půdorys s čísly stupňů, řez) na vyžádání pro kontrolu tvaru. |
| 9 | Příliš mnoho nástrojů v kontextu zhoršuje výběr. | Anthropic (2025): hledání nástrojů 77k → 8,7k tokenů, přesnost Opus 4 49 → 74 %, Opus 4.5 79,5 → 88,1 %; nechat načtené 3–5 nejčastějších [P] https://www.anthropic.com/engineering/advanced-tool-use · OpenAI: „méně než 20 funkcí“ na začátku tahu [P] https://developers.openai.com/api/docs/guides/function-calling · RAG-MCP (2025): 13,62 → 43,13 % [S] https://arxiv.org/abs/2505.03275 · MCP4IFC: 50+ nástrojů ≈ 40k tokenů, potřeba bylo <10 [P] | 450 příkazů nevystavovat naráz. Schodiště = malá skupina (5–8) se společnou předponou; zbytek přes vyhledání. |
| 10 | Praxe konverguje k „pár nástrojů + vyhledání + spuštění dávky/kódu“. | archicad-mcp: 4 nástroje nad 173 příkazy (get_docs, execute_script) [P] https://pypi.org/project/archicad-mcp/ · tapir-archicad-mcp: 5 nástrojů nad 848 příkazy [P] https://pypi.org/project/tapir-archicad-mcp/ · Anthropic, kód místo volání: 150k → 2k tokenů v jednom příkladu [S] https://www.anthropic.com/engineering/code-execution-with-mcp · Cloudflare Code Mode: −81 % tokenů [S] https://blog.cloudflare.com/code-mode/ · PTC −37 % tokenů [P] (advanced-tool-use) | Registr s JSON schématy je vhodný základ: `najdi_prikaz`, `schema_prikazu`, `proved_davku` (víc příkazů atomicky, jedno Undo) + vysoké nástroje pro časté úlohy. |
| 11 | Výrobci jsou opatrní: kurátorované nástroje, zápis se souhlasem, žádná tvorba složité geometrie. | Autodesk Revit MCP (2026): 39 nástrojů, bez „spusť kód“, tvoří jen pohledy/výkresy/tabulky, ne prvky [P] https://help.autodesk.com/cloudhelp/ENU/ADSKMCP-RevitMcp/files/revitmcp_tools.html · Graphisoft Archicad 30: 10 skupin, žádná tvorba prvků, vše se schválením [P] https://help.graphisoft.com/AC/30/INT/Topics/001_GettingHelp/AI_Assistant/SupportedMCPTools.html | Tvorba schodiště přes AI je nad rámec toho, co dnes dodávají velcí; náhled a potvrzení jsou standard. |
| 12 | Ovládání přes GUI je slepá ulička. | BIMgent (2025, 25 úloh, Vectorworks): 32 % úspěšnost, základní agenti 0 % [S] https://arxiv.org/html/2506.07217v2 | Základ 6/15 (vše přes registr) je správně. |
| 13 | Jazyk s řešičem omezení zlepší upravitelnost, ale přidá selhání řešiče. | AIDL (2025, 36 zadání × 10, GPT-4o, 2D): CLIP 28,90 vs OpenSCAD 27,32, ale úspěšnost 64 % vs 79 %; bez omezení 94 % [P] | Pro schodiště ne obecný řešič, ale deterministický generátor s uzavřenou sadou parametrů; „nelze splnit“ = chyba s návodem. |
| 14 | Agentovi chybí stav a analýza jako data. | McNeel fórum, G. Petersen (11/2026, Rhino MCP + Claude): volání visí bez stavu, snímky někdy prázdné, analýza jen jako obrázek → agent „pracuje naslepo“ [P] https://discourse.mcneel.com/t/rhino-9-and-grasshopper-2-with-an-ai-agent-wish-list-from-real-work/225061 | Každá kontrola (průchodná výška, šířka na výstupní čáře, 2h+b) musí existovat jako dotaz vracející čísla. |
| 15 | Schodiště: LLM práce chybí; CAD programy řeší zabíhavé stupně pojmenovanou metodou. | Text2BIM schody neumí (experti to označili jako mezeru) [P] · MCP4IFC má `create_stairs()` bez popisu a vyhodnocení [P] · IfcOpenShell: ramena, podesty a zábradlí ručně [S] https://www.github.com/IfcOpenShell/IfcOpenShell/discussions/3116 · Archicad: 4 metody zabíhavých stupňů [S] https://help.graphisoft.com/AC/21/INT/AC21Help/900_ExtraTopics/900_ExtraTopics-1.htm · ideCAD: vyvážení konstantní / lineární / nelineární + min. šířka + počet nevyvážených stupňů [S] https://help.idecad.com/ideCAD/step-balancing-on-a-stair | Vyvážení = výčet metody + 2–3 čísla. Není podle čeho opisovat; nutné vlastní vyhodnocení (sada zadání s ověřitelným výsledkem). |

### 2. Co funguje / co ne

**Funguje**
- Vysoké parametrické nástroje se zabudovanými pravidly (Text2BIM: 26 funkcí obalujících nízké API s pravidly návrhu; Claude Sonnet 4 prošel kontrolou u většiny zadání na 1,00).
- Odpověď s měřením z jádra a seznamem porušených pravidel; snímek jako doplněk (CADSmith, CADCodeVerify).
- Krátká smyčka oprav (2–3 kola) s nezávislou kontrolou; CADSmith používá jako soudce jiný model než autora.
- Malé kroky s průběžnou kontrolou u volného modelování (build123d-mcp, zkušenost z HN u OpenSCAD: úprava parametrů existujícího kódu jde lépe než celý tvar naráz – https://news.ycombinator.com/item?id=49984349).
- Zadání s měřenými požadavky předem, volnost v návrhu (TrueDuality).
- Vyhledání nástrojů na vyžádání a příklady volání v popisu (Anthropic: přesnost složitých parametrů 72 → 90 %).

**Nefunguje / riziko**
- Přímé souřadnice, úhly a znaménka od modelu; dlouhé řetězce operací.
- Kontrola jen pohledem: počty a milimetry z obrázku jsou nespolehlivé; tři pevné pohledy přehlédnou malé mezery (CADSmith).
- Model se kontrole vyhýbá, když je dobrovolná (TrueDuality) → musí být v odpovědi automaticky.
- Více než 2–3 kola oprav: bez zlepšení nebo zhoršení (CADCodeVerify; Text2BIM).
- Stovky nástrojů v kontextu; jeden obecný „spusť kód“ bez ochrany (Blender MCP – varování blender.org, https://github.com/ahujasid/blender-mcp).
- Ovládání přes GUI (BIMgent).

### 3. Zásady návrhu nástrojů (pro schodiště)

Zdroje zásad: Anthropic „Writing effective tools for agents“ (2025) https://www.anthropic.com/engineering/writing-tools-for-agents , „Advanced tool use“, OpenAI function calling, specifikace MCP https://modelcontextprotocol.io/specification/2025-06-18/server/tools .

1. **Záměr dovnitř, odvozené ven.** Vstup: tvar (výčet), výška podlaží nebo vazba na podlaží, šířka ramene, nástup (bod + směr jako výčet), smysl točení, metoda vyvážení, konstrukce. Výstup: počet a výška stupňů, šířka stupně, 2h+b, sklon, délka výstupní čáry, obrys, průchodná výška.
2. **Jedno volání = celé platné schodiště**; úprava = změna jednoho parametru téhož popisu (ne mazání a nová tvorba).
3. **Validace v odpovědi vždy**: seznam porušení `{pravidlo, kde (číslo stupně), naměřeno, mez, návrh opravy}`. Chyba říká, co změnit, s příkladem platného vstupu (Anthropic: použitelné chyby místo kódů).
4. **Náhled bez zápisu** (`dry_run`): stejný výstup, model se nemění; u nástroje vyznačit, zda čte, nebo ničí (anotace MCP `readOnlyHint`, `destructiveHint`, `idempotentHint`).
5. **Nemožné stavy nejdou zapsat**: výčty a struktura místo volných čísel a dvojic přepínačů (OpenAI); jednoznačné názvy parametrů včetně jednotky (`sirka_ramene_mm`).
6. **Nenutit model počítat, co umí kód** (OpenAI): počet stupňů z výšky, vyvážení, napojení na desku dělá jádro; model může hodnotu přepsat.
7. **Stručná odpověď s volbou podrobnosti** (`strucne` / `podrobne`; Anthropic: stručná ≈ třetina tokenů); seznam všech stupňů se souřadnicemi jen v podrobné.
8. **Čitelné identifikátory**: stupně číslovat 1…n, ramena A/B; GlobalId jen když je potřeba pro další volání.
9. **Snímek na vyžádání**: půdorys s čísly stupňů a výstupní čarou + řez; vždy spolu s daty, nikdy místo nich.
10. **Málo nástrojů se společnou předponou** (např. `schodiste_navrhni`, `_uprav`, `_zkontroluj`, `_popis`, `_snimek`); ostatní příkazy registru přes vyhledání; 3–5 nejčastějších stále načtených.
11. **Příklady v popisu** (2–3 typická volání: přímé, tvar L s podestou, zabíhavé) a slovník pojmů – popis psát jako pro nového kolegu.
12. **Vyhodnocení na reálných úlohách** (Anthropic: úlohy na desítky volání, ověřitelný výsledek, sledovat počet volání, tokeny a chyby parametrů; přepisy dát modelu k návrhu úprav).
13. **Idempotence a Undo**: opakované volání se stejným vstupem nedá druhé schodiště; dávka = jeden krok Undo.

### 4. Co se nenašlo / neověřeno

- Žádná práce ani nástroj, kde LLM prokazatelně navrhuje schodiště (měřená úspěšnost); žádný zveřejněný algoritmus vyvážení zabíhavých stupňů mimo nápovědy programů a patent US 6,845,595 (nečten).
- „Text-to-IFC“ jako samostatná práce; Hypar, Speckle + LLM; MCP pro Fusion 360, Onshape, SketchUp, AutoCAD – nedohledáno v tomto kole.
- Přímé měřené srovnání „obrázek × strukturovaný popis × obojí“ pro půdorys / BIM (jen pro strojírenské díly – CADSmith, CADCodeVerify).
- Srovnání úrovní nástrojů (málo vysokých × stovky nízkých × kód) měřené na CAD/BIM – jen obecná čísla výrobců a volba autorů serverů bez zdůvodnění.
- Jen sekundárně: Query2CAD (2024, FreeCAD makra, 95,23 % na lehkých úlohách s GPT-4 Turbo, https://arxiv.org/abs/2406.00144), NADIA (2024, 83,33 %), 3D-PreMise, CAD-Recode (obrácená úloha: mračno → kód), čísla RAG-MCP, DrawingVQA po modelech, Text-to-CadQuery.
- Blog Autodesku k Revit MCP nešel načíst (403); počty nástrojů komunitních serverů (Blender ~22, Revit „102“) se ve zdrojích liší.
- Všechna čísla o vidění jsou z modelů 2024 až počátku 2026; pro současné modely (Fable 5.x) měření na výkresech nenalezeno.
