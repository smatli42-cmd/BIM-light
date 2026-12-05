# Schodiště a AI – podklady průzkumu: kresba podle ČSN a konstrukce (A, B)

Podklad k `docs/navrh-schodiste-ai-2.md` (2026-12-06). Sebrali pomocníci Claude Code z webu; zdroje jsou u každého tvrzení. Programy a AI jsou v `navrh-schodiste-ai-2-pruzkum-programy-ai.md`.

## Průzkum A – kreslení schodišť v českých výkresech (ČSN 01 3420, ČSN 73 4130, praxe)

Značení jistoty: **[N]** = text přebírající doslova ČSN 01 3420 (dva nezávislé zdroje se shodují slovo od slova: Z1, Z2), **[S]** = skripta / učební materiál, **[O]** = jen z obrázku, **[P]** = skutečný výkres z praxe.
Pozor na názvy čar: v ČSN 01 3420 je „tlustá“ = střední tloušťka (velmi tlustá : tlustá : tenká = 4 : 2 : 1; poměr jen z úryvku vyhledávače k Z14). Hrany v pohledu = „tlustá“, obrys řezu = „velmi tlustá“.

### 1. Půdorys

**Rovina řezu [N, Z1/Z2]**
- Schodiště přes celou výšku podlaží, 1–2 ramena: řezová rovina „přibližně ve 2/3 výšky zobrazovaného podlaží“ – přetíná výstupní rameno, mezipodesta je v pohledu shora. (Ne 1000–1200 mm; pevná výška v mm se nenašla.)
- Více než 2 ramena: průměty se nekryjí → řez posledním (výstupním) ramenem; kryjí se → víc půdorysů.
- Schodiště, které nepřekonává celou výšku podlaží (vyrovnávací): bez řezu, celé v pohledu shora, tlustou plnou + výstupní čára + kóty (Z3 příklad „4x165x300“, čísla 1 a 4).

**Čára zlomu [N]**: „průsečnicí tenkou plnou čarou se zlomy, přetínající schodišťové rameno pod úhlem 30“°. U zakřivených ramen musí průsečnice protínat hrany stupňů (vede od vřetene ven). Z2 dodává: v jasných případech lze zlomy vynechat, u zakřivených zlom vždy (Z2 má překlep „3°“). [O] Úhel 30° je vůči hranám stupňů (čára přejde 2–3 stupně přes šířku ramene), jeden zlom („blesk“) uprostřed. [P, Z12] ArchiCAD kreslí dvojitou šikmou čáru bez zlomu.

**Pod rovinou řezu (pohled shora) [N]**
- Tlustá plná: hrany obrysu ramen (zrcadla), obrysy viditelných schodnic, hrany stupňů, rozhraní jalový stupeň/podlaha, schematické zábradlí.
- Tlustá čárkovaná: uložení stupňů ve zdi, zakryté hrany schodnic, podest, podestových trámů.
- Zábradlí: 3 schémata – a) na schodnicích, b) na stupních, c) na čelech stupňů (mimo stupně v zrcadle). [O] Úzký obdélník (dvojčára) kolem zrcadla, od prvního stupně jednoho ramene po poslední druhého.

**Nad rovinou řezu [N]**
- Tlustá čerchovaná: viditelné (zespodu) hrany obrysu ramene, podesty, schodnic a stupňů (např. deskových).
- Tlustá čerchovaná se dvěma tečkami: zakryté hrany stupňů.
- Nekreslí se: rozhraní jalový/výstupní stupeň–podlaha, uložení stupňů, zábradlí.
- [S, Z3] Průsečnice ramene a podesty, podestový trám nad řezem – tlustá čerchovaná.

**Rameno z nižšího podlaží (pod uříznutým ramenem) [N]**: viditelné části tlustou plnou jako pod řezem; zakryté části a uložení stupňů se nekreslí. [S, Z3]: kryje-li se hrana nad řezem s hranou v pohledu, výsledek je tlustá plná. [O, Z3 1.NP]: za zlomem jsou hrany stupňů horního ramene čerchované a pod nimi plně stupně ramene ze suterénu.

**Výstupní čára [N]**: „tenkou plnou čarou a označí se kroužkem na hraně prvního (nástupního) stupně a šipkou na hraně posledního (výstupního) stupně“ zobrazovaného ramene. Tedy každé rameno má vlastní čáru; šipka míří vždy ve směru výstupu (plyne z definice; věta „vždy nahoru“ se výslovně nenašla, všechny příklady tak jsou). Polovina kroužku: schodiště vede jen do zobrazovaného podlaží a průmět volné hrany podesty se kryje s hranou nástupního stupně pod ní.
- [O] Kroužek má střed na hraně nástupního stupně (malý, prázdný), šipka otevřená (dvě čárky), hrot na hraně výstupního stupně = hraně podesty. Čára probíhá i částí nad řezem.
- Poloha: přímé rameno v ose. Zakřivené – od VNĚJŠÍHO okraje: B ≤ 900 → 300 mm; 901–1200 → 400 mm; 1201–1800 → B/3; > 1800 → B/2 (Z5 tabulka, Z9, Z8). Novější zdroje k ČSN 73 4130:2010: „ve vzdálenosti 1/3 šířky ramene od vnější hrany oblouku“ (Z6, Z7). Smíšené rameno se řídí zakřivenou částí (Z6). Údaj „od vnitřního okraje“ se nepotvrdil.

**Číslování [N]**: stupně (výšky) celého schodiště se číslují průběžně od prvního nástupního stupně v nejnižším podlaží; jalové se nečíslují. V půdorysu jen stupně zobrazovaného podlaží. Číslo se píše „k hraně prvního (nástupního) stupně a k hraně posledního (výstupního) stupně v každém rameni“ – [O] vedle kroužku a vedle šipky (Z3: suterén 1/8, 9/16; 1.NP 17/25, 26/34; Z10: 18/26, 27/35).

