# BIM-light – stav: vestavné spotřebiče S1–S3

**Schváleno uživatelem 2026-12-14** („Schvaluji S1–S3“, i Rozhodl Code 1–21); přepínač `spotrebice` zapnut
natrvalo (i Duplikovat typ).

Zadání: `docs/navrh-editor-skrine.md` 7.2 bod 6 a tabulka etap 7.4 (schváleno 2026-12-13). Ukázka
`?ukazka=spotrebice`. Formát dat se mění (SCHEMA +1 jedním commitem pro
S1–S3), proto jeden náhled `nahledy/spotrebice` se všemi třemi etapami (hlídač dovolí v rozsahu jen jednu
změnu SCHEMA, náhledy etap nad sebou by ji měly dvakrát).

## Akceptační list S1 – spotřebič jako předmět

Testy `appliance/appliance.test.ts`, scénář AI `ai/scenario-appliances.test.ts`.

1. `item.place { template: 'oven' }` založí typ T1 *Trouba vestavná* (druh `appliance`, IFC
   `IfcElectricAppliance.ELECTRICCOOKER`) a kus 595 × 570 × 595; typ nese niku š 560–568, v 585–595,
   h min 550, čelo *vlastní*, přípojku 230 V.
2. Devět šablon: trouba (T), mikrovlnka (MV), kompakt (KT), myčka (MY), lednice (LED), kávovar (KV), zásuvka
   na ohřev (ZO), varná deska (kruhy), digestoř (čárkovaně). Každá má 3D tělesa a půdorysnou značku.
3. Půdorys: obrys se zkratkou typu uprostřed; varná deska 4 kruhy (zóny jde změnit 1–6), digestoř všechny
   čáry položkou *zakryté části* (čárkovaně). Zkratku jde přepsat v typu (`appliance.setType label`).
4. `appliance.setType` změní výrobce, kód, niku, čelo a přípojky typu; nika min > max odmítne česky.
5. `appliance.library` založí obecné typy 60 cm všech devíti druhů (bez výrobce); podruhé nic nezdvojí.
6. Výkaz *Spotřebiče* (zdroj `appliances`): druh, označení typu, výrobce, kód, rozměr, nika, přípojky,
   místnost, skříň; spotřebiče nejsou ve výpisu nábytku (N01…).
7. Dotaz `appliance.list` vrátí kusy s druhem, typem, rozměrem, nikou a hláškou niky.

## Akceptační list S2 – spotřebič v přihrádce skříně

Testy `appliance/host.test.ts`, scénář AI `ai/scenario-appliances.test.ts`.

1. `item.place { template: 'oven', host: { cabinetId, path } }` postaví troubu do přihrádky: střed šířky,
   spodek na desce přihrádky, čelo v líci korpusu, natočení podle skříně; přihrádka nemá police, čelo *žádné*.
2. Myčka (čelo *integrované*) dostane v přihrádce čelo *integrované* – dílec čela nábytku bez pantů skříně,
   v pohledu značka sklopení (vrchol nahoře). Lednice (integrovaná, vyšší než 1 000 mm) má čelo na pantech vlevo.
3. Kontrola niky: trouba v přihrádce světlé šířky 582 → „Přihrádka 1: trouba vestavná potřebuje niku
   š 560–568 mm, má 582 mm“ (dotaz `appliance.list`, info box); vhodná nika = bez hlášky.
4. Posun nebo změna skříně (posun, výška skříně) posune spotřebič s přihrádkou.
5. Smazaná skříň: spotřebič zůstane volně na místě a příkaz vrátí upozornění „Spotřebič T1 zůstal volně
   na místě – skříň A03 byla smazána“. Zaniklá přihrádka (sloučení) totéž.
6. Pohled a řez: za dvířky nábytku (integrované čelo) je spotřebič čárkovaně jako zakryté dílce; bez čela
   se kreslí jeho čelo pohledem.

