# BIM-light – stav: nábytek na míru

Zadání: `docs/navrh-nabytek-na-miru.md` (varianta A, etapy N1–N4). Pokyn uživatele 2026-12-10: „zacni
s nabytkem protoze dokud to neuvidim tak nebudu vedet jestli je to dobre“ – otevírání jako u oken (kap. 5).
Funkce za přepínačem `?flags=nabytek`, náhled `nahledy/nabytek` (…/nahled/nabytek/), scéna `?ukazka=nabytek`.

E4a–c (police, šatní deska, prosklená dvířka): `docs/STAV-nabytek-e4abc.md`.

## N1a – skříň z dílců (hotovo, ke schválení)

Akceptační list:

1. Skříň 820 × 1500 × 280, sokl 80, 2 police, 2 dvířka → 10 dílců (2 boky, dno, strop, záda, sokl, 2 police,
   2 dvířka), obálka dílců = 820 × 280 × 1500.
2. Dvířka dvoukřídlá: každé křídlo (820 − 3) / 2 široké, závěsy vlevo a vpravo; nemožný rozměr (police se
   nevejdou, sokl vyšší než skříň) příkaz odmítne česky.
3. Klik nástrojem **Skříň** u stěny (do 800 mm) → záda na líci stěny, bod = střed šířky; jinde natočení 0.
4. Půdorys: hrubá = obrys; střední = korpus + dvířka se značkou otevírání; jemná = všechny dílce, zakryté
   čárkovaně.
5. Značka otevírání jako u oken (čárkovaná přímka v plné šířce + oblouk k zavřenému křídlu), u dvou křídel
   od krajů ke středu; vypínatelná položkou stylu *Nábytek › Otevírání dvířek*.
6. 3D: jedno těleso na dílec, barva podle materiálu role; klik ve 3D vybere skříň.
7. Info box: skříň (označení, název, natočení, rozměry korpusu, role) a vybraný dílec (rozměry, poloha,
   natočení, role, materiál, závěsy).
8. AI: `cabinet.create / update / setCorpus / setRole / setBoard`, dotaz `cabinet.list`, scénář
   `ai/scenario-cabinet.test.ts`.

## Rozhodl Code (k potvrzení)

1. **Místní souřadnice skříně:** počátek = levý přední dolní roh při pohledu na čelo; x doprava po čele,
   y dozadu ke stěně, z nahoru. Natočení skříně = směr osy x v půdorysu.
2. **Korpus:** boky na podlahu v plné výšce, dno nad soklem mezi boky, strop mezi boky, záda vložená mezi boky,
   sokl mezi boky v líci čela, police s odsazením 20 mm od čela rovnoměrně, dvířka na čele od soklu po vršek
   (obložená, spára 3 mm mezi křídly). Obvyklá stavba korpusu z LTD (Blum / imos výchozí šablony).
3. Skříň se v půdorysu **kreslí vždy pohledem shora**, rovinou řezu se neřeže (Revit / Archicad: nábytek jako
   pohled shora; řez skříní až N2).
4. Čárkovaná čára značky a zakrytých dílců = existující význam čáry `hidden` (tenká čárkovaná čára přes funkci
   grafiky); vlastní typ `dashed-fine` z větve oken zatím v `main` není.
5. Geometrie značky ve sdíleném modulu `geometry/swing.ts` (úhel otevřeného křídla 20°), modul oken nedotčen;
   po sloučení větve oken se sjednotí.
6. Krok převodu 86 → 87 jen doplní prázdný seznam skříní (vývojová fáze, bez převodu dat).
7. Materiály knihovny **LTD bílá** a **LTD dub dekor** (šrafa dřeva); role nese i dekor a hranu (text).
8. Dílec je „zakrytý“, když ho v půdorysu celý zakryje jediný jiný dílec nad ním (police pod stropem, dno).
9. Zrcadlení skříně zrcadlí dílce v obálce a prohodí strany závěsů dvířek.
10. `cabinet.setCorpus` dílce přestaví znovu – ruční úpravy dílců se ztratí (zámek ručních úprav až N3).

## N1b – úpravy dílců, šikmina, seznam dílců (hotovo, ke schválení)

Akceptační list:

1. Dílec zvolený v info boxu se v půdorysu zvýrazní a má úchopy: střed hrany v rovině desky (vodorovný dílec
   4 hrany, svislý podélný hrany x, svislý příčný hrany y) mění rozměr, protější hrana stojí; střed dílce
   ho posune. Zápis `cabinet.setBoard` = jeden krok Zpět.
2. `cabinet.addBoard` přidá dílec (tloušťka podle role), `cabinet.deleteBoards` dílce smaže (poslední ne);
   v info boxu tlačítka Přidat dílec (police v půlce výšky) a Smazat dílec.
3. Vybraná skříň má dočasné kóty k nejbližším stěnám (jen ke čtení).
4. Skříň pod šikminou: tělesa dílců oříznutá spodním lícem střechy (sedlová střecha = nižší z rovin); dílec
   celý nad střechou ve 3D zmizí. Scéna `nabytek`: skříň A12 u okapové stěny seříznutá, A14 u štítu celá.
5. Seznam dílců (info box, dotaz `cabinet.parts`): pozice, název, materiál, dekor, hrana, přířez
   d × š × t, počet; stejné dílce sečtené, seříznuté označené.

## Rozhodl Code N1b (k potvrzení)

11. Ořez šikminou je jen odvozená geometrie (3D, seznam); data dílce zůstávají obdélníková = přířez.
    Půdorys kreslí dílce dál celé (pohled shora); výkres skříně s tvarem šikminy až N2.
12. Tloušťka a výška dílce se úchopy nemění (jen pole v info boxu) – v půdorysu nejsou vidět.
13. Kóty dílců ve skříni (řetěz po dílcích) až výkres skříně N2; při výběru jen odstupy skříně od stěn.
14. Vybraný dílec je stav rozhraní (neukládá se, není v Zpět), platí pro jedinou vybranou skříň.

## Známá omezení (kontrola rozdílu N1b, k týdenní kontrole)