**Popis ramene**
- [N] V půdorysu jen když není v jiném zobrazení: „součinem výšky x šířky … zápisem nad výstupní čarou“ (např. 167x290; jalové se neuvádějí).
- [N] Charakteristika ramene (uvedena u řezu): „počet výšek stupňů … x výška stupně x šířka stupně (n x h x b)“, např. 8x167x290; odlišný výstupní stupeň: 8x167x290+167x240.
- [S, Z3] V půdorysu se píše celý součin nad výstupní čáru: „9x165x300“.
- [P, Z12] Rozpor v praxi: bakalářský projekt FA ČVUT píše „7 x 280 x 160“ (n × b × h). Program by měl umět obě pořadí, výchozí n × h × b.

**Kóty v půdorysu [N]**: délkové – délka a šířka schodišťového prostoru, podest, ramen, zrcadla, šířka jalových a výstupních stupňů; relativní výškové kóty podlah podest viditelných shora ([O] v rámečku, např. „+1,485“, „0,000“). [O] Délka ramene jednou kótou (např. 2 400 = 8×300), šířka výstupního stupně zvlášť s odkazem (podtržená „300“).

**Zjednodušené (schematické) kreslení [N?, jen Z2, měřítko zdroj neuvádí]**: průnik řezové roviny tenkou plnou napříč ramenem; hrany stupňů a obrysy pod řezem tenkou plnou; obrysy ramen nad řezem tenkou čerchovanou; výstupní čára tenkou plnou.

### 2. Řez

- [N] Řezová rovina má objasnit výškové poměry (podchodná, průchodná výška, tvar stupňů); u víceramenných přímých se vede nástupním ramenem, ostatní ramena v pohledu. [S, Z4] Jednoramenné v ose; smíšené podél schodišťové stěny; „Křivočaré (točité) schodiště se kreslí vždy v pohledu“.
- Čáry [N + S Z4]: obrysy konstrukcí v řezu – velmi tlustá plná; rozhraní konstrukcí/materiálů v ploše řezu (i mezi stupni a deskou) – tlustá plná; obrysy a hrany v pohledu (ramena, obrys zábradlí) – tlustá plná; zakryté hrany (rameno za vřetenovou zdí) – tlustá čárkovaná; zábradlí schematicky obrysem; materiál v řezu šrafou.
- [O, Z1, Z4, Z12] Řezané rameno a podesta: šrafa ŽB, tlustý obrys; rameno v pohledu: lomená čára stupňů + spodní líc.
- Kóty [N]: délkové – světlé výšky podlaží, poloha podest, výšky překonané rameny ([S] + tloušťky stropů a podlah, konstrukční výšky); relativní výškové kóty podlah všech podest a mezipodest, popř. nosných konstrukcí ([O] čistá i hrubá: +4,500 / +4,350).
- Popis ramene n x h x b u každého ramene, [S] rovnoběžně se sklonem ramene; číslování první/poslední stupeň každého ramene průběžně přes celý dům.
- Řetězec „10 × 175 = 1750“ se ve zdrojích nenašel; praxe (Z12) kótuje výšku ramene jedním číslem (např. 1 120) + popis ramene.
- Zjednodušeně [jen Z2]: řezaná ramena a podesty bez stupňů, plocha se „zpravidla vyčerní“; ramena v pohledu dvěma tenkými čarami.

### 3. Hodnoty ČSN 73 4130 (2010) a vyhl. 268/2009

- 2h + b = 630 mm; smí být 600–650 (čl. 9.1.6 dle Z6); Praha 610–650 (Z6). Doplňkově b − h = 120 (Z5, Z8).
- Výška stupně: optimum 150–180 (2010, bez rozlišení účelu – Z7); starší tabulka max. dle stavby: RD 200, BD 180, občanské 160, zdravotnické 150, vnější 150, pomocné 210 (Z9, text z normy 1985). Bezbariérové h ≤ 160, b ≥ 310 (Z6, Z7).
- Šířka stupně na výstupní čáře ≥ 210, stupnice ≥ 250 (čl. 9.1.8). Kosé a zvláštní stupně v nejužším místě ≥ 130 (Z8 s odkazem na vyhl. 268, Z13).
- Počet výšek v rameni: 3–18 (čl. 9.1.4); doporučeno max. 16, bezbariérové max. 16 (Z6, Z7). Starší znění: 16, RD a pomocná 18 (Z9). Shromažďovací prostory podesta po 15 stupních. 1–2 stupně nejsou rameno (vyrovnávací stupně).
- Sklon: RD ≤ 35° (≤ 41° při konstr. výšce ≤ 3000); BD 25–35° (bez výtahu ≤ 33° dle ČSN 73 4301); bezbariérové ≤ 28° (Z6, Z7). Třídění: rampa 0–7°, rampové 7–20°, mírné 20–25°, běžné 25–35°, strmé 35–45°, žebříkové 45–58°, žebříky nad 58° (Z7, Z8).
- Průchodná šířka: RD hlavní ≥ 900, pomocné/vedlejší ≥ 750, BD ≥ 1100, bezbariérové ≥ 1500, žebříkové ≥ 550 (čl. 6.6.4 dle Z6; Z8). Zábradlí/madlo smí zasahovat max. 100 mm (50 + 50 při obou stranách); mezera rameno–stěna max. 50 (Z7).
- Podesty: mezipodlažní ≥ B; podlažní ≥ B + 100 až 200 (čl. 7.4.1, 7.4.2); vložená podesta délka n × 630 + b (Z5, Z7, Z9); dveře mimo podestu: zárubeň ≥ 350 od hrany stupně (Z7; starší 300 – Z9, Z2).
- Podchodná h1 = 1500 + 750/cos α, min. 2100 (RD, byty, pomocná); průchodná h2 = 750 + 1500·cos α, min. 1950 (Z7, Z5, Z8) × 1900 (Z9, Z10, Z2 – starší znění). Rozpor zapsán záměrně.
- Zábradlí/madlo: madlo přesah 150 mm před první a za poslední stupeň; madlo oboustranně u B > 1650, u točitých > 1100; výšky zábradlí 900/1000/1100/1200 dle hloubky; mezery ≤ 120 (Z8).
- Hrana stupně: zaoblení r ≤ 10, zkosení ≤ 25 × 5 (Z8, Z9). Přesah stupnice: jen údaj max. 25 mm u šikmé podstupnice při změnách bezbariérových staveb (Z6); obecná hodnota se nenašla.
- Rampy: sklon max. 1:12, do 3 m délky 1:8; bezbariérová 1:16, šířka 1500 (starší 1300), podesta po 9 m délky 1500, vodicí tyč 250 mm (Z6, Z9, Z13). Vnější podesty sklon max. 7 %.

