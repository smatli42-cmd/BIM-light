# STAV – volný nábytek (Předmět)

Návrh: `docs/navrh-volny-nabytek.md`. Etapa P1 za přepínačem `?flags=predmety`, náhled `nahledy/predmety`
(nový prvek mění formát dat, `SCHEMA_VERSION` +1 nad main při sloučení). Zadání koordinátora 2026-12-12:
P1 = prvek Předmět, šablony židle, stůl, pohovka rovná, postel; značky ve 3 podrobnostech v půdorysu
i zepředu / z boku pro pohledy a řezy; 3D; příkazy `item.*`, `itemType.*`, dotaz `item.templates`, krok AI;
ukázka `?ukazka=predmety`, nápověda. Doplňky (I2) a zařizovací předměty (I3) zatím ne – Předmět má `kind`
a `source`, aby na něj šly napojit.

## P1 – akceptační list

1. `item.place { template: 'chair', point, storeyId }` vloží židli 450 × 520 × 850 jedním krokem Zpět
   a založí typ „Židle“; druhé vložení se stejnou šablonou bez typu použije týž typ (žádné duplicity).
2. Parametry jsou u kusu (rozhodnutí uživatele 2026-12-12): `item.update { params: { width: 500 } }` změní
   jen tento kus, typ i ostatní kusy zůstanou; typ dává výchozí parametry nových kusů a materiály podle role.
3. Neplatné parametry příkaz odmítne česky (výška sedu nad výškou židle, šířka mimo rozsah šablony).
4. Půdorys: hrubá = obrys, střední = zjednodušená značka (sedák + opěradlo, deska + židle, rám + matrace +
   polštáře), jemná = podrobná (nohy čárkovaně, dělení sedáků, přehyb přikrývky); vše skutečná velikost,
   pero a typ čáry z funkce grafiky. Nábytek se rovinou řezu neřeže.
5. Pohled a řez: předmět se kreslí značkou zepředu nebo z boku podle natočení k rovině pohledu (zezadu /
   druhý bok = zrcadlo), ve 3 podrobnostech; protnutý rovinou řezu se také kreslí pohledem.
6. 3D: tělesa ze šablony (kvádry), barva podle materiálu role.
7. Natočení a zrcadlení kusu (`item.update { rotation, mirrored }`) otočí / zrcadlí kresbu i 3D; posun
   a výběr jako u ostatních prvků; mazání `item.delete`.
8. AI: dotaz `item.templates` (parametry s rozsahy a výchozími hodnotami), `item.list`; krok ve scénáři AI
   „obývák: pohovka 2200, stůl se 4 židlemi, postel 1600“. Ukázka `?ukazka=predmety`, odstavec nápovědy.

## Rozhodl Code (k potvrzení)


1. Šikmo natočený předmět (ne kolmo ani rovnoběžně s rovinou pohledu) se v pohledu kreslí bližší ze značek
   zepředu / z boku, ne skutečným průmětem; přesný průmět až s knihovnou symbolů (I2).
2. Vkládací bod = střed zadní hrany, natočení 0 = čelo k −y (dolů v půdorysu); zrcadlení výběrem přepne
   příznak `mirrored` a natočí čelo, takže zrcadlený kus vypadá jako zrcadlový obraz (Revit: zrcadlení rodiny).
3. Materiály rolí nového typu: dřevo (židle, stůl, nohy pohovky), LTD dub (rám postele); čalounění a matrace
   zatím bez materiálu – 3D je kreslí neutrální barvou role, materiál jde zvolit v typu (`itemType.update`).
4. Nástroj Předmět nemá klávesovou zkratku, dokud je za přepínačem (zkratka by funkci zpřístupnila i bez něj).
5. Židle kolem stolu jsou součástí značky stolu (návrh, Rozhodl Code 5) – nejsou samostatné předměty
   a nejsou ve 3D.
6. Ukázkový dům dostal postel a jídelní stůl (registr chce od každého druhu prvek) – mění zlaté snímky domu,
   řezů a 3D.
7. Zakrytí v pohledu / řezu: předmět, ke kterému od roviny pohledu vede pohledová přímka z každého rohu přes
   stěnu podlaží, se nekreslí (postel za fasádou ve vnějším pohledu); částečně zakrytý se kreslí celý, mimo
   svislý rozsah pohledu se nekreslí. Přesné zakrývání (deskami, jinými předměty) až s cestou těles jako
   u skříní.

## P2 – akceptační list (zadání koordinátora 2026-12-12 podle připomínky uživatele)

Uživatel 2026-12-12: půdorysné značky mají být editovatelné, v pohledu „normální pohled na geometrii prvku“.

1. Pohled a řez kreslí předmět z jeho 3D těles stejnou cestou jako skříň: plochy za rovinou promítnuté
   do hloubky pohledu (zakrývání podle hloubky – stěna před předmětem ho zakryje), protnutý rovinou řezu
   = řezaný kus se šrafou materiálu role. Značka zepředu / z boku zmizí; šikmo natočený předmět je skutečný
   průmět (ruší Rozhodl Code 1 a 7). Hrany průmětu jsou běžné čáry výkresu – kóta se na ně přichytí.
2. `itemType.setSymbol { typeId, detail, shapes }` uloží typu vlastní půdorysnou značku pro jednu podrobnost
   (čáry a lomené čáry, oblouky, výplně; role čáry obrys / vnitřní / skrytá); kusy toho typu ji kreslí místo
   generované, ostatní podrobnosti zůstanou generované. `itemType.resetSymbol` vrátí generovanou. Jeden krok
   Zpět na změnu.