- Dočasné kóty vybrané skříně se počítají při každém vykreslení (jako u stěn); při mnoha skříních hlídat výkon.
- Dílec, kterého se rovina střechy dotkne jen hranou, nedostane víko řezu (těleso je stejně celé pod střechou).
- `cabinet.setRole` s tloušťkou nemění polohy sousedních dílců (zámek a napojení dílců až N3).

## N1c – připomínky uživatele 2026-12-11 (hotovo, ke schválení)

Akceptační list:

1. Výchozí kresba nábytku: Studie podrobně (dílce, zakryté čárkovaně), Projekt zjednodušeně (obrys); mění se
   jen tovární hodnoty položek skupiny Nábytek, předloha podrobnosti stylů ne.
2. Značka otevírání dvířek čárkovaná drobná (`dashed-fine`) perem 1 ve všech podrobnostech.
3. Šikmina zaklopená: šikmý dílec role „zaklopení“ rovnoběžný se šikminou nad korpusem; ve 3D, v seznamu dílců
   (rozměry přířezu po vrstevnici × po spádu) a v půdorysu (Studie, jemná). Scéna `nabytek`: A12 zaklopená.
4. Šikmina podle střechy s odsazením; zámek (základ 16) ji nastaví ručně – nízká strana, sklon, výška; střecha
   ji pak nemění, odemknutí ji vrátí ke střeše. Příkaz `cabinet.setSlope`, dotaz `cabinet.list › slope`,
   info box Šikmina, scénář AI.
5. Přichytávání nábytku při vkládání i přesunu: k líci stěny a k jiné skříni (bok k boku, zarovnání čel
   a zad), Alt vypne.

## Rozhodl Code N1c (k potvrzení)

15. Studie / Projekt se odlišují továrními hodnotami položek nábytku podle předlohy podrobnosti (hrubá =
    Studie = dílce, střední = Projekt = obrys); styl si nic neukládá, „Obnovit“ vrací tyto hodnoty.
    Otevírání dvířek se kreslí i v Projektu (jako u oken), obrys korpusu s dvířky je jen na zapnutí.
16. Zaklopení je odvozený dílec (geometrie k hostiteli, základ 4), ne dílec v datech: horní líc na šikmině,
    přes korpus bez dvířek; dvířka před korpusem končí až na šikmině, ostatní dílce pod zaklopením.
17. Odsazení od střechy se měří kolmo na střechu; ruční šikmina je vždy kolmá na jednu stranu skříně
    (zamknutí šikmé střechy pod úhlem k skříni zaokrouhlí směr na nejbližší stranu).
18. Zamknutí bez zadaných hodnot vezme současnou šikminu ze střechy (ta, která skříň řeže nejvíc); bez
    střechy výchozí 45° vzadu ve výšce skříně. Změna nízké strany, sklonu nebo výšky šikminu zamkne sama.
19. Přichytávání posouvá, nenatáčí: hrana rovnoběžná do 1° a do 12 px; ve směru šířky boky, ve směru hloubky
    čelo a záda; u výběru víc skříní se přichytí první a ostatní jdou stejně. Nová role `cover` je ve formátu
    87 (změna formátu ještě není v `main`, verze se nezvyšuje).

## N2a – skříň v pohledu a řezu (hotovo, ke schválení)

Akceptační list:

1. Pohled (i řez) na čelo skříně: dílce jako pohledové plochy, na dvířkách k pozorovateli úhlopříčky otevírání
   s vrcholem uprostřed strany závěsů, drobně čárkovaně perem 1 (položka `cabinet.viewOpening`).
2. Police a příčky celé za zavřenými dvířky čárkovaně (položka `cabinet.viewHidden`).
3. Svislý řez: každý proříznutý dílec samostatný řezaný kus se šrafou materiálu (spáry mezi deskami vidět),
   i se šikminou a zaklopením; dvířka z boku značku nemají.
4. Dotaz `section.elements` vrací skříň (category `furniture`) v `cut` i `seen`; scénář AI.
5. Scéna `nabytek`: řezy Pohled A14 a Řez A14; náhled skupiny Nábytek v Nastavení zobrazení i pro řez.

## Rozhodl Code N2a (k potvrzení)

20. N2a (skříň v řezu a pohledu) je stavební kámen editoru skříně (`docs/navrh-editor-skrine.md`, schváleno
    2026-12-11): pohled na čelo a svislý řez editoru kreslí stejné jádro. Další na řadě E1 (okno editoru),
    pak E2 přihrádky, E3 pohodlí; list atypu (výkres) potřebuje obecné výkresové listy, které BIM-light
    zatím nemá – velká věc mimo nábytek, ke schválení uživatelem.
21. Úhlopříčky jen na čele dvířek mířícím k pozorovateli (Archicad / Revit: značka otevírání v pohledu zepředu);
    zezadu a z boku se nekreslí.
22. „Za dvířky“ = dílec celý zakrytý dvířky před ním (po jednotlivých dvířkách, přes spáru do 5 mm; otevřená
    nika mezi dvířky zakrytá není – kontrola rozdílu N2a).

## E1 – okno editoru skříně (hotovo, ke schválení; `docs/navrh-editor-skrine.md`)

Akceptační list:
1. Vybraná skříň › *Upravit v editoru*, dvojklik nebo Ctrl+T → záložka „Editor skříně · A14“ v pracovním okně.
2. Velké čelo 1 : 20 se šikminou, stěnou a podlahou kolem; malý řez a půdorys, klik je prohodí s velkým.
3. Klik do čela vybere dvířka (jsou před policí), v řezu polici; dílec je zvýrazněný, vpravo jeho vlastnosti.
4. Změna v editoru (rozměr dílce, šikmina) je hned v půdorysu, 3D i seznamu dílců dole; Ctrl+Z ji vrátí.
5. AI: `app.editor { open: 'cabinet', cabinetId }` otevře editor; smazaná skříň → okno ukáže zase půdorys.

## Rozhodl Code E1 (k potvrzení)

23. Pohledy editoru jsou dočasné řezy (neukládají se): čelo 600 mm před skříní, řez středem šířky, pohled
    doprava; kreslí je jádro řezů, takže ukazují i okolí. Podrobnost jemná, měřítko 1 : 20 (výkres atypu).