### 4. Měřítka a materiály

- Učebnice Doseděl (Čítanka) má pro schodiště jedinou kapitolu „Kreslení v měřítkách 1 : 100 a 1 : 50“ (půdorys, výstupní čára, svislý řez, číslování, kótování) – stejná pravidla pro obě měřítka (Z15, jen obsah knihy). Školní vzory 1:50 (Z3, Z4, Z2).
- Menší měřítko / studie: schematická varianta z Z2 (tenké čáry, řez bez stupňů vyčerněný). Hranice měřítka se nepodařilo ověřit.
- Výkres tvaru (statika, ČVUT Z11, [P] Z12): monolitické schodiště celé se sklopenými řezy; hrany stupňů nad úrovní bednění tence čárkovaně; prefabrikované rameno zvlášť 1:20–1:50 s kótami; výškové kóty horního i spodního líce.
- Dřevěné/ocelové schodnicové: v půdorysu navíc obrysy viditelných schodnic (tlustá plná), zakryté hrany schodnic čárkovaně, zábradlí „na schodnicích“ [N]. Pravidla pro detail 1:20/1:10 a pro skrytou podstupnici pod přesahem se nenašla (obecné pravidlo: zakrytá hrana = čárkovaně).

### 5. Speciální případy

- Točité/zakřivené v půdorysu [N, O]: hrany stupňů radiálně, výstupní čára oblouk s kroužkem a šipkou, průsečnice se zlomem vede od vřetene ven a protíná hrany stupňů, část nad řezem čerchovaně; v řezu vždy pohled (Z4).
- Zabíhavé (kosé) stupně: na výstupní čáře stejná šířka b, měřená jako tětiva oblouku (Z17), min. 130 v nejužším místě. Grafická konstrukce „rozvinutí stupňů“ jen jako obrázek [O, Z8 s. 68]: hrany kosých stupňů se prodlouží na pomocnou přímku, kde se vynášejí dílky; vložené odpočívadlo délky 630 + b; přímé stupně na začátku a konci. Metody v softwaru (Allplan, Z16): rovnoměrná, lineární, harmonická, jeden bod, dva body, hlavní linie.
- Rampa [N, Z2]: kreslí se a kótuje jako schodiště, schematicky; sklon „1:X“, v % nebo ve stupních nad výstupní čarou v půdorysu, v řezu za značkou trojúhelníku orientovanou po spádu.
- Vyrovnávací schodiště: viz 1 (bez řezu). 1–2 stupně = vyrovnávací stupně, ne rameno.
- Venkovní na terén: jen hodnoty (viz 3), zvláštní pravidla kresby se nenašla.

### Zdroje

