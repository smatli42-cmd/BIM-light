# BIM-light – stav: atyp nábytku 2 (A1–A6)

Zadání: `docs/navrh-atyp-nabytek-2.md` (schváleno uživatelem 2026-12-15, Rozhodl Code 1–15 potvrzeny, A0
zrušena, pořadí A1 → A2 → A3 → A4 → A5 → A6). Stabilní verze s PDF výkresu atypu po A1 + A2.

## A3d – ohýbaná deska a lamely po dráze (zařazeno uživatelem 2026-12-16)

**Rozhodnutí uživatele 2026-12-16** („Ano, hned po A3b“): nová etapa **A3d hned po A3b**, před A3c. Pořadí
A3b → A3d → A3c → A4 → A5 → A6. Podnět: obslužný pult knihovny (výkres pro truhláře + realizace) –
zaoblená pracovní deska, **zakřivená přední stěna** a **lamelový obklad** po rovné i zakřivené ploše.

- **Ohýbaná deska** – svislý dílec po dráze nakreslené v půdorysu (oblouky i rovné úseky); ve výpisu
  rozvinutá délka a „ohýbaná, tvar dle výkresu“.
- **Lamely po dráze** – profil lamely, rozestup, výška; rozmístění po ploše dílce nebo po dráze; ve výpisu
  počet kusů a délka.
- Staví na kreslení dráhy v Editoru 2D z A3b. Před kódem průzkum praxe (výrobní programy, výrobci lamel
  a ohýbaných desek) a návrh k odsouhlasení. Ukázka jen s tvarem a rozměry pultu, bez jmen a adres.
- **Návrh** `docs/navrh-atyp-a3d.md` (2026-12-16) čeká na schválení uživatelem.

## A1 – řídicí kóty, tah hran, Na plochu (schváleno 2026-12-15, zapnuto)

**Schváleno uživatelem 2026-12-15** („jinak vše OK“ po druhém kole připomínek): Rozhodl Code 1–15 potvrzeny,
přepínač `atyp-a1` zapnut natrvalo, náhled `nahledy/atyp-a1` smazán. Další na řadě A2.

Formát dat se mění (`CabinetDim.anchors`, `CabinetDim.locked`) → SCHEMA 108 → 109, krok migrace bez
převodu (vývojová fáze). Ukázka `?flags=atyp-a1&ukazka=atyp-a1`, nápověda `prvky/nabytek.md` › Atyp.
Testy jádra `cabinet/atyp-a1.test.ts`, `cabinet/atyp-a1-view.test.ts`, scénář AI `ai/scenario-atyp-a1.test.ts`,
ukázka `samples/atyp-a1-sample.test.ts`, e2e `apps/web/e2e/atyp-a1.spec.ts`.

Připomínky uživatele k náhledu (2026-12-15, opraveno v A1, schvaluje se celé najednou): 1 dílec s otvorem
bez švů v pohledu, řezu a půdorysu (`cabinet/board-cutout-view.test.ts`); 2 kóty k hranám otvoru, rozměr
dílce a otvoru přepisem (`cabinet/atyp-a1-cutout-dims.test.ts`); 3 značka přichycení, obrys a hrana
(`editor-snap.ts`); 4 klik na kótovací čáru vybere, Delete smaže; 5 ikona Vybrat, Esc kdekoli v okně
editoru; 6 nabídka u čísla kóty uvnitř okna (`menu-place.test.ts`). E2e `apps/web/e2e/atyp-a1-pripominky.spec.ts`.

Druhé kolo připomínek (2026-12-15): přitažené dílce jdou s posunutým lícem (`cabinet/board-attach.ts`,
test `cabinet/board-attach.test.ts`, krok ve scénáři AI), výběr dílce klikem ve 3D editoru
(`editor-3d-pick.ts`, e2e `atyp-a1-pripominky.spec.ts`).

**Navazující práce (výběr dílce ve 3D modelu):** 3D okno projektu má skříň jako jeden prvek; výběr dílce
tam = tělesa po dílcích s id `skříň#dílec`, druhý klik / Tab z výběru skříně na dílec (jako přepínání
výběru ve 3D, skupiny-rozbor 19), zvýraznění dílce a panel dílce v info boxu. Odhad: funkce na ~1 den.

**Navazující práce (bod 5 „všude“):** půdorys a výkres obkladu už Esc → Výběr mají (`keys/key-table.ts`).
Ostatní editory (okno, typy, výkres) mají každý vlastní nástroje – sjednotit přes službu `interaction`
je samostatná práce, ne jedno místo.

### Akceptační list (z návrhu kap. 5 A1)

1. Kóta od levého boku k levé hraně police (čelo) se drží police po posunu tahem (+100 → 218).
2. Vybraná police, číslo kóty → 450: police se posune, bok stojí; jeden krok Zpět.
3. Kóta bok – příčka, vybraná příčka, nové číslo → změní se šířka přihrádky, příčka bez zámku.
4. Zamčená kóta mezi policemi: posun spodní posune i horní; zamčený úsek nejde přepsat; kruh zámků = hláška
   a nic se nezmění.