24. Editor nemá vlastní ukázkovou scénu – stačí `?ukazka=nabytek&flags=nabytek` (skříň A14) a tlačítko
    v info boxu; stav okna (záložka) je rozhraní, ne model. Scénář AI = nástroj `app.editor`, ne nový příkaz.
25. Vlastnosti vpravo jsou tytéž sekce jako v info boxu (bez seznamu dílců, ten je dole); kóty v pohledech
    a tažení hran až v E2 (přihrádky).

## E2 – přihrádky (hotovo, ke schválení; `docs/navrh-editor-skrine.md` 2.3–2.5)

Akceptační list (scéna `?ukazka=editor-skrine&flags=nabytek`, skříň A20):
1. Klik do přihrádky na čele ji vybere, Tab → nadřazené dělení až celá skříň, Shift přidá, Esc zruší.
2. Rozdělit svisle / vodorovně na n → příčky / pevné police; *Jen čelo* → dvoje dvířka nad sebou bez desky.
3. Obsah přihrádky (čelo, závěs, police) vytvoří dílce samy; dvířka sahají přes boky a k ose příčky se spárou 3 mm.
4. Klik na číslo kóty = políčko; zadaná světlost je pevná, ostatní rovnoměrné si rozdělí zbytek; *Srovnat na stejné*.
5. Ručně upravený dílec dostane zámek 🔒 a přestavba ho nepřepíše; *Zrušit ruční úpravu* ho vrátí přihrádce.
6. Při otevřeném editoru info box skříně jen odkáže do editoru (vlastnosti jen v panelu editoru).

## Rozhodl Code E2 (k potvrzení)

26. Velikost přihrádky = **světlost** mezi deskami (truhlářsky); rovnoměrné přihrádky mají stejnou světlost.
    Mřížka polí okna měří osa k ose – skříň si strom před rozložením přepočte (jeden mechanismus, základ 18).
27. Příčka i pevná police z dělení mají tloušťku korpusu (role korpus / police fixní jen určuje materiál).
28. Klik do čela vybírá přihrádku (Polyboard); dílec se vybírá v řezu, půdorysu nebo v seznamu dílců –
    návrh 2.3 „do 5 px od hrany dílce“ se na čele s dvířky přes celou plochu neosvědčil (dvířka by vždy vyhrála).
29. Zásuvky a šatní tyč zatím ne (potřebují tělo zásuvky / výsuv a nový druh dílce) – přijdou s E3.
30. Formát skříně (`spaces`, `gen`, `locked`) patří do dosud nevydané verze 88 (žádné další zvýšení).
31. Malý pohled 3D v editoru (návrh 2.2) přijde s E3 (3D s otevřenými dvířky); E1 má čelo, řez a půdorys.
32. Zámek dávají jen úpravy tvaru, polohy a role dílce; název a vlastní materiál přestavbu přežijí bez zámku.
33. Smazaný dílec z přihrádek si skříň pamatuje (`removed`), přestavba ho nevrátí; nový obsah té přihrádky ano.
34. Přihrádka pod 50 mm světlosti = příkaz odmítne („nevejdou se“). Známé omezení: klíč dílce závisí na cestě
    přihrádky – zamčený dílec po rozdělení / sloučení okolí zůstane, jak byl (zamčený = nepřepisuje se).

## Připomínky uživatele k náhledu 99d16220 (2026-12-11, přes koordinátora)

Pořadí: 1 hned, pak E2 s body 3, 4, 5, 2, pak E3 s body 6, 7, pak kóty a legenda (list atypu zatím ne).
1. ✅ Značka otevírání obráceně – čáry vycházejí z rohů u pantů, vrchol uprostřed strany úchytky.
2. ✅ Druhy pantů naložený / polonaložený / vložený (rozměr a poloha čela, kresba, 3D, seznam dílců).
3. ✅ Skříň od nuly: nástroj Skříň vloží prázdný korpus, vše ostatní v editoru.
4. ✅ Svislé dělení na n s příčkami (E2).
5. ✅ Zásuvky × n: čelo + korpus zásuvky (bočnice, dno, záda), 3D, seznam dílců, značka v pohledu.
6. Madla / úchytky (řada druhů, délka, poloha; kování, ne dílec) – E3.
7. Materiály ve 3D zjednodušeně (dřevo jednou barvou, paleta; celá skříň / role / dílec) – E3.

## Rozhodl Code – připomínky (k potvrzení)

35. Značka otevírání dvířek skříně je podle připomínky obráceně než u oken v programu: okna (window/,
    ČSN 01 3420) mají vrchol u závěsů. Kód oken jsem neměnil – rozpor hlásím koordinátorovi.
36. Čelo zásuvky v pohledu: úhlopříčky do kříže (zvyklost truhlářských výkresů); zásuvky se rozdělí
    rovnoměrně se spárou 3 mm. Korpus zásuvky: vůle výsuvu 13 mm na stranu, délka výsuvu po 50 mm
    (nejméně 250), 10 mm nade dnem a 30 mm pod další zásuvkou, deska 16 mm (nová role korpus zásuvky);
    nižší než 50 mm se nevyrobí. Zásuvka nižší než 80 mm = příkaz odmítne. Nejvíc 8 zásuvek v přihrádce.
37. Pant patří přihrádce (všechna její čela stejně); v panelu dílce se nastaví přihrádce, ze které čelo je.
    Naložený na příčce sdílené s dalším čelem jde k ose (dvě naložená čela se nemohou překrýt – zvyklost
    kování Blum: na středové příčce polonaložený). Polonaložený na kraji kryje půl boku. Vložený: spára
    3 mm k boku, dnu, stropu i příčce; korpus pak stojí od čela skříně a police ustoupí o tloušťku čela.
38. Skříň uložená před přidáním rolí zásuvek vezme tloušťku z výchozích (bez migrace, vývojová fáze).

## Připomínky uživatele k náhledu (2026-12-11, druhé kolo, přes koordinátora)

Pořadí: 1 (ověřit), pak 5, 7, 2, 6, 3, 4, pak E3 (úchytky, materiály 3D, tah po 32 mm, šablony).
1. Značka otevírání – nechávám, jak je; čeká se na odpověď uživatele A / B (okna se nemění).
5. ✅ Klik na číslo kóty: políčko hned v úpravě s označeným číslem, Enter potvrdí, Esc zruší.
7. ✅ Sbalený seznam dílců = tenká lišta s počtem dílců; rozbalený jde tahem zvětšit.
2. ✅ Editor kreslí jen skříň (bez stěn, desek a střechy).
6. ✅ Výběr kterékoli části v každém pohledu, Ctrl / Shift přidá; lišta ikon nad pohledem; panel vpravo
   jen krátké vlastnosti výběru.