- Z1 „Zakreslování schodišť – Pozemní stavitelství I“ (12 snímků, text a obrázky z ČSN 01 3420): http://sibilla.sk/wp-content/uploads/2015/09/Zakreslov%C3%A1n%C3%AD-schodi%C5%A1%C5%A51.pdf (čteno přes https://web.archive.org/web/2id_/…).
- Z2 VŠB FAST, Pozemní stavitelství II – Schodiště a rampy, kap. 2.4 „Zakreslování schodiště dle ČSN 01 3420“: http://fast10.vsb.cz/studijni-materialy/ps2/schodiste.html (archiv https://web.archive.org/web/20221127020715/…; obrázky v archivu chybí).
- Z3 SPŠ Příbram, Zobrazování schodišť v půdorysu (text + vzorové půdorysy suterén/1.NP): https://www.spspb.cz/wp-content/uploads/2021/01/VY_32_INOVACE2_SV_POS_04.pdf
- Z4 tamtéž – svislý řez: …/VY_32_INOVACE2_SV_POS_05.pdf; praktický příklad (půdorysy 4 podlaží + řez 1:50): …/VY_32_INOVACE2_SV_POS_06.pdf
- Z5 tamtéž – návrh parametrů (tabulka polohy výstupní čáry): …/VY_32_INOVACE2_SV_POS_03.pdf
- Z6 TS ČKAIT 02-2021 Geometrická přesnost schodišť (tabulky požadavků s čísly článků ČSN 73 4130:2010): https://profesis.ckait.cz/wp-content/uploads/2020/07/ts-ckait-02-2021.pdf
- Z7 ČVUT FSv K124, PS01 Schodiště 1 (Pazderka): https://kps.fsv.cvut.cz/upload/files/ps01-14-schodit1.pdf
- Z8 MENDELU, Konstrukce spojující různé výškové úrovně (články ČSN 73 4130, zábradlí, rozvinutí stupňů): https://fraxinus.mendelu.cz/vyuka/soubory/TMZD_BC/Povinne_volitelne_predmety/Vyrobni_objekty/TECHNICK%c3%89%20PO%c5%bdADAVKY%20NA%20OBJEKTY%20Z%20HLEDISKA%20BEZPE%c4%8cNOSTI%20P%c5%98I%20U%c5%bd%c3%8dV%c3%81N%c3%8d.pdf
- Z9 Dashöfer, Schodiště a rampy (2010, hodnoty zčásti ze starší normy): https://www.dashofer.cz/download/ukazky/BBS2_07_06_01.pdf; VUT Kacálek: https://www.fce.vutbr.cz/PST/kacalek.p/BH003/prednaska/03%20uvod_schodiste_rozdeleni.pdf
- Z10 VUT FAST BH02, Návrh schodiště (postup + vzorový půdorys s číslováním 18/26, 27/35): https://www.fce.vutbr.cz/PST/bstud/BH02_2015/S10_navrh_schodiste.pdf
- Z11 ČVUT FSv, výkres tvaru schodiště: https://people.fsv.cvut.cz/~holanjak/vyuka/BK01/prezentace/ZS24/cv11.pdf
- Z12 [P] Bakalářská práce FA ČVUT 2019, bytový dům (ArchiCAD; půdorysy s. 27–31, řez s. 34, výkres tvaru schodiště s. 62): https://www.fa.cvut.cz/galerie/diplomove-prace/2019-0-tomas-konverze-strahovskeho-stadionu-bytovy-dum-80093/f5-bp-2019-lajsky-tomas-bp-lajsky.pdf
- Z13 VUT Novotný (rampy, zábradlí): https://www.fce.vutbr.cz/PST/novotny.m/07.Schodiste_rampy.pdf; SŠ stavební (stupně): https://www.stavskola.cz/userfiles/file/stavskola/materialy-ke-studiu/pozemni_stavitelstvi/charamza/POS2/Schodiste-stupne_a_podesty.pdf
- Z14 VUT, čáry a šrafy (nečteno, jen úryvek): https://www.fce.vutbr.cz/pst/hlavsa.p/AH01_vykresyCaryPismoSrafy.pdf
- Z15 Obsah učebnice (Doseděl): https://www.obalkyknih.cz/file/toc/968713/pdf
- Z16 Allplan nápověda: https://help.allplan.com/Allplan/2022-0/1051/Allplan/94958.htm
- Z17 Co je výstupní čára (web výrobce): https://www.hobbytec.cz/co-je-to-vystupni-cara/

### Co se nenašlo a kde jsem hledal

- Originál ČSN 01 3420 ani ČSN 73 4130 (placené); texty jsou z převzatých kopií (Z1, Z2 se shodují doslova) a z TS ČKAIT.
- Výška roviny řezu v mm, pravidlo „šipka vždy nahoru“ slovy, měřítko, od kterého platí schematická varianta, kótování výšek řetězcem n × h = výška.
- Obecný max. přesah stupnice; kresba podstupnice pod přesahem; pravidla detailu 1:20/1:10; kresba dřevěného/ocelového schodiště nad rámec schodnic.
- Popsaná metoda dělení zabíhavých stupňů (úměrné dělení, kruhová) v českém textu – jen obrázek Z8 a metody Allplanu.
- Hledáno: ČVUT FSv/FA, VUT, VŠB, MENDELU, SPŠ (DUM), ČKAIT, tzb-info, estav, Dashöfer, wikipedie, nápověda ArchiCAD/Allplan, web.archive.org. Nedostupné: docplayer.cz, slideplayer.cz, otto.vsb.cz, Studocu, obrázky VŠB v archivu.

## Průzkum B – konstrukce schodišť z praxe (díly, tvary, proměnné)

Rozměry v mm. Druh zdroje: **K** katalog / TL / web výrobce, **E** evropské technické posouzení konkrétního systému (ETA, minima výrobce), **Č** článek / skripta, **F** fórum / poptávky. „(výtah)“ = jen úryvek vyhledávače. Tabulky ETA se z PDF četly rozsypaně – uvedeno jen jednoznačné, před zadáním do kódu ověřit v PDF. Zdroje [n] na konci.

### (a) Konstrukce → díly

| Konstrukce | Díly |
|---|---|
| ŽB monolit deskový | deska ramene, podesta / mezipodesta, (ozub), akustické prvky (rameno–podesta, rameno–deska, spárová deska u stěny), obklad (stupnice, podstupnice, sokl), zábradlí |
| ŽB schodnicový / lomenicový | + schodnice ŽB; lomenice = deska kopírující stupně |
| ŽB prefa | rameno (i s přibetonovanou podestou), podesta, ozuby + ložiska, úchyty; nebo schodnice + desky stupňů; vřetenový stupeň s prstencem na trubce |
| Dřevo zadlabané | 2 schodnice (stěnová + volná), stupnice, podstupnice (volitelně), sloupky, madlo, výplně, schodišťové svorníky, kotvy do stěny |
| Dřevo sedlové / středová schodnice | zubová schodnice pod stupni (1–2), stupnice, výplně zábradlí vrtané do stupnic |
| Svorníkové, třmenové | stupnice, nosné svorníky s distančním pouzdrem, stěnové kotvy v pružném pouzdru (nebo třmeny), případně stěnová schodnice |
| Zavěšené (harfa) | stupně nesené pruty zábradlí / táhly, u stěny kotvy |
| Ocel schodnicové | schodnice z plechu (rovná / zubová) + navařené konzoly, nebo dvojice nosníků pod stupni; čelní a patní deska; stupně |
| Ocel páteřové | jekl + konzoly pod stupni, čelní a patní deska |
| Konzolové | stupeň = ocelový box s obkladem + kotvy do ŽB stěny, nebo sloupky / schodnice skryté ve stěně |
| Lomenicové dřevo / plech | stupnice + podstupnice tuze spojené, stěnové kotvy, na volné straně závěs |
| Vřetenové | vřeteno (trubka), stupně s pouzdrem / distanční kroužky, výstupní podesta, vnější zábradlí nebo schodnice |
| Mlynářské, střídavé, půdní | 2 bočnice + stupně; půdní: rám, víko, žebřík 3–4 díly nebo nůžky |
| Venkovní | blokové stupně na loži; schodnice + desky; ocel: schodnice, stupně a podesta z pororoštu, stojky |

