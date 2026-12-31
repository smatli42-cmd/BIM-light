# Stav – desky (deska sleduje stěny)

Návrh: `docs/navrh-deska-sleduje-steny.md` (schváleno uživatelem 2026-12-09). Starší kroky desek (D1–D4,
vazba na místnost / stěny 2026-11-27) jsou v `docs/STAV-archiv-2.md`.

## Hotovo

### DS1a – hrany, dotyk, migrace (jádro) – 2026-12-09

- **Vazba po hranách:** deska nese `edges` – u každé hrany obrysu vazbu na stěnu (`wallIds`, `reference` líc /
  jádro / osa / vnější jádro / vnější líc vůči desce, `offset` mm do desky, `side`), volnou hranu nebo
  odpojenou (`detached`, zámek). Oblouková stěna = jedna oblouková hrana z více úseček obrysu (`segments`).
  Vazba celé desky na místnost (`link: room`) zůstává a platí pro každou funkci desky.
- **Dotyk** (`slab/contact.ts`, `contact-edges.ts`, `contact-overlap.ts`): rovnoběžně / soustředně, na čáře
  stěny nebo uvnitř tloušťky (1 mm), překryv po délce aspoň 100 mm (nebo celá kratší hrana), svislý dotyk
  i přes podlaží. Zakládá vazby při vytvoření desky (každou metodou), úpravě tvaru (bod, obrys, kóta), posunu,
  otočení / zrcadlení a kopii samotné desky.
- **Přepočet** (`slab/link.ts` › `followSlabs`, `edge-link.ts`): po změně stěny (posun, délka, tloušťka,
  skladba, oblouk) navázané hrany jdou se stěnou, sousední se protnou; volná hrana drží svou přímku.
  Nespočítatelný obrys = poslední platný tvar + upozornění, vazba zůstane. Smazaná stěna uvolní hranu
  v poslední poloze (upozornění). Rozdělená stěna: hrana nese obě části; sloučená: sloučenou stěnu.
- **Posun výběru** (`transform/movers-build.ts`, `shapers-build.ts`): deska se stěnami, na kterých visí,
  se posune a vazby drží; deska navázaná na stěnu mimo výběr (nebo na místnost) se sama neposune.
- **Migrace 82 → 83** (`slab/migrate-v82.ts`): stará vazba „podle stěn“ a zámky pryč; desky bez hran se při
  načtení navážou dotykem (`linkLegacySlabs` v `parseProject`); tvar se nemění. Tím je opravený hlášený
  případ uživatele (podlaha a strop se po posunu stěn neměnily).
- **Příkazy a dotazy:** `slab.linkByContact`, `slab.setEdgeLink`, `slab.restoreLink {edge?}`, `slab.unlink`
  (odpojí hrany), `slab.linkRoom` (každá funkce), `slab.linkWalls` (vazby bez tolerance); dotazy
  `slab.edges`, `wall.slabs`, `slab.list › edges`. Scénář AI `ai/scenario-slab-follow.test.ts`.
- **Rozhraní (minimum, celé v DS2):** info box „navázáno N z M hran na stěny“, Zrušit / Obnovit vazbu.
- Scéna `?ukazka=deska-sleduje-steny`, nápověda `docs/napoveda/prvky/deska-sleduje-steny.md`.
- Nález R1204-1 vzat s sebou: zábradlí po hranách desky se přepočítá až po deskách (`commands/follow.ts`).

### DS1b – dotyk od stěny – 2026-12-09

- **Nová, posunutá, prodloužená stěna naváže volnou hranu** (`slab/wall-contact.ts`, `followSlabs`): po příkazu
  se vezmou stěny, které přibyly nebo se změnily, a jen u nich se hledá dotyk s **volnými** hranami desek
  (stejná pravidla dotyku jako DS1a; `contactEdges` dostal parametr `only`). Navázaná a odpojená hrana se
  nemění; tvar desky také ne. Upozornění v `notes`: „stěna se dotkla desky – navázáno N hran“.
- **Rozdělení hrany** (`slab/edge-split.ts`): hrana nesla víc stěn za sebou; po změně už neleží na jedné
  přímce → každá stěna dostane svou hranu. Nerovnoběžné části mají nový roh v místě styku, rovnoběžné
  s odsazením spojí nová **volná hrana (schod)**. Upozornění „části rozdělené stěny se rozjely“.