3. ✅ Čára řezu v půdorysu editoru jde tahem posunout (přichycení ke středu skříně a přihrádek), Zpět.
4. ✅ Vlastní kóty v editoru (nástroj Kóta v liště, přichycení k rohům a hranám dílců), patří pohledu skříně.

## Rozhodl Code – druhé kolo připomínek (k potvrzení)

39. Opakovaný klik na stejné místo prochází přihrádka → dílce pod kurzorem (od nejbližšího) → zase přihrádka.
40. Ikona v liště bez výběru působí na celou skříň; Police / Zásuvky opakovaným klikem přidají další.
41. Šatní tyč přijde s kováním v E3 (spolu s úchytkami), ne v liště teď.
42. Řez editoru se pamatuje u skříně (`editorCut`, mm od levého boku); chybí = střed. Přichytí se do 8 px.
43. Vlastní kóta: dva body v lokální soustavě skříně (podle pohledu) + odsazení; vodorovná / svislá podle
    delšího průmětu (jako kóta v Archicadu v pohledu). Pohne se se skříní. Kóta v řezu se váže k poloze
    řezu jen svislými souřadnicemi (y, z) – po posunu řezu zůstane. Na výkresový list přijde s výkresem atypu.
44. V okně editoru platí Ctrl+Z / Ctrl+Y a Delete (smaže vybrané dílce, kótu, nebo vyprázdní přihrádku).

45. Ikona lišty na vybrané dělení (nebo bez výběru na celou skříň) působí na všechny přihrádky uvnitř
    (Polyboard); dřív je tiše vynechala – příčina připomínky „závěsy vpravo jsou vlevo“ (značka A platí).
46. Zrcadlení skříně zrcadlí i přihrádky (pořadí sloupců, závěs jedněch dvířek) a přepíše klíče dílců;
    zamčené a smazané dílce zůstanou u své přihrádky. Řez editoru a kóty čela a půdorysu se překlopí.

## E3 – pohodlí (rozpracováno, pořadí od koordinátora: úchytky, tyč, materiály 3D, tah 32 mm, šablony, 3D otevřená)

- ✅ Úchytky: madlo (řada roztečí), knoflík, úchytková lišta, tlačný otvírač; pohled, 3D, seznam kování.
- ✅ Šatní tyč: kování přihrádky (ovál 30 × 15, osa 60 mm pod horní deskou, uprostřed hloubky).
- ✅ Materiály ve 3D: paleta 7 dekorů (LTD z knihovny), na výběr / čela / roli / celou skříň.
- ✅ Tah na čele: příčka / pevná police (polovina páru, po 10 mm), nastavitelná police po 32 mm; Shift volně.
- ✅ Šablony: 6 vestavěných s obrázky v liště editoru, příkaz cabinet.fromTemplate.
- ✅ 3D otevřená: dvířka o 90° na straně pantu, zásuvky vysunuté o polovinu výsuvu (jen zobrazení).
- ✅ Kóty skříně (položka kresby, pohled a řez) a legenda dílců (výkaz ze zdroje cabinet-parts).

## Rozhodl Code E3 (k potvrzení)

47. Úchytka patří přihrádce (všechna její čela stejně), kreslí se jako těleso před čelem (28 mm), bez
    materiálu (šedá) do kroku Materiály. Poloha: dvířka svisle 40 mm od hrany úchytky (osa); spodní
    skříňka (čelo do 1100 mm nad podlahou) 60 mm pod horní hranou, horní (od 1300 mm) 60 mm nad spodní,
    jinak střed ve 1050 mm; zásuvka vodorovně uprostřed. Madla po roztečích 96 / 128 / 160 / 192 / 256 / 320.
48. Paleta dekorů = materiály LTD v knihovně (bílá, šedá, antracit, černá, buk, dub, ořech), jedna barva
    bez textury. Dekor role nebo celé skříně zruší vlastní materiál dílců té role (jinak by změna „nebyla
    vidět“); dekor vybraných dílců jim dá vlastní materiál. Kování zatím bez materiálu (šedé).
49. Tah příčky mění světlost dílu před ní (vlevo / nad ní) jako pevnou; přichycení k polovině páru
    sousedních dílů, jinak po 10 mm, nejméně 50 mm. Nastavitelná police po 32 mm od dna přihrádky (bez
    posunu 37 mm od čela – to je vodorovná řada děr). Tah = živá změna příkazy sloučená do jednoho kroku.
50. Šablony zatím vestavěné (data v jádře); vlastní šablony uživatele v knihovně a nabídka hned po umístění
    skříně přijdou s knihovnou nábytku. „Vestavba mezi stěny“ (rozměry z místa) taky později – potřebuje
    místo z půdorysu. Šablona zachová polohu a natočení skříně, smaže seznam smazaných dílců.
51. 3D s otevřenými dvířky je stav 3D okna, ne data modelu (nic se neukládá, příkaz není potřeba – AI
    otevřené tělesa nepotřebuje; jádro má openCabinetSolids). Dvířka o 90° kolem zadní hrany na straně
    pantu, zásuvka i s korpusem a úchytkou vyjede o polovinu délky korpusu. Zavření 3D okna stav vrátí.
52. Automatické kóty skříně = položka kresby cabinet.viewDims (pohled a řez), generované při kreslení
    (neukládají se), výchozí jen v jemné podrobnosti – editor a budoucí výkres atypu je mají, řezy
    projektu ve Studii / Projektu ne. Řady pod a vlevo: 1 dílce (desky tenké ve směru kóty, bez korpusů
    zásuvek), 2 čela se spárami („1/n“ u stejných čel vedle sebe), 3 celkové. Řetěz dílců je jeden pro
    celou skříň (ne po sloupcích). V editoru čela celkové rozměry kreslí kóty-políčka ve 3. řadě.