### (b) Díly → tvary, proměnné, hodnoty

| Díl | Tvary / proměnné | Hodnoty | Zdroj |
|---|---|---|---|
| Schodnice dřevo zadlabaná | rovná; poloha stěnová / volná; tl. × výška | 45 (s podstupnicí) / 50 (bez); systém Hasler 40 × 265…300; CZ praxe 40 nebo 50; svorníkový systém 44 × 240…310 | [1]K [2]E [9][6]K [3]E |
| Zadlabání stupně | hloubka drážky | 15; „asi 1/3“ (≈13 u tl. 40); „asi do poloviny“ | [10]K [8]K [9]K |
| Schodnice dřevo sedlová | zubová, pod stupni; mezera stupně od stěny | min. tl. 55; nezadlabaný systém 45 × 265…300; mezera cca 30 | [1]K [2]E [9]K |
| Typ schodnice volí se **zvlášť vnitřní a vnější** | zadlabaná, sedlová, distanční trubky Ø 42,4, nesené výplní zábradlí, kovová sedlová / zadlabaná / zubová tl. 12, lepené sklo | – | [10]K |
| Schodnice ocel plech | rovná, zubová (pila), kombinace (vně rovná, u stěny zubová) | plech 8–10 s navařenými konzolami, šířka ramene do 920; kovová tl. 12; systémy 12 × 240…310, 16 × 100…140, 20 × 120/140; atypy točité 10/12/15 | [6]K [10]K [22]E [23]E [24]K |
| Dvojice nosníků pod stupni | jekl | 60/40, 80/40 „nebo dle statiky“ | [6]K |
| Páteř (mono) | jekl + konzola na každý stupeň | US: 203×152×4,8, konzola plech 6,4, desky 9,5; vyložení stupně od osy max. 686; CZ: „masivní jekl“ bez rozměru | [25]K [26]K |
| Stupnice dřevo | obdélník / kosá / zabíhavá; tl., přesah, hrana | 43 (s podstupnicí) / 50 (bez); CZ 40 nebo 50; systémy 40–45; svorníkové a lomenicové ≥ 54; kity 27–35; hrana R 9,5 nebo zkosení 5 | [1][9][6]K [2][3][4]E [14][8]K |
| Přesah stupnice (podtržení) | – | 30–50 (glosář výrobce); s podstupnicí i 0; ocel venkovní ≥ 10 | [7]K [3][4]E [27]K |
| Podstupnice | ano / ne / poloviční (dětská pojistka) | 18–20; drážka ve stupnici 18 × 10; lomenice 54 | [8]K [20]Č [14]K [4]E |
| Stupeň ocelový | pororošt, plech, vana s dlažbou, sklo | pororošt 600–1200 × 240/270/305, bočnice 70 s otvorem + oválem; plech 2–4; sklo 3 tabule 27–41, uložení ≥ 30; vana: jen „typ BW vydlážděný“ bez čísel | [27][28]K [29]K [6]K |
| Stupeň konzolový | ocelový box + obklad | min. 70 × 230 (jiné systémy 46 × 320, 48 × 250); stěna beton ≥ C20/25, tl. ≥ 180; šířka ramene 500–1000 | [5][30][31]E |
| Svorník / stěnová kotva | průměr, zapuštění | svorník Ø 12 v pouzdru Ø 40; kotva Ø 16, do stěny 55, do stupně 80; lomenice kotva Ø 25 / 80 | [3][4]E |
| Kotvení nahoře / dole | čelní deska, úhelník, patka | „ukončení stropu“ úhelník do 120; plech tl. 6 do výšky 400; dřevěná schodnice se zavěsí na hranu stropu, dole kluzně nebo o blokový stupeň | [6]K [17]Č |
| Akustika | pružné vložky v kotvení | elastomer v kotvách, pásky mezi schodnicí a stupněm; ŽB viz Tronsole | [7][6]K |
| Deska ŽB ramene, podesta | tl., šířka, n × h/b | příklad rameno 150, podesty 220; prefa deska od 140; h 150–220, b 210–320 | [32]Č [33]K |
| Ozub rameno–podesta | šířka, výšky | šířka 130–160, ozub ramene ≥ 80, podesty ≥ 100 | [34]K |
| Tronsole (Schöck) | T rameno–podesta bez ozubu; F s ozubem (prefa); B rameno–deska; L spárová deska u stěny; Q / P bodově do stěny; Z podesta–stěna | T: spára 14, výška 160–320; F: spára 10–15, ložisko tl. 15; B: š. 350/600; L: tl. 15 (u prefa spáru ≥ 20); Q / P: spára ≤ 50 | [34]–[38]K |
| Obklad ŽB | stupnice + podstupnice + sokl | dlažba 10, schodovka 298×598×10, sokl v. 95; kámen 30/20 (i 20–100); dřevo 40–50/20, na obklad i 28–30; guma 3–5 | [39][40]K [20]Č [41]K |
| Vřeteno a stupně | Ø trubky, Ø schodiště, stupňů na otáčku | profil 60/60 (Ø 1400–1700), 60/80 (Ø 1800–2200); trubka 60,3×5 + táhlo Ø 16; kity Ø 120/140/160 cm; 15–24 stupňů na otáčku pro Ø 1500–3000; výška stupně 180–220 kroužky 5/10/20; otvor ≥ Ø + 5 až 10 cm | [6]K [42]E [27][43][14]K |
| Mlynářské / střídavé | sklon, šířka, hloubka stupně | sklon 53–70°, šířka 59–73 cm, stupeň tl. 27, hloubka 10–19 cm; střídavé 65°, hloubka 18/11 cm | [44]K |
| Půdní skládací | otvor, výška místnosti, díly | otvor 55×111 až 70×140 cm (nůžkové 700×500 až 1200×700), výška 2200–3200, 3–4 díly | [44][45]K |
| Venkovní blok | d × š × v | 1000 × 310–350 × 150–160; překrytí bloků min. 20 | [46][47]K |
| Prefa stupně na schodnicích | schodnice, deska | schodnice 120×170 nebo 150×250, šířka do 1500–2450, h 170 | [48]K |
| Zábradlí – napojení | do stupnice / do hrany schodnice / na stěnu | sedlové a třmenové: výplně vrtané do stupnic; zadlabané: do hrany schodnice; madlo 40×120, výška 1000; harfa 20/20, 20/30, 30/30 | [9][10][6]K |