## Akceptační list S3 – varná deska a digestoř

Testy `appliance/hob.test.ts`, scénář AI `ai/scenario-appliances.test.ts`.

1. Varná deska položená na pracovní desku udělá výřez 560 × 490 (údaj typu) svázaný s předmětem (`source`)
   a sedne horní plochou na desku (sklo 6 mm nad líc).
2. Posun varné desky posune výřez, smazání ho odebere (mechanismus E4e beze změny).
3. `appliance.placeHood { hobId }` dá digestoř nad varnou desku: osa na osu desky, spodek 650 mm nad
   horní plochou varné desky (`clearance`), natočení stejné.
4. Ukázka `?ukazka=spotrebice`: kuchyňská linka s troubou, myčkou s integrovaným čelem, varnou deskou
   a digestoří; výkaz Spotřebiče.

## Akceptační list P – připomínky uživatele 2026-12-14

Testy `appliance/followups.test.ts`, `appliance/host.test.ts` (SP-1), e2e `spotrebice.spec.ts`, scénář AI.

1. **Duplikovat typ** v oddílu Typ info boxu (všechny předměty volného nábytku): kopie dostane další volné
   označení (T2) a údaje spotřebiče a hned patří kusu (`itemType.duplicate { itemIds }`, jeden krok Zpět).
2. **Klik spotřebičem do skříňky** (nástroj Předmět): nejnižší volná přihrádka, do které se vejde; jinak
   nejbližší volná ke kliknutí s hláškou niky; bez volné přihrádky stojí volně s hláškou „Skříň A01 nemá volnou
   přihrádku – spotřebič T1 stojí volně.“ Náhled pod kurzorem ukáže obrys v přihrádce a „Přihrádka N“.
   Příkaz: `item.place` / `item.update` s `host: { cabinetId }` bez `path`.
3. **Digestoř samostatně**: nástroj Předmět jako ostatní, bez vazby na varnou desku; bez zadané výšky spodek
   650 mm nad pracovní deskou pod středem digestoře, jinak 1 500 mm. `appliance.placeHood` zůstává jen jako
   pomůcka pro AI (umístí jednou, neváže). Tlačítko „Přidat digestoř“ není.
4. **SP-1**: spotřebič drží stálé id přihrádky (`CabinetSpace.id`, `Item.host.space`) – nová šablona skříně
   ho nepřesune potichu (stojí volně s hláškou), sloučení přihrádek ho nechá v přihrádce, která zůstala.
5. Kresba půdorysu se nemění – kuchyně ve Studii (skryté čáry, horní skříňky přes spodní, značky lednice
   a myčky přes celou skříň) bude samostatná funkce podle nakresleného příkladu uživatele.

## Akceptační list E – spotřebič v editoru skříně (připomínka uživatele 2026-12-14)

„V editoru skříně netuším, jak skříň vlastně vypadá.“ Testy `appliance/editor.test.ts`, e2e `spotrebice.spec.ts`.

1. Čelo, řez i půdorys editoru kreslí spotřebič v jeho přihrádce stejným jádrem jako pohled a řez modelu;
   za dvířky nebo integrovaným čelem čárkovaně (role „skrytý spotřebič“, položka Skryté hrany nábytku).
2. 3D náhled editoru ukáže spotřebiče v přihrádkách skříně (tělesa jako ve 3D modelu).
3. Klik na spotřebič vybere jeho přihrádku a ukáže panel Spotřebič (čelo: přihrádka pod kurzorem; řez
   a půdorys: obálka spotřebiče).