53. Legenda dílců = výkaz ze zdroje „Dílce nábytku“ (cabinet-parts) s předvolbou: seskupení atyp, skupina,
    materiál / kování, tloušťka, dekor, hrana; součty počtu a plochy. Skupiny podle vzoru (1 korpus a záda,
    2 dvířka a čela, 3 sokl a dolištování, 4 police, 5 korpusy zásuvek, 6 kování) – číslo kvůli pořadí.
    Legenda je jedna na projekt (všechny skříně, po atypech); tlačítko v editoru ji založí nebo otevře.
    Nový zdroj výkazu bez zvýšení SCHEMA_VERSION (jako zdroje schodiště K5b).
54. Kóty skříně jen pro skříň rovnoběžnou nebo kolmou k rovině řezu (šikmo natočená by měla kóty z obálek
    dílců). Zatím bez skupiny anotací a bez odsunu kót více skříní v jednom řezu projektu (výchozí vypnuto
    mimo jemnou podrobnost) – vyřeší výkres atypu (jeden výřez = jedna skříň).
55. Vodorovné dělení (připomínka uživatele): díly nad sebou dostanou 0 polic (dělí je příčka; jen čelo police rozdělí) a zásuvky
    rozdělené (nejméně 1); svislé dělení obsah zkopíruje celý (police patří ke sloupci).
56. Pohledy editoru izolují skříň (dočasná izolace řezu): okolí se nekreslí ani nezakrývá; ořez šikminou
    počítá dál celý model.
57. 3D v editoru: čtvrtý pohled (malý pod půdorysem), jen tato skříň, kamera zepředu zleva mírně shora;
    zvětšení tlačítkem Zvětšit (klik do malého 3D otáčí, neprohazuje). Otevřená dvířka jen v 3D editoru
    (zaškrtávátko), nezávisle na tlačítku 3D otevřená (3D okno projektu).
58. Prostřední tlačítko posouvá ve všech oknech editoru (malá i velké), kolečko jen ve velkém.
59. Automatické kóty (připomínka uživatele): celé mm; řetěz 1 jen světlosti a sokl (tloušťky desek ne).
    Smazaná kóta = klíč `čelo|bok:řetěz/i` v `hiddenDims` skříně (zámek, základ 16) – po přestavbě se
    stejným pořadím úseků zůstane smazaná i kóta s jinou délkou. Přepsání čísla: světlost / čelo →
    velikost přihrádky o rozdíl (přihrádka do 80 mm od úseku), celková → korpus; sokl, spára, úchytka jen
    hláška. Výběr klikem, Ctrl přidá; políčko čísla až druhým klikem na vybranou kótu.
60. Pevná police = dělení řad s příčkou (jedna nastavitelná se stane pevnou, zbytek se rozdělí); Shift
    ubere = sloučí dělení řad vybrané přihrádky. Nastavitelná má 4 kolíky Ø 5 mm (kování v legendě)
    a v pohledu kroužky pod konci (položka Kolíky nastavitelných polic, jen jemná podrobnost).
61. Sokl předsazený (`corpus.plinthStyle: 'flush'`): líc v líci čel, bez čel o tloušťku soklu před
    korpusem; přes celou šířku. Přepínač ve vlastnostech korpusu (u soklu), ne v liště.
62. Zdvojená deska: uložená vlastnost dělení `double` (mezera mezi deskami, mm; mřížka polí GridSplit),
    mezera dělení = 2 × tloušťka korpusu + double – přežije změnu tloušťky. Gen druhé desky
    `bar:<cesta>:<i>:2`. Přepsání jména zůstane.
63. Klíč smazané automatické kóty = dílce na koncích úseku (`gen`), ne pořadí – po přidání police či příčky
    jinde zůstane smazaná; kóty kratší než 50 mm (spáry) se nepřepisují.
64. Známé omezení (z kontroly, k pozdější opravě): klíč smazané kóty bere první dílec s hranou na konci
    úseku, přidaná deska se stejnou hranou může klíč změnit (kóta se vrátí).
65. Rozhodnutí uživatele 2026-12-11 – 5: automatické kóty jen hlavní – čelo šířka a výška (kóty-políčka
    editoru), řez a půdorys celková hloubka (v řezech projektu celková šířka / hloubka a výška). Řetězy po
    dílcích, čela se spárami, „1/2“ a úchytky zrušené; kóty přihrádek na čele také (světlost ve vlastnostech).
66. Nová skříň (připomínka 1): tlačítko v horní liště za přepínačem, skříň v počátku aktivního podlaží
    (ne klikem – v prázdném projektu není k čemu se vztáhnout); tloušťka desek = korpus a obě police; bez zad
    = smazaná záda (removed), Obnovit smazané dílce je vrátí.
67. Knihovna skříní (připomínka 2): typ skříně `cabinetTypes` = tělo skříně bez umístění; vložená skříň je
    kopie bez vazby na typ (změna typu nemění vložené skříně – jako šablona skříně). Stejný název přepíše typ.
68. Trvalé mazání (připomínka 3): smazané klíče se při dělení přenesou na díly (smazané čelo = žádné čelo
    v dílech), při sloučení z první přihrádky; nový obsah přihrádky vrátí jen dílce téhož druhu (nové čelo
    čelo, nový počet polic police). Obnovit smazané dílce = `cabinet.restoreBoards`.
69. Řetězová kóta (připomínka 4): body jen s přichycením k dílcům, klik bez přichycení od druhého bodu kótu
    usadí (jako řada kót v půdorysu); tah čáry u kterékoli kóty, body jen u vybrané (kroužky).
70. Velké okno (připomínka 6): záložky Čelo | Řez | Půdorys | 3D nad velkým oknem; tlačítka v záhlaví
    přejmenována na „3D projektu“ (otevírají 3D celého projektu, ne skříně).
71. Zamčený dílec (připomínka 7): zámek z ruční úpravy se při změně rozměrů korpusu (šířka, výška, hloubka,
    sokl) posune a natáhne o změnu své vygenerované předlohy (ruční odchylka zůstane); zámek ikonou (`hold`)
    stojí. Při změně přihrádek drží zámek dál. Totéž při změně tloušťky desek korpusu (stará předloha ze
    starých rolí): police a sokl drží vazbu k boku.