### Zabíhavé stupně a rohy u dřeva

- Výrobci nabízejí pevnou sadu půdorysů: přímé; ¼ lomené; 2× ¼ lomené; ¼ / ½ s podestou; totéž dvakrát s podestami; do U, L, S; vždy levé / pravé [9][11][12][13]K.
- Kit „dolní lomení“: 14 stupňů jako 3 + 11, lomení nahoře nebo dole [13]K; u čtvrtkruhu musí vnější schodnice ke stěně [49]K.
- Roh vnitřní schodnice: zakřivený kus (Krümmling, spoj čepy / kolíky / lepení) nebo průběžný sloupek; zakřivený kus je drahý [17]Č.
- Limity zabíhavého stupně: na volné straně min. 100 (Hasler) / 70 (Treppenmeister), u stěny max. 590–600 [2][3]E; obecně min. 100, v bytě 50 [17]Č. Metody rozvinutí: výpočtová, úběžníková, poměrová, kružnicová [17]Č.

### (c) Co zadává zákazník

| Kde | Údaje |
|---|---|
| trepp-art.cz poptávka [9]K | směr (levo / pravo); tvar stropního otvoru (čtyřhran / L / kruh); půdorys (8 voleb); typ (zadlabané, sedlové, třmenové, vřetenové, se schodnicí, s pruty, točité); délka zábradlí v patře; tl. stropu; výška po strop; otvor d × š nebo Ø; dřevina; podstupnice ano / ne; soubory |
| styloveschody.cz [11]K | konstrukce samonosné / na beton; typ (8 voleb vč. mlynářských a vřetenových); h1–h3 (výška patra, tl. stropu); tvar otvoru (obdélník, L levý / pravý, U) a rozměry a–f; dřevina; výplň zábradlí (15 variant) a materiál; barva; obložení čela stropu; zábradlí v patře [bm] |
| schody-cz.eu dotazník [10]K | tvar (přímé A–C, U A–E, L A–C + E); podstupnice; délka galerie; **typ bočnice vnitřní a vnější**; typ zábradlí (4); povrch; moření; osvětlení |
| truhlarstvi-rk.cz [12]K | půdorys (5); orientace; podstupnice; zábradlí na galerii + délka; výška podlaží + tloušťka; materiál |
| Hornbach / Pertura [14]K | výška podlaha–podlaha, tl. stropu, velikost prostoru, otvor (u kruhu Ø), stojná výška 190 nad podestou |
| EeStairs konfigurátor [15]K | výška podlaží 800–5000, šířka 600–2000, max. výška stupně 100–250, stupnice 200–380, hloubka podesty, výška zábradlí 900–1200, tvar, poloha podest (číslo stupně), zábradlí po stranách, zábradlí kolem otvoru |
| Kenngott 3D [16]K | půdorys (přímé, ¼, ½, s podestou, 1 m²), materiál stupňů, zábradlí, madlo, sloupky, výplň |
| Prefa ŽB (objednávka) [33]K | výška podlaha–podlaha, počet výšek, h, b, šířka, délky podest, **tl. obkladu, tl. stropu, skladba podlahy**, pohledová strana |
| Vřetenové [27][43]K | Ø, výška podlaha–podlaha, výška a počet stupňů, tvar a počet podest, směr, typ stupně a zábradlí |
| Půdní [45]K | otvor d × š, výška místnosti, tl. stropu, typ víka, madlo, nástavec |
| Reálné poptávky [19]F | šířka, výška, otvor, tvar L / U, dřevina, podstupnice, zábradlí; často „zaměření jen orientační“ |

### (d) Úskalí z praxe

- **První a poslední stupeň.** Měří se čistá podlaha–čistá podlaha; zaměřuje se po dokončení podlah nebo se známou skladbou [18]Č [14]K. Prefa: obklad stupně + skladby dole / nahoře jsou vstupní údaj [33]K; hrubý první a poslední stupeň se liší o rozdíl skladby podlahy a obkladu (odvozeno, ne citace). Model potřebuje hrubou a čistou geometrii zvlášť.
- **Výstup.** Poslední stupeň buď v úrovni podlahy, nebo o výšku níž (varianty stavebnic [50]K); u vřetenových je posledním stupněm podesta [43]K; kit uvádí zvlášť „poslední krok na podlahu“ [13]K. Čelo stropu se obkládá (volba formuláře) [11]K.
- **Tolerance.** ±5 mezi návrhem a skutečností [2][3]E, [21]Č; sousední výšky prefa max. 6 [51]K; první stupeň ocelového smí být až o 15 % nižší [27]K.
- **Kotvení.** Dřevěné se ukládá pružně; každý stupeň má u stěny 1–2 kotvy; šrouby se po první topné sezóně dotahují [3]E. Konzolové a třmenové jen do únosné stěny, jinak stěnová schodnice [9]K [5]E. Zavěšené: táhlo přes dva stupně, první a poslední stupeň pevně [52]Č.
- **Stavební stupně.** Ocelová konstrukce se osadí s dočasnými stupni, definitivní se mění na konci stavby [6]K.
- **Zábradlí jako součást statiky** u svorníkových a zavěšených: v systému max. 0,30 kN/m, výška ≤ 1,00 m, pruty po ≤ 0,26 m [3]E.
- **Tuhost.** Stupnice 40 má průhyb o 22–32 % větší než 50 (výtah) [53]Č.