3. Značka typu se kreslí ve velikosti, ve které byla upravena; kus s jinou šířkou / hloubkou ji natáhne
   (bod [x, y] značky → [x · š kusu / š značky, y · h kusu / h značky]). Zrcadlení a natočení jako dřív.
4. Editor značky (info box předmětu › Typ › Upravit značku…): náhled ve skutečné velikosti, přepínač
   podrobnosti, nástroje Vybrat, Čára, Obdélník, Oblouk (3 body), Výplň; role čáry; Smazat; Obnovit
   generovanou. Výplň má barvu z položky kresby „Předmět – výplň“ (funkce grafiky).
5. Nové šablony: křeslo, pohovka rohová s lehátkem (vlevo / vpravo), konferenční stolek, psací stůl, noční
   stolek, komoda, TV stolek – parametrické (rozsahy, česká chyba), tělesa a značka ve 3 podrobnostech podle
   návrhu 4.3 / 4.4.
6. AI: dotaz `item.symbol { typeId, detail }` vrátí platnou značku (vlastní nebo generovanou) ve velikosti
   značky; krok ve scénáři AI „noční stolky k posteli, komoda; značka postele s vlastní čarou“.

## Rozhodl Code P2 (k potvrzení)

8. Editace půdorysné značky podle Revitu (symbolické čáry v rodině, viditelnost podle podrobnosti) a
   Archicadu (2D symbol objektu): značka je vlastnost **typu**, ne kusu; upravuje se zvlášť pro každou ze tří
   podrobností; výchozí je generovaná ze šablony a dokud ji uživatel nezmění, mění se s parametry. Po úpravě
   je značka „zamčená“ v podobě, v jaké byla nakreslená, a natahuje se na rozměr kusu (Archicad: natahovací
   2D symbol). „Obnovit generovanou“ zámek zruší.
9. Editor značky je samostatné okno nad výkresem (jako editor typu okna), kreslí v soustavě předmětu
   (x po šířce, y od zad k čelu, čelo dole), přichytává na mřížku 10 mm a na body značky.
10. V řezu se předmět řeže jako skříň (šrafa materiálu role; role bez materiálu bez šrafy, jen obrys) –
    zadání „řez tělesem jako u ostatních prvků“ má přednost před návrhem 4.2 („nábytek se v řezu nešrafuje“).
11. Rohová pohovka má lehátko vlevo; vpravo = zrcadlení kusu (jako P1 Rozhodl Code 2), žádný zvláštní
    parametr strany. TV stolek (v návrhu 4.3 chybí) je skříňkový kus jako komoda: 1–2 řady × 1–4 sloupce,
    sokl. Noční stolek 1–2 zásuvky (návrh), komoda 3–5 × 1–2; čelo zásuvky aspoň 100 mm, sloupec aspoň
    250 mm. Úchytky v jemné značce leží uvnitř obrysu (8 mm za lícem čela).
12. Výška sedu pohovek musí být aspoň o 200 mm nižší než výška (područka končí nad sedem) – zpřísňuje P1
    (dříve 150 mm), stejně jako u křesla.

## P2 – stav

Hotovo na větvi `nahledy/predmety` (SCHEMA 93 = main 92 + předměty): body 1–6 akceptačního listu, ukázka
`?ukazka=predmety` (11 předmětů, konferenční stolek s vlastní oválnou značkou), nápověda „Vlastní značka
typu“, e2e `predmety.spec.ts`, krok AI scénáře (ložnice, vlastní značka).

## P3 – akceptační list (připomínky uživatele k náhledu 333475f2, 2026-12-12)

1. Editor značky ukazuje pod kreslením tence modře **podklad**: půdorysný průmět všech hran 3D těles typu
   (ne jen obrys), natažený na velikost značky. Body se přichytí na rohy a hrany podkladu. Podklad se neukládá
   a do výkresu se nekreslí.
2. **Mezerník** u vybraného nábytku (předměty i skříně, i víc najednou) otočí výběr o 90° proti směru hodin
   kolem středu společného obdélníku půdorysů; příkaz `item.rotate90` (clockwise = po směru), jeden krok
   Zpět, krok ve scénáři AI. Mezerník při vkládání otočí předmět o 90° (natočení v info boxu) a volnou skříň
   kolem bodu kliku; skříň u stěny natočí stěna.
3. **Výška nad podlahou (mm)** předmětu i skříně v info boxu (`item.update` / `cabinet.update` › elevation);
   zvedne tělesa, takže platí ve 3D, řezu i pohledu.

## Rozhodl Code P3 (k potvrzení)

13. Podklad editoru = obdélníky těles šablony (tělesa jsou kvádry v osách předmětu, průmět všech hran je
    právě jejich obdélník). Přichycení: bod značky / roh podkladu → hrana podkladu → mřížka 10 mm.
14. Mezerník otáčí proti směru hodin (Revit). U výběru s víc kusy se otáčí kolem středu jejich společného
    obdélníku, takže sestava (stůl se židlemi) drží pohromadě. Nástroj Otočit s libovolným úhlem dělá jiná
    session pro celý program.

## P3 – stav

Hotovo na `nahledy/predmety`: body 1–3, testy `item/rotate90.test.ts`, `symbol*.test.ts`, e2e
`predmety.spec.ts` (P3 2, 3 a podklad v P2 4), krok scénáře AI, nápověda.

## Zapnuto

Uživatel schválil náhled 956be0e4 („predmety OK“, 2026-12-12): přepínač `predmety` zapnut natrvalo, předměty
v `main` se SCHEMA 94 (main 93 + předměty), větev `nahledy/predmety` smazána.