4. Nesedící nika: přihrádka orámovaná položkou grafiky `cabinet.viewNiche` (pero 4, barva #d02020); výchozí
   vypnutá ve všech stylech, editor ji zapíná – výkresy projektu se nemění.
5. Půdorysné značky beze změny.

## Rozhodl Code (potvrzeno uživatelem 2026-12-14)

1. Spotřebič je předmět (`Item`) s druhem typu `appliance` a IFC třídou `IfcElectricAppliance`; ve stromu
   vrstev zůstává pod Nábytek › Předměty (kategorie `furniture`) – samostatná vrstva Spotřebiče až s Elektro.
2. Druh spotřebiče = šablona (9 šablon). Údaje spotřebiče (nika, čelo, výrobce, kód, přípojky, zkratka) jsou
   u typu v `ItemType.appliance`; výchozí hodnoty dává šablona.
3. Zkratka v půdorysu je text uprostřed obrysu (výška písma 2,5 mm na papíře), ne tvar vlastní značky –
   vlastní značka editorem jde dál, zkratka zůstane.
4. Spotřebiče nemají označení N01 (výpis nábytku je nebere); ve výkazu Spotřebiče je označení typu (T1, MY1).
5. Nika se kontroluje jen jako hláška (dotaz, info box), příkaz vložení neodmítne – jako průhyb police.
6. Integrované čelo je dílec role dvířka (materiál a dekor dvířek), bez pantů skříně; značka v pohledu
   podle druhu: myčka a zásuvka na ohřev sklopné (vrchol nahoře), lednice podle strany závěsu přihrádky.
7. Digestoř není s varnou deskou svázaná – `appliance.placeHood` ji jen jednou postaví nad desku.
8. 3D bez materiálů: role těla (`casing`), čela, ovládání, madla a skla mají jen barvu role (materiál jde
   zvolit v typu).
9. Ukázkový dům beze změny – spotřebiče jen ve scéně `spotrebice` (jako E4a–c: dům by změnil zlaté snímky
   bez přepínače).
10. Vysoký integrovaný spotřebič (nad 1 000 mm, lednice) dostane čelo na pantech vlevo, nízký (myčka) sklopné.
11. Kopie skříně se spotřebičem: kopie spotřebiče jde do kopie přihrádky; kopie spotřebiče bez skříně stojí
    volně.
12. Skříňka pro myčku v ukázce je bez soklu (nika 600 × 834 až k podlaze) – čelo myčky jde k podlaze.
13. Jedna přihrádka = jeden spotřebič: druhý do obsazené přihrádky příkaz odmítne (kontrola kroku).
14. Uvolněný nebo smazaný spotřebič nechá přihrádce čelo spotřebiče a nulu polic (jako po vyjmutí v Revitu
    zůstává hostitel, jak je) – čelo a police vrátíš úpravou přihrádky.
15. Vložení spotřebiče ze schránky bez jeho skříně: vazba na přihrádku se zruší, spotřebič stojí volně.
16. Spotřebič drží na stálém id přihrádky (SP-1): dělení, sloučení ani šablona ho nepřesunou potichu; po
    rozdělení jeho přihrádky zůstane v prvním dílu, zanikne-li přihrádka, stojí volně s hláškou.
17. Duplikovat typ je za přepínačem `spotrebice` (schválí se spolu se spotřebiči), platí ale pro všechny
    předměty volného nábytku.
18. Klik do skříňky: „nejnižší“ = nejnižší spodek přihrádky, při shodě levější; „nejbližší“ = střed šířky
    přihrádky nejblíž bodu kliknutí. Spotřebič bez vestavné niky (varná deska, digestoř) jde klikem do
    skříňky volně, jako dřív.
19. Výška digestoře se určí jen při vložení; posun pracovní desky ani varné desky ji pak nemění.
20. Rámeček nesedící niky je obálka prostoru niky (šířka × výška × hloubka od líce korpusu) – v čele obdélník
    světlosti přihrádky, v řezu světlá výška × hloubka. Nika celá před rovinou řezu se neorámuje.
21. Klik na spotřebič v řezu a půdorysu editoru vybere nejdřív jeho přihrádku, další klik na totéž místo
    prochází dílce (bok, horní deska…) – stejně jako na čele (přihrádka → dílce pod kurzorem).

## Trouba a myčka v lince (schválil uživatel 27. 12. 2026, zapnuto natrvalo)

Návrh `docs/navrh-linka-spotrebice.md` schválil uživatel 27. 12. 2026 celý. Akceptační list = 8 příkladů kapitoly 4,
testy `appliance/linka.test.ts` a `cabinet-menu/linka-spotrebice.test.tsx`. Formát: `corpus.backGap`, `corpus.bay`,
`CabinetSpace.appliance`.

Rozhodl Code:

L1. Nika trouby má výšku ve středu rozsahu návodu (585–595 → 590); zbytek pod ní je zásuvka, nad 400 mm dvě, pod
    80 mm jen výplň.
L2. Přestavba zahodí vnitřek a ruční dílce skříňky a řekne to; úchytku čela převezme. Volná přihrádka, která sedí, má
    přednost; pak zmizí jen záda, a to jen když je nika mělká.
L3. Přestavuje se jen skříňka na podlaze do výšky 1 200 bez jiného spotřebiče; vysoké a horní jako dřív.
L4. Se zadanou přihrádkou (`path` bez `rebuild`) se vkládá jako dřív.
L5. Skříňka pod dřezem: myčku odmítne, trouba jde do přihrádky jako dřív.
L6. Krycí bok přidá i 18 mm přesahu desky (linka 2 418).
L7. „Trouba zezadu otevřená“ se hlásí jen v místnosti uzavřené stěnami, kde za skříňkou nic nestojí.
L8. Nožky myčky jsou jen v kresbě, kování skříňky je nepočítá.
L9. Tělo trouby je hluboké 548 (s čelem a madlem 593) a užší než nika, ať se nekříží s boky.
L10. Skříňku za posuvnými dveřmi, s vlastními čely nebo ručními dílci trouba sama nepřestavuje; zamčené
  dílce a odebrané boky zůstávají i po vložení a vrácení.
L11. Krycí bok se nabízí jen u rovné linky a krajního kusu, krycí záda jen u ostrůvku se spotřebičem s vlastním čelem.
L12. Vložení bez přizpůsobení (starší cesta) čelo pod spotřebičem nezkracuje.
L13. Úchytka čela myčky je vodorovně nahoře; po smazání myčky ji převezme zásuvka pod troubou.
L14. V panelu je tlačítko „Smazat MY1 / T1“; po smazání myčky zůstane prázdné místo s nabídkou „Vrátit skříňku“.
L15. Hlášky s opravou jsou pod stránkou panelu na obou kartách, dokud je skříňka vybraná; bez výběru tam je věta za
    každý vadný kus s odkazem, který ho vybere.
L16. 3D editoru sestavy ukazuje i spotřebiče, dřez, varnou desku a digestoř; klik na spotřebič vybere jeho skříňku.
L17. Čelo myčky má značku sklopení i bez výběru a v malé kresbě (jinak vypadá jako zásuvka); tělo za ním je čárkovaně
    jen ve velkém čele. V panelu se kus jmenuje „Myčka“ / „Místo pro myčku“, uložené jméno skříňky zůstává pro vrácení.
L18. Číslo kusu v upozornění po vložení je to, které má po přečíslování sestavy.

## Známá omezení

- Posun samotného spotřebiče v přihrádce se vrátí (poloha patří přihrádce); jinam ho přesuneš uvolněním
  z přihrádky nebo `item.update host`.
- Nika se počítá ze světlosti přihrádky a hloubky korpusu; vynechaná záda pro troubu zatím nejdou nastavit
  jinak než smazáním zad skříně.
- Lednice ve vysoké skříni potřebuje přihrádku 1 772–1 788 mm – nastav velikost přihrádky ručně.

Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení): digestoř stojí zády u zdi, ne v líci skříněk, a patří
do výkresu své linky.