- **Kopie se stěnami:** kopie desky i se stěnami (výběr, schránka) jde za kopiemi stěn – mapování id ve
  schránce ověřeno testem. Samotná deska: odkazy hran na stěny mimo balíček se při kopii na jiné podlaží
  nebo do jiného projektu zruší (hrana volná, `withoutEdgeLinks`), dřív to příkaz odmítl; v cíli ji naváže
  dotyk.
- Nález DS1a-1 vzat s sebou: kontrola celistvosti hlásí hrany, které nesedí s obrysem, a desku s `link`
  i `edges`.
- Scéna `?ukazka=deska-dotyk-od-steny`; nápověda doplněna.

### DS2 – rozhraní – 2026-12-09 (zapracováno do `main` na pokyn uživatele)

- Nástroj Deska **Podle místnosti** pro každou funkci (funkce podle typu).
- **Podle stěn:** čára stěny (vnitřní / vnější líc, hrany jádra, osa) + odsazení v info boxu; **Shift+klik**
  na stěnu = deska po celém obvodu prostoru (`slab.create walls {loopOf, point}`, `slab/wall-loop.ts`).
  Parametr `boundary` nahradily `reference` a `offset` (i `slab.linkWalls`).
- Vybraná deska: **řetízek** u navázaných hran, přeškrtnutý u odpojených (klik přepne); **pravé tlačítko na
  hraně**: odpojit / obnovit, navázat na stěnu (klik na stěnu), čára stěny, odsazení. Info box: stav, varování
  „vazbu nejde spočítat“.
- `slab.setEdgeLink` na stěnu, kterou hrana už nese, jen mění čáru / odsazení (nechá všechny stěny hrany);
  `slab.restoreLink` mění jen odpojené hrany (dřív přepočítal všechny).
- Nálezy DS1b-1 (hrana nese i nezměněnou stěnu za změněnou) a DS1b-2 (dělení obloukové hrany) vyřešeny.
- Scéna `?ukazka=deska-ovladani-hran`, nápověda doplněna.
- Připomínka uživatele 2026-12-09 (po ose s deskou −200 sjely dvě stěny ze čtyř): příčina starší pravidlo
  „stěna na nosné desce“ (`wall-height/base-slab.ts`) – bod osy přesně na hraně desky počítalo podle strany
  náhodně. Opraveno (23).
- Připomínky 2026-12-09 po vyzkoušení: (a) obrys desky byl v půdorysu vidět uvnitř řezané stěny (starší, od
  D1) – kusy hrany pod stěnou se nekreslí (24); (b) příčka se neprodloužila s obvodovou stěnou – ve scéně
  `deska-ovladani-hran` byla bez uloženého napojení (chyba scény DS2); opraveno, hlídač ukázek (25).

## Rozhodl Code (DS2, k potvrzení)

17. Klik na řetízek přepíná hned (jako zámek u kóty); nabídka je na pravém tlačítku.
18. Shift+klik desku rovnou vytvoří (kouzelná hůlka), bez potvrzení Enterem; obvod je po lících prostoru.
19. Řetízek leží 14 px dovnitř desky od středu hrany; u hrany kratší než 28 px na obrazovce se nekreslí.
20. Čára a odsazení v info boxu platí jen pro metodu Podle stěn; u ostatních metod je určí dotyk.
21. Deska podle místnosti řetízky ani nabídku hrany nemá (jde za místností celá).
22. V místnosti klik dál vybírá nejdřív místnost, deska je přes Tab (chování se neměnilo).
23. Stěna na nosné desce stojí, jen když deska leží pod její osou z obou stran (i dvě desky stýkající se na
    ose). Deska končící na ose spodek ani vršek stěny nemění.
24. V půdorysu se u desky pod řezem nekreslí hrana, která má z obou stran půdorys vyšší stěny (i pod oknem
    s parapetem); v dveřním otvoru a na líci stěny vidět je. Vybraná deska ukazuje celý obrys.
25. Příčku s obvodovou stěnou drží jen uložené napojení (základ 24); nenapojený konec za stěnou nejde
    (fronta DS2-3, DS2-4).