5. Smazaná police → kóta k ní zmizí; kóta k volnému bodu zůstane.
6. AI: `cabinet.setDimValue { cabinetId, dimId, segment: 0, value: 450, move: "d7" }` = stejný výsledek;
   dotaz `cabinet.dims` (úseky, odkazy konců, zámek).
7. Vybraná police, tah úchopu pravé hrany k příčce → přichytí se na líc (popisek „líc · délka …“).
8. Alt = bez přichycení po 1 mm; číslo během tahu = posun o přesnou délku (služba tahu RK2).
9. ~~Tah hrany ve 3D náhledu editoru~~ – odloženo (Rozhodl Code 7).
10. Na plochu › Rozdělit, klik na bočnici ve výšce 1 200 → dva dílce 0–1 200 a 1 200–konec.
11. Na plochu › Přidat desku, klik na bočnici → police od bočnice k nejbližší příčce, tloušťka role police.
12. Na plochu › Otvor, klik na záda → obdélníkový výřez 100 × 60 na místě kliku, rozměr pak v info boxu.

### Rozhodl Code (k potvrzení)

1. **Odkaz kóty = hrana kvádru dílce** (`x0`…`z1` v lokální soustavě skříně). Souřadnice podél kóty se bere
   z hrany, napříč z uloženého bodu sevřeného do rozsahu dílce (vynášecí čára zůstane u dílce).
2. **Nástroj Kóta s přepínačem** dá odkaz bodu přichycenému k hraně dílce (přednost má dílec, ke kterému se
   bod přichytil); AI `attach: true` najde hrany sama (při shodném líci přednost menší dílec – police před
   bokem).
3. **Zámek dotahují** přepis kóty, `cabinet.setBoard` (tah police, desky, info box) a `cabinet.setBoardEdge`.
   Změna velikosti přihrádky tahem příčky zámky nedotahuje (přestavba hýbe mnoha dílci najednou). Dotažený
   dílec se posune a zamkne.
4. **Úsek řetězu** = pořadí podél kóty zleva / zdola (index 0 první); zámek se ukládá po úsecích.
5. **Přidat desku:** nová deska má střed tloušťky v místě kliku, plocha hostitele = strana dovnitř skříně;
   hloubka podle hostitele a protějšku, zkrácená o záda / dvířka; bez protějšku 400 mm. Role: na bok, záda
   police pevná, na dno / strop příčka.
6. **Rozdělit:** čára kolmo na delší stranu dílce v pohledu, Shift = druhý směr; první díl si nechá id
   (vygenerovaný se zamkne), druhý je ruční „<název> 2“; výřezy podle polohy středu, kování zůstane na prvním.
7. **3D náhled editoru** (tah hrany po ose, Na plochu paprskem) v A1 není – pohledy čelo / řez / půdorys
   pokrývají vše; 3D přijde s A3 (editor dílce z obrysu), pokud ho uživatel bude chtít dřív, samostatně.
8. **Číslo při tahu hrany** = posun hrany o délku (jednotné chování služby tahu); délku dílce ukazuje popisek
   a přesnou délku zadá kóta nebo Rozměry.
9. **Zámek váže jen dílce** – úsek s koncem u otvoru zamknout nejde (otvor se hýbe s dílcem sám).
10. **Rozměr přepisem** – úsek s oběma konci u jednoho dílce / otvoru mění jeho rozměr, levý / spodní konec
    stojí (Revit: pevný začátek, kóta táhne konec). Natočený výřez (ne po 90°) a výřez předmětu se nekótují.
11. **Výběr kóty klikem jen na kótovací čáru** – vynášecí čáry vedou přes dílce, klik tam vybírá dílec.
12. **Přichycení v pořadí roh → střed hrany → hrana** (dílec i otvor), značka čtvereček s popiskem podle
    standardu 2.11; obrys světle, hrana výrazně.
13. **Kóty k otvoru po rozdělení dílce** jdou s otvorem do poloviny, kam otvor připadl.
14. **Přitažené dílce** – líc dílce = plocha kolmá na jeho tloušťku; dílec, jehož hrana (ne líc) na ní
    leží (±0,5 mm, překryv v ostatních osách), posune tu hranu s ním, protější stojí (Revit: připojené
    prvky, Archicad: napojení). Platí pro `cabinet.setBoard` (tah, info box), `setBoardEdge`,
    `setDimValue` a `setSpaceSize` (tah příčky); ruční a zamčené dílce, vygenerované bez zámku řeší
    generátor (natažený vygenerovaný dílec se zamkne). Výřezy zůstanou na místě ve skříni. Kratší než
    50 mm = hláška, nic se nezmění. Tah hrany police příčku nehýbe (hýbe se hrana, ne líc). Změna
    rozměrů korpusu (`setCorpus`) dílce nenatahuje. Otvor, který by po zkrácení vyšel z dílce = hláška.
    Hlídá se jen natažená osa. Platí v jádře bez přepínače (jádro přepínače nezná) – proto je A1 v náhledu.