72. Čelo u zdvojené desky (připomínka 8): naložené končí na vnější hraně své desky (polovina zdvojení)
    s půl spárou, polonaložené v půlce desky, vložené u líce se spárou.
73. Šatní tyč ve výběru editoru má id `rail:<přihrádka>` (kování, ne dílec); Delete = `cabinet.setSpace rail:false`.
74. Zásuvky (připomínka 9): klik +1, Shift −1, poslední ubraná = přihrádka bez čela; políčko × už zásuvky neurčuje.
75. Nabídka Nábytek (připomínky 1–3): druhy skříně / židle / stoly (zatím jen skříně), kategorie skříní
    pevné (šatní, kuchyňské spodní a horní, komody, police, vlastní); šablony mají kategorii v datech,
    typ skříně `category` (chybí = vlastní). Položka se vloží do počátku podlaží (ne klikem do půdorysu).
76. Nová skříň v editoru: skříň vznikne hned s výchozími rozměry, formulář ji živě mění příkazem
    cabinet.setCorpus (rozšířen o thickness a back); Vytvořit = jeden krok Zpět, Zrušit = vrácení.
    Obecný formulář `ui/type-editor/TypeIntro.tsx` pro ostatní editory typů.
77. Dolištování (připomínka 6): vlastnost korpusu `fillers` (left / right / top), lišty v líci čel bez
    vratné lišty do hloubky; boční od podlahy po vršek, horní přes celou šířku i s bočními. Dotáhnout:
    mezera v polovině hloubky ke stěně / skříni do 300 mm, nahoru k výšce místnosti (bez místnosti
    podlaží), ne u ruční šikminy. Automatické kóty dál bez lišt (rozměr korpusu jde přepsat).
78. Okno editoru skříně ukazuje hlášky (dosud se v něm nezobrazovaly).
79. Režim zobrazení 3D v editoru skříně (připomínka 11) = režim aktivního 3D pohledu projektu (týž přepínač
    `RenderMode` a příkaz view3d.setRenderMode, žádný vlastní stav). Šrafy materiálů na tělesech 3D projektu
    nekreslí (jen spáry povrchů místností), skříň proto kreslí stejně – bez šraf. Velké 3D editoru přijímá
    Ctrl+Z / Ctrl+Y / Delete jako 2D pohledy.
80. Vkládání po jedné (připomínka uživatele 2026-12-12: „nastavitelné police se vkládají rovnou dvě“):
    jeden klik = právě jedna entita, Shift + klik jednu ubere. Pole počtu „ד a přepínač Dělit dvojitou
    deskou z lišty zrušeny. Testy `apps/web/src/ui/cabinet-editor/one-actions.test.ts` (řádky 1–9),
    `drawer-actions.test.ts` (10), e2e `nabytek-police-koty`, `nabytek-sokl-zdvojeni`, `nabytek.spec`.

    | Co se vkládá (lišta editoru) | Klik | Shift + klik |
    | --- | --- | --- |
    | 1 nastavitelná police | +1 police v přihrádce | −1 |
    | 2 příčka (Rozdělit svisle) | +1 příčka – přihrádka na dvě | sloučí dělení vybrané přihrádky |
    | 3 dělení vodorovně | +1 pevná police | sloučí |
    | 4 pevná police (ikona) | +1 pevná police | −1 (sloučí) |
    | 5 dělení jen čelem | +1 spára v čele, žádná deska | sloučí |
    | 6 dvířka (křídlo) | bez čela → dvířka → pár (+1 křídlo, nejvýš 2) | −1 křídlo |
    | 7 šatní tyč | +1 (už je = nic) | −1 |
    | 8 úchytka | jedna na každé křídlo / čelo výběru (vlastnost čela) | ubere |
    | 9 dolištování (ikona) | +1 lišta: první strana s mezerou bez lišty (vlevo, vpravo, nahoře) | poslední ubere |
    | 10 zásuvka | +1 | −1, poslední = bez čela |
    | Zdvojit (výslovná akce) | vybraná příčka / pevná police = 2 desky | další klik vrátí jednu |
    | kóta, dílec (Přidat dílec), šablona, skříň z nabídky Nábytek, skříň v půdorysu | 1 | – (Delete / Zpět) |

    Dvířka vlevo / vpravo nastaví jedno křídlo se závěsem, výplň a otevřená mění čelo (nevkládají
    entitu navíc). Tlačítko *Dotáhnout ke stěně a stropu* ve vlastnostech dál dotáhne všechny strany
    (výslovně pojmenované „naráz“).
81. Schváleno uživatelem 2026-12-12 („jinak vse funguje“): N1 (skříň z pomůcky korpus, kresba, legenda)
    a editor E1–E3 v náhledu nahledy/nabytek; po opravě bodu 80 sloučit do main a přepínač nabytek zapnout.
82. **N2a ZRUŠENO 2026-12-21** (uživatel k otázce, zda tlačítko Výkres atypu zapnout natrvalo: „Smazat“; dřív 12. 12.: „Nepotřebuješ – řezy a pohledy si děláš sám.“). Smazán přepínač `nabytek-atyp`, tlačítko *Výkres atypu* v editoru skříně, volba *Kóty skříní po dílcích* v info boxu řezu a e2e `nabytek-atyp.spec.ts`. Jádro (`cabinet.createDrawingViews`, `cabinet.setViewChains`, dotaz `cabinet.drawing`) zůstává – používá je AI, MCP, sestavy a výkresy V2. Níže původní zadání (historie).
    **2026-12-26:** i jádro nahradil výkres kusu (`docs/STAV-vykres-kusu.md`, k potvrzení); zůstává `cabinet.setViewChains`.