## Rozhodl Code (revize výstupů 2026-12-29, k potvrzení)

- Objem stropu podkroví ve výkazu je bez stěn, kterými prochází (zdivo patří zdi). Podlaha v podkroví se počítá celá
  i pod 1,30 m; do plochy místnosti dál platí mez výšky. Podrobně `docs/revize/2026-12-29-vystupy.md`.

## Rozhodl Code (DS1a, k potvrzení)

1. Vazba hrany ukládá i stranu stěny, na které leží deska (`side`); reference se berou vůči desce (vnitřní =
   blíž k desce). `offset` je kladný směrem do desky.
2. Když čáry splývají (stěna bez omítek: líc = jádro), přednost má líc, pak vnější líc, osa, jádro, vnější jádro.
3. Svislý dotyk: spodek stěny se bere i o skladbu podlahy níž (do 300 mm, jako `wall-height/base-slab.ts`) –
   nosná deska pod podlahou (horní líc −150) nese stěny 1.NP a naváže se na ně.
4. Překryv po délce se měří po obrysu stěny i s napojením v rozích (vnější líc rohu sahá až k rohu), ne po
   referenční čáře.
5. Oblouk: řada tětiv do 3,5° podél soustředné čáry obloukové stěny je jedna oblouková hrana. Začíná-li obrys
   uprostřed oblouku, jsou to dvě hrany na téže stěně (roh mezi nimi se jen přisune na oblouk).
6. Migrace dat jen odstraní starou vazbu a zámky; vazby dotykem počítá načtení nad hotovým modelem (datová
   migrace nesmí volat dnešní geometrii stěn – zmrazený tvar).
7. Deska podle místnosti: ruční úprava tvaru nebo posun samotné desky vazbu na místnost nahradí vazbami
   hran dotykem (jinak by se tvar vrátil podle místnosti); ve výběru jde deska za místností.
8. `slab.unlink` = všechny hrany odpojené (zámek). `slab.restoreLink` vrátí odpojené hrany dotyku; hrana,
   která se stěny už nedotýká, zůstane volná – na stěnu ji naváže `slab.setEdgeLink` (hrana se přesune na
   čáru stěny, výchozí vnitřní líc bez odsazení).
9. `slab.create` s `roomId`: funkce desky podle typu (dřív vždy podlaha); od DS2 i nástroj v aplikaci.
10. Příkaz, který změní počet bodů obrysu a hrany nechá (neznámá cesta), vede k novému určení vazeb dotykem.
11. Upozornění „vazbu nejde spočítat“ jen po změně stěny, na které deska visí (ne po každém příkazu); stav
    ukáže i dotaz `slab.edges` (`state: cannotCompute`). Kontrola celistvosti hlásí jen odkaz hrany na
    neexistující stěnu.
12. Kopie desky: vazby dotykem v novém místě; kopie desky i se stěnami se naváže na kopie stěn (stěny se
    kopírují dřív). Mapování id ve schránce ověří DS1b.
13. Sloučení stěn: hrana na druhé stěně převezme sloučenou; byla-li druhá stěna kreslená opačně, strana se
    otočí.

## Otevřené

- Vazba střechy na obrys budovy (mimo rozsah návrhu, samostatný krok).
- **K rozhodnutí uživatele:** vypnout automatické prodloužení stěny k nosné desce úplně (stěnu připojí jen
  příkaz „Připojit spodek / vršek“, jako Revit)? Ruší pravidlo potvrzené 2026-11-28 (`STAV-rezy.md`).

## Rozhodl Code (DS1b, k potvrzení)

14. Dotyk od stěny hledá jen u stěn, které příkaz přidal nebo změnil (ne u všech stěn při každé změně), a jen
    u volných hran; uvolněná hrana se tak nenaváže na nesouvisející stěnu, která tam stojí od začátku.
15. Rozdělená hrana: každá část dostane hranu se stejnou referencí a odsazením; styk = střed mezi koncem
    předchozí a začátkem další části. Rovnoběžné čáry s odsazením > 1 mm spojí volná hrana (schod).