15. **Výběr ve 3D editoru** – paprsek prohlížeče jako ve 3D okně projektu; klik do 4 px vybere, tažení
    otáčí. Úchopy hran ve 3D nejsou (Rozhodl Code 7), tah hran zůstává v čele, řezu a půdorysu.

## A2 – šatní tyče a nezávislá čela (schváleno 2026-12-15, zapnuto)

**Schváleno uživatelem 2026-12-15** („jinak OK“ s připomínkou ke značce zásuvky v půdorysu, opraveno –
Rozhodl Code 9): Rozhodl Code 1–9 potvrzeny, přepínač `atyp-a2` zapnut natrvalo, náhled `nahledy/atyp-a2`
smazán. Další na řadě A3.

Formát dat se mění (`CabinetSpace.rails` místo `rail`, `Cabinet.fronts`) → SCHEMA 109 → 110, krok migrace bez
převodu (vývojová fáze). Ukázka `?ukazka=atyp-a2`, nápověda `prvky/nabytek.md` ›
Atyp: šatní tyče a nezávislá čela. Testy jádra `cabinet/atyp-a2.test.ts`, `cabinet/atyp-a2-fronts.test.ts`,
scénář AI `ai/scenario-atyp-a2.test.ts`, ukázka `samples/atyp-a2-sample.test.ts`, e2e
`apps/web/e2e/atyp-a2.spec.ts`. Příkazy `cabinet.setRails`, `cabinet.setFrontsIndependent`,
`cabinet.splitFront`, `cabinet.mergeFront`, `cabinet.setFrontSize`, `cabinet.setFront`; dotazy
`cabinet.fronts`, `cabinet.spaces` (tyče s výškou od spodku i nad podlahou a délkou).

### Akceptační list (z návrhu kap. 5 A2)

1. Přihrádka se dvěma pevnými tyčemi 1 000 a 2 000 nad podlahou; tah tyče po 10 mm, přichytí se k 1 000 /
   1 700 / 2 000, popisek „osa … nad podlahou“; jeden krok Zpět.
2. Řídicí kóta k ose tyče: přepis čísla posune tyč.
3. Výsuvná tyč v hloubce 600 → délka 450, kolmo ke dvířkům pod horní deskou.
4. Výpis kování: „Šatní tyč ovál 30 × 15, délka L mm (2 držáky)“ a „Výsuvná šatní tyč, délka L mm“.
5. Zapnutí nezávislých čel zkopíruje dnešní čela; rozdělit na 3 dvířka nahoře přes přihrádky 600 + 400 →
   hlášky „pant na příčce chybí“ / „dvířka přes příčku“, nic se nezablokuje.
6. Zásuvky přes 2 přihrádky → hláška, výsuv podle přihrádky s největším překryvem.
7. Tah hrany čela nebo přepis kóty posune spáru, soused se zmenší; pod 50 mm hláška.
8. Pant strana, druh pantu, úchytka, prosklení fungují i u nezávislých čel; vypnutí vrátí čela přihrádek.
9. AI: stejné výsledky příkazy z registru, dotaz `cabinet.fronts` (buňky, dělení, hlášky).

### Rozhodl Code (k potvrzení)

1. **Délka výsuvné tyče** = hloubka korpusu − 100, dolů po 50 mm, 250–550 (katalogové délky výsuvů);
   pod 250 tyč nevznikne. Výsuvná je vždy pod horní deskou přihrádky, výšku nemá; víc výsuvných v jedné
   přihrádce se rozloží rovnoměrně po šířce.
2. **Další pevná tyč bez výšky** = 900 mm pod nejnižší stávající (obvyklé dvojité věšení).
3. **Id tyče** `rail:<přihrádka>:<tyč>`; řídicí kóta k ose tyče (`axis`). Zámek kót tyče neváže.
4. **Rozdělení přihrádky na řádky** nechá tyče jen v horní části.
5. **Čela nezávislá** mají vlastní mřížku a klíče dílců `face:`; korpus a vnitřek dál podle přihrádek.
   Box zásuvek patří přihrádce s největším překryvem, ta pak nemá police.
6. **Pant na příčce** se hledá s tolerancí 4 mm; dvířka bez boku / příčky za hranou závěsu = hláška.
7. **Tah hrany / kóta na čele** posune spáru mezi čely (soused se změní), zámek kót čela neváže.
8. Přepínač se jmenuje `atyp-a2` (v návrhu pracovně `atyp-cela`), tyče i čela pod jedním. Ukázkový dům
   dostal druhou tyč ve skříni A1, nezávislá čela jen ukázka `atyp-a2`.
9. **Značka zásuvky v půdorysu** (připomínka uživatele 2026-12-15, obrázek): čárkovaný obdélník vysunutí před
   čelem v šířce čela, hloubka 25 % hloubky korpusu (volba položky `cabinet.drawerOpening › share`), šipka ze
   středu čela ven s otevřeným hrotem (položka `cabinet.drawerArrow`, tenké plné pero 1) – kreslí se jako
   otevírání dvířek ve všech stylech a podrobnostech; zásuvky nad sebou = jedna značka. Oblouk dvířek u čela
   zásuvky odpadl. Test `cabinet/drawer-plan-mark.test.ts`.