82a. N2 rozdělena (koordinátor 2026-12-12): **N2a** teď – pohledy atypu bez listu; **N2b** list atypu až po
    výkresech V2 (navrh-vykresove-listy 5). Akceptační list N2a:
    1. `cabinet.createDrawingViews {cabinetId}` (tlačítko *Výkres atypu* v editoru) založí uložený půdorys
       oříznutý kolem skříně (okraj 600 mm, 1 : 25, složka „Atypy“), pohled A na čelo a svislý řez B
       středem skříně (okolí z modelu – stěny, podlaha, strop; 1 : 25), legendu dílců (výkaz cabinet-parts
       jen této skříně) a siluetu člověka v pohledu A. Názvy „A14 – půdorys / pohled A / řez B / legenda“.
       Opakované volání nic nezdvojí (vrátí existující, chybějící doplní). Jeden krok Zpět.
    2. Značky pohledu A a řezu B jsou v půdorysu (běžné značky řezu / pohledu).
    3. Kóty: výchozí jen hlavní (rozhodnutí uživatele 2026-12-11 – 5); vlastnost pohledu / řezu
       `cabinetChains` (příkaz `cabinet.setViewChains`, výchozí vypnuto) přidá řetěz po dílcích (1. řada)
       a řetěz čel s textem „1/n“ u stejného dělení (2. řada) – rozhodnutí koordinátora 2026-12-12.
    4. Silueta člověka = 2D kresba řezu (uzavřená řetězová čára, výška 1750 mm) vlevo od skříně; jde
       posunout a smazat jako jiná 2D kresba (knihovna 2D značek zatím není).
    5. Poznámky atypu: ustálený text (3 věty ze vzoru 3a) v dotazu `cabinet.drawing`; na list přijdou s N2b.
    6. Dotaz `cabinet.drawing {cabinetId}` vrátí pohledy, legendu a poznámky; krok scénáře AI; scéna
       `?ukazka=atyp`; nápověda. Tlačítko za přepínačem `nabytek-atyp`.
    Odkazy skříně na pohledy (`Cabinet.drawing`) jsou volitelné; smazaný pohled se při dalším volání
    založí znovu (odkaz bez cíle se ignoruje).

    Rozhodl Code (kontrola rozdílu N2a): značky A / B jen když je písmeno volné, jinak další volné (název
    „A14 – řez C“), aby se značky v půdorysu neopakovaly. Pohledy atypu se po přesunu nebo změně skříně
    samy neobnoví a po smazání skříně zůstanou ve složce Atypy (jako ruční řezy v Revitu); obnova = smazat
    pohled a znovu Výkres atypu. Nová volitelná pole jdou pod `SCHEMA_VERSION` 89 téže větve.
83. Předsazený sokl – líc podle čel (připomínka uživatele 2026-12-12). Volba zapuštěný / předsazený je
    v rozměrech korpusu (info box i panel editoru), ve vlastnostech vybraného soklu (klik na sokl)
    a v úvodním formuláři nové skříně. Rozhodl Code (test `cabinet/plinth.test.ts` u každého případu):
    - naložená nebo polonaložená dvířka nad soklem → líc soklu v líci dvířek, přes celou šířku před boky;
    - vložená dvířka nebo bez dvířek → líc soklu v líci korpusu (boků), přes celou šířku; boky pak stojí
      na soklu (začínají ve výšce soklu), jinak by se sokl a boky překrývaly;
    - smíšená čela nad soklem (spodní řada) → podle nejvíc předsazeného.
    Pohled, řez, půdorys, 3D i legenda berou dílce, takže se změní samy; délka soklu v legendě = šířka.
84. Šikmina v pohledu na čelo (připomínka uživatele 2026-12-12): značky pohledu (dílce za dvířky čárkovaně,
    úhlopříčky otevírání, kolíky polic) berou skutečný průmět seříznutého dílce (konvexní obal těles), ne
    obdélník obálky. Čárkovaný „čtverec s úhlopříčkou“ byla obálka zaklopení šikminy; zaklopení za
    seříznutými dvířky se teď kreslí čárkovaně svým tvarem (pás pod šikminou). Rozhodl Code: úhlopříčky
    vycházejí z rohů seříznutých dvířek na straně pantů, vrchol uprostřed strany úchytky (výška čela tam).
85. Čárkované čáry skříní (připomínka uživatele 2026-12-12): Rozhodl Code – výchozí typ čáry položek
    *Zakryté dílce* (půdorys) a *Dílce za dvířky* (pohled, řez) je jemná čárkovaná `dashed-fine`, stejně jako
    otevírání dvířek; ve všech stylech a podrobnostech (výchozí hodnoty položek kresby), ve stylu jde
    přepsat. Test `cabinet/draw-items.test.ts`.

## E4e – pracovní deska, výřezy, skříňka pod umyvadlo (náhled `nahledy/e4e`, přepínač `?flags=e4e`)

Zadání: `docs/navrh-editor-skrine.md` 7.2 bod 4, 7.3, 7.4; rozhodnutí uživatele 2026-12-13 „Samostatný
prvek“ (7.6), spuštění odsouhlaseno 2026-12-13. Dva náhledy: 1. pracovní deska, 2. výřezy a skříňka pod
umyvadlo. Scéna `?ukazka=kuchyn`. SCHEMA 99 (main s hladinami H1 má 98; krok migrace desky 98 → 99).

Akceptační list – náhled 1 (pracovní deska):

1. `worktop.create {cabinetIds}` nad třemi skříňkami v řadě → jedna deska: obrys = obálka skříněk + přesah
   20 vpředu; tloušťka 38; spodní líc = horní líc nejvyšší skříňky. Mezera mezi skříňkami (myčka) → deska
   přes ni jedním kusem. Řady různého natočení → jeden obrys do L.
2. Posun skříňky posune obrys desky; posun desky posune její skříňky. Smazaná skříňka z desky vypadne,
   deska bez skříněk zanikne s upozorněním.
3. `worktop.update`: tloušťka 10–100, přesahy (vpředu, vzadu, vlevo, vpravo 0–400), spoje (od levého konce →
   kusy), materiál, název, označení. Skříňka s jinou deskou, skříňky z jiných podlaží, tloušťka mimo rozsah →
   česká chyba.
4. Kresba: půdorys obrys + spoje (položky *Pracovní deska – obrys / spoje*, vrstva Nábytek); řez a pohled
   z 3D těles (řez šrafou materiálu, pohled jedna plocha); 3D konvexní hranoly kusů s materiálem desky.
5. Výpis: výkaz *Dílce nábytku* má řádek na kus desky (skupina „7 pracovní desky“, délka × šířka ×
   tloušťka); legenda skříně (filtr skříní) vezme desku, která leží na skříni.