16. Hrana, která se do jiného projektu / podlaží kopíruje bez své stěny, se uvolní (ne odmítnutí příkazu).
- **Editor typů s velkým náhledem** pro stěny, desky a střechy (zapnuto 2026-12-22): stav a „Rozhodl
  Code“ v `docs/editor-typu-skladby.md`.

## Rozhodl Code (ukázka dům s podkrovím 2026-12-22, k potvrzení)

1. **Výměra místnosti kolem schodiště** je bez otvoru ve stropě pod ní – otvor podlahu nemá. Zdroj: nařízení
   vlády 366/2013 Sb. § 3 odst. 2 (https://www.zakonyprolidi.cz/cs/2013-366): u bytu ve více podlažích se k ploše
   místností počítá jen dolní průmět schodiště, tedy jednou, ve spodním podlaží.
   Stejný obrys má skladba podlahy, podhled i výkaz ploch (fronta-nalezu-2 DP-3).
2. **Povrchy pod šikminou:** malba a obklad končí na rovině střechy; podhled místnosti jde po šikmině a ve výkazu je
   její skutečná (šikmá) plocha v řádku „Strop“; na výkresu obkladu má každá šikmina vlastní panel. Nižší střecha pod
   podlahou místnosti povrchy neřeže (DP-2).
3. Líc místnosti přes dvě stěny v jedné přímce se dělí na jejich styku – každý kus má svou výšku a otvory (DP-2).
4. Podél otvoru v podlaze (schodiště, šachta) není sokl; jeho pás převezme úprava nad ním (DP-17).
5. **Podlaha v širokém otvoru (nález z praxe 2026-12-28):** každá místnost dostane jen úsek otvoru, ke kterému
   přiléhá; pod čelem příčky a pod zdí postavenou v otvoru podlaha není. Volby *celá jedné straně / žádná* platí
   pro všechny úseky (`room/floor.ts`).

## Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení)

1. **Výměna typu desky:** měla-li deska funkci podle starého typu, vezme si funkci nového (základová deska změněná
   na strop je dál nosná deska, i v IFC). Ručně zvolená funkce a plochá střecha zůstanou. Vzor: v Revitu je funkce
   vlastností typu.
2. **Podlaha podle místnosti zkopírovaná i s místností** (kopie podlaží) sleduje kopii místnosti, ne jen stěny.
3. **Tah z plochy nevybrané desky nebo střechy táhne rámeček výběru** (4-4, pravidla-interakce: tažení z prázdného
   místa = rámeček; Revit i Archicad). Dřív rámeček začatý v místnosti posunul desku pod ní. Klik ji vybere, vybraná
   se tahem posune, za hranu jde táhnout hned.
4. **Schod mezi zdmi různé tloušťky** (4-3) v obrysu desky podle stěn zmizí, když zdi mají na zvolené čáře společný
   líc, a zase vznikne, když se rozejdou.
5. **Podlaha se dotykem naváže na stěny svého podlaží** (6-8). „Přednost má stěna pod deskou“ platí pro nosné desky a
   střechu, které na ní leží; podlaha je v místnosti mezi stěnami. Dřív podlaha 1.NP kreslená obdélníkem šla se
   stěnami 1.PP.

## Rozhodl Code (nálezy z praxe 2026-12-30, k potvrzení)

1. **Podlaha ve dveřích nové zdi, která stojí v širokém otvoru staré zdi, zůstane.** Stará zeď má v tom místě otvor,
   nestojí tam. Od 28. 12. se počítala bez otvorů a proužek podlahy ve dveřích zmizel. Správný je tedy původní obrys.
2. **Uložený obrys podlahy se přepočítá až s první úpravou prvků.** Změní-li se plocha, i když se stěny ani místnost
   nezměnily (obrys spočítala jinak starší verze programu), program to řekne: „plocha 14,00 → 12,00 m²“.

## Rozhodl Code (návrhy 30. 12., A18, 31. 12. 2026)

1. Prázdná *Horní hrana* nové desky = podle funkce typu (jako dosud výchozí stav); číslo platí i pro další desky, dokud
   pole nevymažeš.
2. Vrstva skladby jde zadat nejvýš 10 000 mm (stěna, deska, střecha i jejich hromadné zadání). Hlídá to jen zadání;
   soubor s větší vrstvou se otevře beze změny.
