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