6. Rozhraní: tlačítko *Pracovní deska* u vybraných skříní (za přepínačem `e4e`), klik na hranu desky nebo do
   přesahu ji vybere (Tab i uvnitř), info box desky s poli, obrys výběru, posun tažením.
7. AI: `worktop.create / update / delete`, `selection.delete {worktopIds}`, dotaz `worktop.list`; scénář
   `ai/scenario-worktop.test.ts`.

Náhled 2 (výřezy, skříňka pod dřez): 8. `cutout.add / remove` v desce a dílci (obdélník se zaoblením, kruh;
kresba v půdorysu, otvor ve 3D, poznámka „výřez 560 × 460, R10“ v legendě). 9. Dřez z šablony `sink` na desce
udělá výřez z typu (`itemType.setCutout`), sedne do desky, výřez jde s ním a zmizí s ním. 10. Šablona
`kitchen-sink`, `cabinet.siphonCutout`, `drawerDepth` 250–650 (hlubší → chyba). AI scénář a scéna kuchyn.

Náhled 3 (připomínky 2026-12-13): 12. `cutout.update` (info box: tvar, střed, rozměr, zaoblení, natočení),
Přidat výřez i u dílce. 13. `cutout.addShape` – tvar z 2D kresby (deska, vodorovný dílec) nebo body (AI).
14. `cabinet.setHandle` – madlo svisle / vodorovně, nahoře / uprostřed / dole, odsazení. 15. Tah pevné police
na čele editoru (je od E3) – test u skříňky pod dřez. 3D hrany po dílcích (švy kusů s výřezem skryté).
Připomínky 2026-12-13: deska jde vybrat ve 3D; deska do L s přesahem vzadu bez zubu v rohu; výřez od hran
(`cutout.gaps`, `cutout.place`, `cutout.move`, info box + šipky, tažení s přichycením a kóty v půdorysu).
2. kolo: Přidat výřez = klik do desky / dílce; editor skříně přes společnou službu tahu (RK2, `plane-drag.ts`).

Rozhodl Code E4e (k potvrzení):

1. Deska přes skříňky stejného natočení s překrývající se hloubkou = jedna řada, přes mezery bez přerušení;
   řady různého natočení se sjednotí (kuchyň do L). Ostrůvek je samostatná deska.
2. Boční přesah vlevo / vpravo jen na volném konci řady; konec ležící v pásu hloubky jiné řady (roh L) ho
   nedostane. „Spáry“ ze zadání = **spoje** desky (dělení na kusy pro výrobu, přířez ve výpisu); spára ke stěně
   zatím není (přesah vzadu ≥ 0).
3. Spoje se měří od levého konce desky po ose **první** skříňky seznamu a řežou celou desku kolmo na tu osu.
4. Výchozí materiál desky LTD dub dekor (z knihovny), kategorie Nábytek (IfcFurniture), žádná nová kategorie
   ani vrstva. Deska se kreslí pohledem shora jako skříň; skříňky pod ní se v půdorysu kreslí dál (zakrytí
   skříněk deskou až podle připomínky).
5. Deska zatím není členem skupiny (skupiny ji nezkopírují); kopie výběru ji zkopíruje jen se všemi jejími
   skříňkami (jinak hláška) a dá jí nové označení.
6. Výběr klikem: uvnitř obrysu má přednost skříňka (deska na ní leží), deska jen na hraně, v přesahu nebo Tab.
7. Spodní líc desky = nejvyšší horní líc jejích skříněk (vyšší skříňka desku zvedne); výšky se nekontrolují.
8. Výřez od předmětu se počítá po každém příkazu (`cutout/follow.ts`): hostitel = deska pod středem výřezu,
   jinak nejvyšší vodorovný dílec skříně; předmět se přichytí (spodek = horní líc − `below` z typu). Výřez
   předmětu ručně odebrat nejde; ruční výška předmětu s výřezem se vrátí na desku. Bez desky jen horní dílec
   skříně (mezi lištami nic). Výchozí výřez typu se počítá z rozměru kusu; zbouraný předmět výřez nedělá.
   Ovál = obdélník se zaoblením půl kratší strany. Zatím se nehlídá výřez mimo zmenšený dílec.
9. Dílec s výřezem se šikminou neořezává; dílec v pohledu skříně výřez zatím nekreslí (jen 3D a legenda).
10. Skříňka pod dřez: nosné lišty 100 mm místo stropu (`corpus.top: 'rails'`), nahoře falešné čelo před
    vanou, dole zásuvka zkrácená na 300 před sifon, záda s výřezem 300 × 350 R20 (osa odpadu 500 nad spodkem).
    `drawerDepth` udělán už v E4e (v E4a zbude korpus bez zad); nástroj tažení výřezu zůstává E4d.
11. Dřez je zatím předmět druhu `fixture` s IFC jako nábytek; plné zařizovací předměty přijdou po nábytku.
12. Výřez podle tvaru: body vůči středu obalového obdélníku; rozměr se mění jen v kresbě (převzít znovu),
    tvar z půdorysu jen do vodorovného dílce. Odsazení madla: od boku k ose svislé úchytky, od horní / dolní
    hrany k jejímu konci; vodorovné madlo je na střed šířky. Jiná rozteč polohu nechá.
13. Odstupy výřezu v soustavě skříňky pod jeho středem (vpředu = čelo); tažení a kóty v půdorysu jen u desky,
    u dílce info box; přejde-li výřez nad skříňku jiného natočení, odstup se počítá v její soustavě. Roh L
    s přesahem vzadu: konec řady dojde k zadní hraně druhé řady (+ přesah); šikmé rohy a T-spoj zatím ne.
14. RK2: tah police a příčky = poloha dílu + posun (ne kurzor); číslo při tahu = délka ve směru tahu. Výřez
    dílce v editoru se kreslí jen pomocnou modrou čarou (kresba pohledu ho zatím nemá).

Rizika: H1 je v main – deska (druh `worktop`) spadne ve stromu vrstev přímo pod kořen Nábytek, ne pod
„Skříně na míru“; zařadit = jeden řádek `kinds` v `style/presets/layer-tree.ts` (presety jsem neměnil, čeká na
pokyn). Formát: po V3 v main jeden krok E4e 99 → 100 (deska, výřezy, úchytky; `SCHEMA_VERSION` 100).