### IFC (opora názvů)

IfcStair (kontejner) → IfcStairFlight (rameno), IfcSlab typu LANDING (podesta), IfcMember STRINGER (schodnice, „linear element used to support stair or ramp flights“), IfcRailing. IfcStairTypeEnum: STRAIGHT_RUN, TWO_STRAIGHT_RUN, QUARTER_WINDING, QUARTER_TURN, HALF_WINDING, HALF_TURN, TWO_QUARTER_WINDING, TWO_QUARTER_TURN, THREE_QUARTER_WINDING, THREE_QUARTER_TURN, SPIRAL, DOUBLE_RETURN, CURVED_RUN, TWO_CURVED_RUN (+ _STAIR), USERDEFINED, NOTDEFINED. IfcStairFlightTypeEnum: STRAIGHT, WINDER, SPIRAL, CURVED, FREEFORM. Rameno: NumberOfRiser, NumberOfTreads, RiserHeight, TreadLength [54].

### (e) Nenalezeno / kde hledáno

- **Jmenovaní čeští výrobci:** Kalužík, Novák, Jirout, DS schody, Hanák, Němec, ATRIUM – vyhledávač je nevrací, odhadnuté domény neexistují. JAP (japcz.cz): 30 modelů bez rozměrů, katalog 19,8 MB nešel načíst. Nahrazeno: trepp-art.cz, schody-cz.eu, styloveschody.cz, truhlarstvi-rk.cz, schodybystry.cz, stadler.cz.
- **Konfigurátory:** treppen.de (403), Stadler DE (chyba certifikátu), Treppenmeister (404), Kenngott (jen popis), Fuchs (jen kontakt), Bucher, Fontanot, Rintal (jen úryvek: podlaha–podlaha, tl. stropu, otvor).
- **Průřez sloupku, nástupní sloupek, atypický nástupní stupeň (rozšířený / zaoblený), výstupní lišta:** žádný katalogový rozměr; jen pojmy.
- **Přesah stupnice u dřeva a kamene od výrobce, tl. lepidla pod dlažbou, vana s dlažbou (čísla), sokl u dřevěného obkladu.**
- **Ocel:** zubová schodnice a dvojice UPE s rozměry, odsazení schodnice od stěny (jen „bočnice 6–7 cm od stěny“ u stavebnice [50]K), únikové schodiště s profily.
- **ŽB:** čísla pro monolit schodnicový a lomenicový; Prefa Brno, Goldbeck, Betonika, ŽPSV – bez katalogových rozměrů ramen; Tronsole Z.
- **Zavěšené (harfa):** jen průřezy prutů, žádná tl. stupně ani kotvy.

### Zdroje

[1] K – Remmers TI 5.20 (cituje „Handwerkliche Holztreppen“): https://media.remmers.com/celum/export/documents/1622710235469420-de_DE_134541.pdf
[2] E – ETA-16/0539 Hasler: https://www.dibt.de/pdf_storage/2024/ETA-16!0539(8.05.06-34!20).pdf
[3] E – ETA-11/0307 Treppenmeister: https://www.dibt.de/pdf_storage/2023/ETA-11!0307(8.05.06-40!22).pdf
[4] E – ETA-08/0055 Zeitform: https://www.dibt.de/pdf_storage/2018/ETA-08!0055(8.05.06-12!18).pdf
[5] E – ETA-14/0144 Wunsch: https://www.dibt.de/pdf_storage/2014/ETA-14!0144(8.05.06-138!13).pdf
[6] K – Stadler CZ: http://www.stadler.cz/files/stadler/pdf/Schody.pdf
[7] K – Stadler DE: https://www.baulinks.de/bkd_file/stadler-treppen/StadlerTreppen_e_book_Stahltreppen.pdf
[8] K – Festool, návod: https://www.festool.cz/informace/p%C5%99%C3%ADklady-pou%C5%BEit%C3%AD/uzav%C5%99en%C3%A9-zadlab%C3%A1van%C3%A9-schodi%C5%A1t%C4%9B
[9] K – https://www.trepp-art.cz/zadlabane-schody/ , /sedlove-schody/ , /trmenove-schody/ , /vretenove-schody/ , /poptavka/
[10] K – https://www.schody-cz.eu/zadlabane , /sedlove , /nezavazna-poptavka
[11] K – https://www.styloveschody.cz/poptavka-navrhnete-si-svoje-schody/
[12] K – https://www.truhlarstvi-rk.cz/poptavka
[13] K – https://www.schodybystry.cz/obchod/drevene-smrkove-schody-s-dolnim-lomenim/
[14] K – Pertura: https://media.hornbach.at/cms/at/pertura-treppenkatalog-gesamt-2020-07-13.pdf
[15] K – https://www.eestairs.com/products/clips-quick-fit-design-railings/configurator/
[16] K – https://www.kenngott.de/info-center/3d-treppenkonfigurator/
[17] Č – https://www.baunetzwissen.de/glossar/k/kruemmling-48199 , https://www.baunetzwissen.de/glossar/S/stufenverziehung-8104722 , https://www.baunetzwissen.de/drucken/wangen-3352551
[18] Č – https://www.ceskestavby.cz/jak-se-stavi-dum/serial-dil-12-schody-5275.html
[19] F – https://www.nejremeslnici.cz/t/131-drevene-schody/praha/pribram , https://www.nejremeslnici.cz/t/4416-rekonstrukce-schodu/jihlava/chotebor
[20] Č – https://www.fce.vutbr.cz/PST/kacalek.p/BH003/prednaska/03%20uvod_schodiste_rozdeleni.pdf
[21] Č – https://www.estav.cz/cz/2760.konstrukce-vyroba-a-montaz-dreveneho-schodiste
[22] E – https://www.dibt.de/pdf_storage/2012/ETA-12!0183(8.05.06-34!11).pdf
[23] E – https://www.dibt.de/pdf_storage/2013/ETA-13!0293(8.05.06-19!13).pdf
[24] K – https://www.heinze.de/produktserie/nautilus-stahlwangentreppen/9898707/drucken/
[25] K – ICC-ES ESR-4797 (Viewrail Mono): https://icc-es.org/wp-content/uploads/report-directory/ESR-4797.pdf
[26] K – https://www.japcz.cz/interierove-schodiste/typy-interierovych-schodu/skelet/
[27] K – Lichtgitter: https://www.lichtgitter.com/images/downloads/Seite-Downloads/Lichtgitter-Handbuch_2307.pdf
[28] K – https://www.seppeler.de/fileadmin/user_upload/Gitterroste/downloads/Normtreppenstufen_Seppeler_Gitterroste.pdf
[29] K – https://www.thiele-glas.de/fileadmin/redacteurs/Prospekte/Prospekt_TG-STEP.pdf
[30] E – https://www.dibt.de/pdf_storage/2018/ETA-13!0216(8.05.06-9!18).pdf
[31] E – https://dibt.de/pdf_storage/2024/ETA-15!0494(8.05.06-21!23).pdf
[32] Č – https://people.fsv.cvut.cz/~hanzlhan/133bk1/BZA2_2023/prednasky_pro_WEB/BZA2_SCHODISTE.pdf
[33] K – https://www.kicherer.de/fileadmin/user_upload/bilder/pdf/Bauartikel/Fertigteiltreppen_Bauartikelkatalog.pdf
[34] K – Tronsole F: https://www.schoeck.com/view/3743/Technicke_informace_Schoeck_Tronsole_typ_F__3743__.pdf/cs
[35] K – Tronsole T: https://www.heinze.de/m2/42/61442/etc/73/50218973.pdf
[36] K – Tronsole B: https://www.schoeck.com/viewfile/6321/Technicke_informace_Schoeck_Tronsole_B_D__6321__.pdf
[37] K – Tronsole L: https://www.schoeck.com/view/3746/Technicke_informace_Schoeck_Tronsole_typ_L__3746__.pdf/cs
[38] K – Tronsole Q, P: https://www.schoeck.com/view/3745/Technicke_informace_Schoeck_Tronsole_typ_Q__3745__.pdf/cs , https://www.schoeck.com/viewfile/6303/Technicke_informace_Schoeck_Tronsole_P__6303__.pdf
[39] K – https://www.rako.cz/file/edee/katalog-po-seriich/2026/east/2026_linka_east.pdf
[40] K – https://kasmat.cz/ceska-zula-a-s/schodisove-prvky/produkt.html , https://eshop.granit-lipnice.cz/obklad-schodiste--sedy/
[41] K – https://www.kup-drevo.cz/katalog/schodnice
[42] E – https://www.dibt.de/pdf_storage/2017/ETA-15!0565(8.05.06-14!15).pdf
[43] K – Dolle Helsinki: http://www.dolle.com/mwdownloads/download/link/id/51 ; PCP: https://www.pcp-corp.com/media/v1tglu5v/pcp_lieferprogramm_2022-03.pdf
[44] K – https://www.fakro.sk/att/LOCAL/CZECH/FAKRO_Pudni-schody.pdf
[45] K – https://www.japcz.cz/AspService/download.asp?url=32828/download/katalogy/pudni_schody_cz.pdf , https://www.milpe.cz/user/documents/upload/Minka_Katalog_CZ.pdf
[46] K – https://www.best.cz/files/documents/3/technicky-list-best-schod-stone2205.pdf
[47] K – https://izomat.cz/out/media/technicky-list-de01-naturblok-schod.pdf
[48] K – Presbeton: https://izomat.cz/out/media/27-schodistove-stupne-montovana-schodiste (2).pdf
[49] K – https://media.hornbach.ch/hb/technicaldatasheet/as.46127619.pdf
[50] K – https://www.steinhaus-treppen.de/media/pdf/fd/e7/d3/OPTIGO-Treppe_Typenblatt.pdf , https://www.ischodiste.cz/montazni-postup/13/
[51] K – Prefa Brno (příloha smlouvy): https://smlouvy.gov.cz/smlouva/soubor/16603876/20-0028_p%C5%99_3.pdf
[52] Č – https://www.estav.cz/cz/2473.konstrukcni-reseni-vnitrnich-schodist
[53] Č – https://actavia.mendelu.cz/pdfs/acu/2008/04/16.pdf
[54] IFC – https://bsi-infraroom.github.io/ifc4steelfabrication-documentation/em11v3/schema/ifcsharedbldgelements/lexical/ifcstairtypeenum.htm (+ ifcstairflighttypeenum.htm, ifcmembertypeenum.htm, ifcstair.htm, ifcstairflight.htm ve stejné složce)
