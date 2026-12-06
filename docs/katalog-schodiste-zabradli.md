# Katalog – schodiště a zábradlí (návrh, etapy S1–S5)

Návrh datového tvaru, výpočtu, kresby, ovládání a etap. Rozbor norem a jiných programů je
v `docs/schodiste-rozbor.md`. Vychází z platných rozhodnutí `rozhodnuti-prvky-stavby.md` sekce 7 a 15
(neměněna) a ze základů 1, 4, 5, 6, 11, 12, 15, 16, 18, 19, 20, 21. Body **[Code]** navrhl Claude Code podle
Revitu / Archicadu – k potvrzení uživatelem (otázky v části 11). Stav: S1, S2 a S3 hotové (`docs/STAV-schodiste.md`); dál S5a → S4 → S5b.

## 1. Model schodiště

1. **Schodiště = jeden prvek** `stair` (kategorie `stair`, IfcStair) v podlaží, kde začíná; povinné vlastnosti
   prvku (základ 2: kategorie, profese, stav, varianta). Ramena, podesty a stupně se **neukládají** – jsou
   **odvozené díly** spočtené jádrem z výstupní čáry (základ 4), mají stabilní klíč (`run:1`, `landing:1`,
   `tread:7`) pro výběr, kóty, výkaz a IFC. **[Code]**
2. **Porovnání přístupů a doporučení:** Revit ukládá díly (rameno, podesta) a dovolí táhnout každý zvlášť;
   Archicad ukládá základní čáru a tvar odvozuje. Doporučuji **Archicad**: rozhodnutí 7 už říká „výstupní
   čárou“, data jsou malá, změna výšky podlaží přepočítá vše bez rozporů a AI zadává jen čáru + parametry.
   Pohodlí Revitu (táhnout rameno, přidat stupeň šipkou) dají **úchopy na odvozených dílech**, které
   přepisují výstupní čáru (část 9). Druhý způsob [R] **Náčrtem** ukládá obrys a čáry stupňů přímo. **[Code]**
3. **Geometrie** (`stair.geometry`), jedna ze dvou:
   - `walkline` – **výstupní čára**: body a úseky (přímka / oblouk, základ 23) v půdorysu od prvního stupně
     k výstupu; na každém lomu volba `landing` (podesta) nebo `winders` (zabíhavé stupně) + metoda vyrovnání;
     poloha čáry v rameni `walklineAt` = `střed` / `vlevo` / `vpravo` + odsazení (Revit Location Line);
   - `sketch` – **náčrt**: obrys (hranice vlevo / vpravo) a seznam čar stupňů (přední hrany) v pořadí
     stoupání; výška stupně rovnoměrná, nebo u každého zvlášť (`riserHeights[]`, zaměřené schodiště).
   Převod `walkline` → `sketch` jedním příkazem (Archicad „převést na náčrt“); zpět nejde. **[Code]**
4. **Šířka ramene** `width` (čistá, mezi zábradlími / líci), zvlášť pro rameno možná přes `runWidths[]`
   (výchozí stejná). Podesta v lomu má hloubku = šířka ramene, lze zvětšit (`landingDepths[]`).
5. **Výška** = vazba na podlaží (základ 12, `model/height.ts` › `HeightBinding`): spodek = podlaží + odsazení
   (čistá podlaha), vršek = podlaží + N + odsazení, nebo pevná výška. Výchozí „podlaží → podlaží + 1“.
   Při změně výšky podlaží se přepočte počet a výška stupňů (pokud není `risers` pevný).
6. **Počet stupňů** `risers`: `auto` (výpočet, část 2) nebo pevné číslo. `startWith`: podstupnice (výchozí)
   / nášlap; `endWith`: podstupnice do podlahy (výchozí) – Revit Begin / End with Riser.
7. **Předvolby tvaru** (jen pro vytvoření, neukládají se – výsledkem je výstupní čára): `straight`,
   `straight-landing` (mezipodesta), `L-landing`, `L-winders`, `U-landing` (dvouramenné lomené),
   `U-winders`, `three-run`, `curved` (oblouk), `spiral` (vřetenové, střed + poloměr + úhel). Směr otočení
   `left` / `right`. Předvolba = funkce jádra „tvar → výstupní čára“ (AI i nástroj ji sdílí). **[Code]**
8. **Ruční úpravy** (základ 16): jednotlivý stupeň lze posunout / změnit (náčrt), u výstupní čáry se
   ruční úprava dílu zapíše jako `overrides[klíč]` se zámkem; přepočet zamčený díl nemění a jen upozorní.
9. **Otvor ve stropě** je samostatný `SlabOpening` vytvořený schodištěm s `generator` (`GeneratorLink`,
   jako otvor vikýře) – viz část 4.
10. **Půdní skládací schody** = typ schodiště s konstrukcí `folding` (výrobek: rozměr otvoru, výška do,
    sklon); geometrie z typu, nástroj jen umístí obdélník otvoru a směr. **[Code]**

## 2. Výpočet a kontroly (jádro, `stair/calc`)

11. **Normová pravidla jsou data** (`model.stairRules`, základ 30 obdobně): sada = název + meze (h min / max,
    b min, 2h + b cíl a rozmezí, sklon max, stupňů v rameni min / max, šířka min, podchodná a průchodná
    výška vzorec + minimum, podesta min). Předvolby: **ČSN – rodinný dům a byt**, **ČSN – bytový dům**,
    **ČSN – vedlejší / do podkroví**, **bez kontrol**. Hodnoty z rozboru části 1, označené „k ověření“, dokud
    je uživatel nepotvrdí z textu normy. Typ schodiště odkazuje sadu. **[Code]**
12. **Výpočet:** H z vazby výšky; n = nejmenší počet, při kterém h ≤ max. výška stupně z typu (Ardit, 9a);
    **h = H / n přesně** (bez zaokrouhlení, zobrazení na 0,1 mm); **b = 630 − 2h** zaokrouhleno dolů na celé
    mm, nejméně min. hloubka stupně z typu; délka ramene = (stupňů v rameni − 1) × b. **[Code]**
13. **Rozdělení stupňů do ramen** podle délek úseků výstupní čáry: v lomu s podestou se stupně nepočítají,
    u předvolby U a L-landing se ramena dorovnají (symetrie, sudé n). Když stupně nevyjdou na délku úseku,
    **poslední úsek se prodlouží / zkrátí** a výstraha řekne o kolik (Archicad řešitel). **[Code]**
14. **Zabíhavé stupně:** metoda vyrovnání `proportional` (úměrnosti, výchozí) a `developed` (rozvinutí
    vnitřní hrany); na výstupní čáře zůstává b, kontrola nejmenší šířky na vnitřní hraně. **[Code]**
15. **Kontroly** (upozorní, nebrání – rozhodnutí 7) s hláškou a vysvětlením „proč“ (jako grafika):
    h a b v mezích, 2h + b v rozmezí, sklon, počet stupňů v rameni (min 3, max podle sady), šířka ramene,
    hloubka podesty, nejmenší šířka zabíhavého stupně, **podchodná výška** (pod deskami, trámy a střechou
    nad každým stupněm – svisle nad přední hranou), **průchodná výška**, stupně stejné v rameni (náčrt),
    chybějící zábradlí u volného okraje. Hláška např. „Rameno 2: 19 stupňů > 18 (ČSN 73 4130, RD)“.
16. **Dotaz `stair.solve`** (bez zápisu): pro H, tvar a dostupný půdorys vrátí 3–5 variant (n, h, b, sklon,
    délky ramen, splněné / nesplněné kontroly) – pro AI i pro výběr v info boxu. **[Code]**

## 3. Typ schodiště (IfcStairType, základ 21)

17. **Geometrie stupňů + vyměnitelná konstrukce** (rozhodnutí 7 [R]). Typ (`model.stairTypes`) nese:
    - **pravidla:** sada (bod 11), h_cíl, pevná b (volitelně), přesah nášlapu (nos, výchozí 0 / 30),
      podstupnice ano / ne;
    - **stupně:** `monolith` (z konstrukce) / deska (materiál, tloušťka 40, přesah, zaoblení hrany);
    - **nosná konstrukce:** `slab` (ŽB deska, tloušťka kolmo 150, zubová / hladká podhled), `stringers`
      (dvě boční schodnice: profil š × v, odsazení), `center` (středová schodnice), `sawtooth` (zubová
      z výpalku: plech, počet, odsazení, výška pod hranou), `wall` (zavěšené / konzolové do stěny),
      `spiral` (vřeteno Ø), `folding` (skládací – výrobek);
    - **podesta:** stejná konstrukce jako rameno (výchozí) nebo vlastní deska (tloušťka, materiál, nášlap);
    - **podpory:** sloupky pod podestou (profil, poloha) – ruční;
    - **zábradlí při vytvoření:** typ zábradlí vlevo / vpravo / obě / žádné (Revit, Archicad);
    - **zobrazení:** pera a typy čar (přes funkci grafiky, základ 11, 32), šrafa řezu z materiálu konstrukce.
18. Výchozí knihovna typů: ŽB deska 150, dřevo na bočních schodnicích, ocel zubová + dřevo 40,
    ocel středová + dřevo, vřetenové ocel, půdní skládací 1200 × 700. **[Code]**

## 4. Otvor ve stropě (rozhodnutí 15 [R], základ 19)

19. Schodiště vytvoří **otvor v deskách nad sebou** (`SlabOpening`, svislý řez, hostitelé = desky, které
    zasahují do prostoru nad schodištěm). Obrys = půdorys ramen a podest v místech, kde by **podchodná
    výška** pod deskou nevyšla, rozšířený o zábradlí; zaokrouhlený na obdélník / mnohoúhelník rovnoběžný
    s rameny. Při posunu, otočení, změně výšky nebo tvaru se přepočte.
20. Ruční úprava obrysu otvoru = **zámek** (základ 16); program pak jen hlásí, když podchodná výška nevychází.
    Smazání schodiště smaže nezamčený otvor (zamčený zůstane jako běžný otvor). **[Code]**
21. U půdní vestavby: deska stropu podkroví napojená na střechu (STAV strop-střecha) – stejný mechanismus;
    kontrola průchodné výšky i pod střechou a krovem (trámy). Krov: výměna kolem otvoru až s krovem (později).

## 5. Kresba (základ 5, 11, 29; ČSN 01 3420)

22. **Půdorys podlaží, kde schodiště začíná:** rovina řezu = `view.cutPlane`. Stupně **pod rovinou** plnou
    čarou (hrany nášlapů, obrys ramen), v místě roviny řezu **šikmá dvojitá čára lomu** přes celé rameno
    (úhel 60° k ose ramene, mezera 1 mm na papíře), část **nad rovinou** čerchovaně se dvěma tečkami (volba stylu:
    dvojčerchovaně / skrýt; změněno 2026-12-06 rozhodnutím uživatele U1, opraveno téhož dne na dvě tečky, zdroj skripta ČVUT FA). **Výstupní čára** tenká plná, **kroužek** (Ø 2 mm papíru) na první podstupnici,
    **šipka** na výstupu; za zlomem dvojčerchovaně. **[Code]**
23. **Půdorys podlaží nad:** celé schodiště pod podlahou plnou čarou s výstupní čarou až k šipce; otvor ve
    stropě vidět jako ořez desky (bez úhlopříček). Schodiště přes víc podlaží: na mezipodlaží spodní část
    plně, nad rovinou dvojčerchovaně (U1). Řídí to rozsah pohledu (rovina řezu + hloubka pohledu), ne volba prvku.
24. **Podrobnosti** (styl pohledu):
    - **hrubá:** obrys ramen a podest, hrany stupňů, výstupní čára, zlom;
    - **střední:** + popis „16 × 172,5/280“, zábradlí (čára), konstrukce pod stupni neviditelná;
    - **jemná:** + přesahy nášlapů (čárkovaně), podstupnice, madla a sloupky, čísla stupňů (volba stylu),
      schodnice čárkovaně.
25. **Popis ramene** = popiska s textem z modelu `{n} × {h}/{b}` (h na 0,1 mm, b na mm, desetinná čárka),
    u výstupní čáry; volitelně sklon. Patří podlaží a skupině anotací (základ 28); velikost na papíře.
26. **Řez:** řezaná ramena a podesty šrafou materiálu konstrukce (přes funkci grafiky), stupně a podstupnice,
    schodnice; za řezem v pohledu (podrobnosti jako stěny v pohledu). Zábradlí v pohledu. Výšková kóta
    podesty z `level-dim` (podesta je cíl kóty).
27. **Pohled / 3D:** těleso stupňů, desky / schodnic, podest, zábradlí; materiály 3D z typu; výběr klikem
    ve 3D. 3D náhled v okně nastavení typu (jako okna).
28. Pera, barvy, čáry a šrafy jen přes funkci grafiky (základ 11, 32); kategorie `stair` a `railing`
    ve vrstvě Ardit „Schodiště a zábradlí“ (katalog pohledů), výchozí pero 3 jako u schodiště v katalogu.

## 6. Zábradlí (rozhodnutí 7 [R], základ 18)

29. **Zábradlí = samostatný prvek** `railing` (IfcRailing) se **trasou**; stojí na obecném mechanismu
    **profil po trase** (`sweep/`: trasa + profil + prvky v rozteči), který později udělá lišty, sokly,
    římsy, ploty (rozhodnutí 7 [R]). V S3 se z něj použije jen zábradlí. **[Code]**
30. **Trasa** (`railing.path`) s hostitelem:
    - `stair` – strana `left` / `right` / `inner` / `outer` + odsazení od okraje ramene; **jedna souvislá
      trasa přes ramena i podesty** (rozhodnutí 7 [R]), může pokračovat po hraně otvoru v horním podlaží;
    - `slab-edge` – hrana desky nebo otvoru v desce (galerie, kolem schodišťového otvoru), úsek hrany od–do;
    - `wall` – vršek stěny (atika, zídka) nebo madlo na stěně (odstup od líce);
    - `free` – volná lomená čára v podlaží + výška spodku (balkon, terasa).
    Hostitel se uloží odkazem; při změně hostitele se trasa přepočte (Archicad asociativní zábradlí).
31. **Výška** na rameni svisle od přední hrany stupně, na podestě a desce od nášlapu; přechod šikmá →
    vodorovná **plynulým zalomením** (rozhodnutí 7). Výchozí výška **podle ČSN 74 3305 z volné hloubky**
    počítané z modelu (výška nad nejbližší deskou / terénem pod trasou): 900 / 1000 / 1100 (data sady
    pravidel); ručně přepsatelná. **[Code]**
32. **Typ zábradlí** (`model.railingTypes`, IfcRailingType):
    - **madlo horní** (profil: kruh Ø 42, obdélník, dřevo 60 × 40; materiál), **madlo na stěně** (výška,
      odstup, konzoly v rozteči);
    - **sloupky** (profil, kotvení shora do stupně / z boku do schodnice / do desky), pravidlo **začátek,
      konec, každý lom + rozteč** (rozhodnutí 7), max. rozteč 1200;
    - **výplň = mřížka polí** (základ 18, `panel-grid/`) mezi sloupky: svislé pruty (rozteč ≤ 120), lanka
      vodorovně (na rameni rovnoběžně se sklonem), sklo, plech / tahokov, bez výplně; spodní mezera;
    - **ukončení** madla (ohyb do stěny, přesah za první a poslední stupeň 300).
33. **Kontroly:** výška pod normou, mezera výplně > 120 (koule), vodorovné příčle (lezitelnost – jen výstraha
    s volbou „kde se pohybují děti“), madlo nepřesahuje první / poslední stupeň.
34. **Kresba:** půdorys – madlo dvěma tenkými čarami (jemná) / jednou čarou (hrubá, střední), sloupky
    obrysem v jemné; řez a pohled – madlo, sloupky, výplň (sklo obrysem a šrafou skla); 3D těleso.
35. **Zábradlí francouzského okna** (katalog oken bod 15) zůstává součástí okna; sjednocení s typem
    zábradlí až později (výplň z typu zábradlí).

## 7. IFC (IFC 4.3)

36. `IfcStair` (PredefinedType z tvaru: STRAIGHT_RUN_STAIR, TWO_STRAIGHT_RUN_STAIR, QUARTER_TURN_STAIR,
    QUARTER_WINDING_STAIR, HALF_TURN_STAIR, HALF_WINDING_STAIR, THREE_QUARTER_TURN_STAIR, SPIRAL_STAIR,
    CURVED_RUN_STAIR, USERDEFINED pro náčrt / skládací) agreguje (`IfcRelAggregates`):
    `IfcStairFlight` za každé rameno (NumberOfRisers, NumberOfTreads, RiserHeight, TreadLength;
    PredefinedType STRAIGHT / WINDER / SPIRAL / CURVED), `IfcSlab` LANDING za podestu, `IfcMember` STRINGER
    za schodnice. GlobalId dílů odvozené z GlobalId schodiště + klíče dílu (jako okno z otvoru).
37. `Pset_StairCommon` (NumberOfRiser, NumberOfTreads, RiserHeight, TreadLength, NosingLength,
    WalkingLineOffset, RequiredHeadroom, FireExit, IsExternal, Status), `Pset_StairFlightCommon`.
38. `IfcRailing` samostatně v podlaží (jako Revit), PredefinedType HANDRAIL (madlo na stěně) / GUARDRAIL
    (ochranné) / BALUSTRADE; `Pset_RailingCommon` (Height, Diameter); vazba ke schodišti
    `IfcRelConnectsElements`. Otvor: `IfcOpeningElement` + `IfcRelVoidsElement` (už existuje).

## 8. Výkazy (základ 8 – jeden mechanismus)

39. **Výkaz schodišť:** značka, tvar, z podlaží – do podlaží, H, n × h / b, sklon, šířka, počet ramen
    a podest, konstrukce (typ), materiál, výsledky kontrol (OK / výstraha), stav.
40. **Výkaz zábradlí:** typ, hostitel, **délka (m)** po trase (vodorovně i skutečná), výška, počet sloupků,
    plocha výplně (m²), délka madla.
41. **Kusovník schodiště** (rozhodnutí 7): ocel – výpalky (m², kg), sloupky a madla (m); dřevěné stupně
    (rozměry, počet) – v S5.

## 9. Ovládání (základy 6, 15, 20) a rozhraní

42. **Příkazy** (registr, JSON, Undo):
    `stairType.create / update / duplicate / delete`, `stair.create` (geometrie, šířka, výška, typ, sada),
    `stair.createPreset` (tvar, podlaží od–do, šířka, výchozí bod, směr, otočení vlevo / vpravo),
    `stair.setWalkline`, `stair.setParams` (šířka, risers, startWith, walklineAt…), `stair.setHeight`,
    `stair.setType`, `stair.toSketch`, `stair.setTread` (náčrt: čára a výška stupně), `stair.setOverride`
    / `stair.unlock`, `stair.regenerateOpening`; přesun, kopie, otočení obecnými příkazy (transform).
    `railingType.*`, `railing.create` (trasa, hostitel, typ), `railing.createOnStair` (strana),
    `railing.setPath`, `railing.setHeight`, `railing.setType`.
43. **Dotazy** (`queries/`): `stair.solve` (varianty), `stair.checks` (výstrahy s důvodem), `stair.parts`
    (ramena, podesty, stupně s rozměry), `stair.headroom` (podchodná výška nad stupni), `railing.length`.
44. **AI scénář:** „dvouramenné s podestou z 1.NP do 2.NP, šířka 1000, u severní stěny“ → AI zavolá
    `stair.solve` → `stair.createPreset {shape:'U-landing', from:'1NP', to:'2NP', width:1000, …}` →
    `stair.checks` → odpoví „17 × 176,5/277, sklon 32,5°, podchodná výška OK“. Krok ve scénáři
    `core/src/ai/scenario*.test.ts`.
45. **Nástroj Schodiště** (služba interakce, základ 20): metody **Výstupní čárou** (klik začátek, lomy, konec;
    na lomu přepínač podesta / zabíhavé; tracker ukazuje počet stupňů a zbývající výšku), **Předvolba** (tvar
    z palety, umístění dvěma kliky), **Náčrtem** (obrys + čáry stupňů); přichytávání k lícům stěn
    (šířka od líce), dočasné kóty. Po dokončení info box s výsledkem výpočtu a výstrahami.
46. **Úchopy:** konce a lomy výstupní čáry, šířka ramene (hrana), hloubka podesty, šipka „+/− stupeň“
    na konci ramene (Revit), přesun a otočení celku. Úchop vždy píše přes příkaz.
47. **Info box** (Instance / Typ, jako okna): tvar, podlaží od–do, výška, n × h / b, sklon, šířka, sada
    pravidel, výstrahy s odkazem na normu, varianty z řešitele (klik = použít), zábradlí vlevo / vpravo,
    zobrazení. Okno nastavení typu s 3D náhledem (koncepce rozhraní, složitý prvek).
48. **Screenshoty Arditu** dodal uživatel 2026-12-01 („nemusí to být přesně, když vymyslíš lepší“) – rozbor
    níže (část 9a). Ještě chybí: půdorys schodiště v 1:100 / 1:50 a řez (pro S2), vložení zábradlí na hranu desky.

### 9a. Rozbor screenshotů Arditu (2026-12-01)

Co Ardit ukazuje: info box **Schodiště** (Instance / Typ, výchozí nastavení nových prvků), nahoře **Kontrola
ČSN 73 4130** se zelenými fajfkami (2h + b = 630 (600–640, ideál 630), výška stupně (nejvýš 180), stupňů
v rameni (3–18), šířka ramene (nejméně 900)); Vrstva; **Výstupní čára** vlevo / osa / vpravo; **Tvar** ramenné /
vřetenové; **V zalomení** Podesta / Zabíhající stupně; **Konstrukce** Monolitická deska / Desky stupňů na
schodnicích; **Zobrazení v půdorysu** (Zobrazit: obě části se zlomem / jen pod / jen nad rovinou řezu / celé
plně; Rovina řezu nad nástupem; Čára řezu výchozí / dvojitá / jednoduchá / bez; Úhel čáry řezu 30°; Výstupní
čára ano / ne); **Úroveň** (posun spodku od podlaží); **Ramena a stupně** (šířka ramene 1000, max. výška stupně
170, min. hloubka stupně 290, tloušťka desky ramene 150, materiál); **Výška** (celková, prázdné = podlaží);
**Zábradlí po nakreslení**; Vlastnosti a **Pset_StairCommon** s českými popisky. Typ se jmenuje podle stupně
„Schodiště 170/290“. Zábradlí: Poloha osy, Výška madla 1000, Rozestup sloupků (max.) 1200, Sloupek a Madlo
(průřez), Výplň, Materiál, Spodní úroveň (k podlaží), Typ a provedení (bez sloupků – celoskleněné, bez madla,
kulatý průřez, sleduje terén, přerušit u sloupů), **Ohraničuje místnosti**, **Madlo a úseky** (přesah madla
na koncích, zakončení madla, spojení madla v zalomení).

**Převezmeme (etapa):**
- Instance / Typ, typ „Schodiště 170/290“ nese **max. výšku a min. hloubku stupně**, tloušťku desky ramene,
  materiál, nosnou konstrukci a zobrazení v půdorysu; instance šířku, výstupní čáru, zalomení, úroveň, výšku (S1).
- **Výpočet podle Arditu:** n = nejmenší počet, při kterém h = H / n ≤ max. výška; b = 630 − 2h dolů na mm,
  nejméně min. hloubka (nahrazuje h_cíl z bodu 12) (S1).
- **Kontrola ČSN nahoře v info boxu** se stavem každého pravidla (✓ / ⚠) a mezí v závorce – data dává dotaz
  `stair.checks` už v S1, zobrazení v S2; v nástroji před kreslením se počítá s výškou podlaží (S2).
- **Výška: prázdné = podlaží** – v datech vazba „podlaží + 1“ (základ 12), číslo = pevná výška (S1).
- **Úroveň** = posun spodku od podlaží (`baseOffset`) (S1).
- **Zobrazení v půdorysu** v typu: Zobrazit (4 volby), Rovina řezu nad nástupem (prázdné = rovina řezu
  pohledu), Čára řezu (4 volby, výchozí = dvojitá podle ČSN), Úhel čáry řezu (30°), Výstupní čára (data S1,
  kresba S2).
- **Zábradlí po nakreslení** (žádné / vlevo / vpravo / obě + typ zábradlí) (data S1, účinek S3).
- Pset_StairCommon s českými popisky – obecný panel vlastností (S2), export S5.
- Zábradlí: poloha osy, výška madla, max. rozestup sloupků, **ohraničuje místnosti** (hranice místnosti jako
  stěna, Revit Room Bounding), **přesah madla na koncích, zakončení madla** (rovně / ohyb do stěny / ohyb dolů),
  **spojení madla v zalomení** (překrytím / plynule / přerušit), přerušit u sloupů (S3); **sleduje terén** až
  s terénem (etapa Terén).

**Navrhuji lépe (a proč):**
1. **Kontrola podle zvolené sady pravidel**, ne pevné meze: Ardit má pevně 600–640 / 180 / 3–18 / 900; u bytového
   domu a půdní vestavby platí jiné meze → přepínač sady (RD a byt / bytový dům / do podkroví) v sekci Kontrola.
2. **Kontrola navíc** sklonu, podchodné a průchodné výšky a hloubky podesty – nejčastější chyby půdní vestavby
   (Ardit je na screenshotu nemá). Klik na řádek ukáže „proč“ (mez a zdroj normy).
3. **V zalomení na každém lomu zvlášť** (výchozí z instance) – jedno schodiště může mít podestu i zabíhavé.
4. **Tvar: k ramennému a vřetenovému přidat předvolby** (rovné, s mezipodestou, L, U) – rychlé vložení a AI.
5. **Výška jako vazba**, ne prázdné pole: změna výšky podlaží přepočte stupně; v poli šedě spočtená hodnota.
6. **Zábradlí jako typ s profily a výplní z mřížky polí** místo plochých čísel (sloupek 40, madlo 50): stejná
   výplň jako u oken a pláště (základ 18), profil madla i sloupku z knihovny, kusovník v metrech.
7. **Výška zábradlí z volné hloubky** (ČSN 74 3305) místo pevné 1000 – s možností přepsat.

## 9b. Cílový vzor uživatele – venkovní ocelové schodiště (2026-12-01)

Uživatel poslal vizualizaci svého prvního projektu („V Revitu je těžké něco takového vytvořit… tady to nechci
něčím obcházet“). Co je na obrázku (popis Code):
- **Tvar:** dvouramenné **do L s podestou** – spodní rameno kolmo k fasádě, podesta v rohu u zdi, horní rameno
  podél fasády na ocelový balkon v 1. patře. Nástup vedle dřevěné terasy na trávníku.
- **Stupně:** **otevřené** (bez podstupnic), silné dřevěné nášlapy (~50 mm) na **jedné středové zubové
  (pilové) ocelové schodnici** – pod každým nášlapem tmavý zub; nášlapy přesahují na obě strany.
- **Podesta:** ocelový rám s dřevěnou pochozí vrstvou, nese ji **jeden ocelový sloupek** k terénu (vnější roh),
  u zdi kotvená. **Patka:** nástup spodního ramene stojí na betonovém bloku.
- **Zábradlí:** čtvercové ocelové sloupky, ploché ocelové madlo, výplň **vodorovná lanka** – na rameni
  rovnoběžně se sklonem, na podestě a balkonu vodorovně. Jedna trasa: vnější strana spodního ramene → hrana
  podesty → vnější strana horního ramene → **hrana balkonu** po celé délce a čele.
- **Balkon:** ocelový rám na sloupech, dřevěná podlaha (deska s funkcí podlahy + trámy / sloupy z oceli).

**Jak to pojme model (bez obcházení):**

| Část vzoru | Kde v datech | Stav |
| --- | --- | --- |
| L s podestou, výška 1.NP → balkon | `stair.points` + `corners: landing`, vazba výšky (vršek = podlaží + N + posun) | S1 ✅ |
| otevřené stupně, dřevo zvlášť od oceli | typ `treads` { open, thickness, nosing, materialId } | data S1 ✅, 3D S5 |
| středová zubová schodnice | typ `structure: 'stringers'` + `stringers` { layout center, shape sawtooth, width, depth, materialId } | data S1 ✅, 3D S5 |
| podesta rám s dřevěnou vrstvou | typ `landing: 'frame'` (pochozí vrstva z materiálu nášlapů) | data S1 ✅, 3D S5 |
| sloupek pod podestou (IfcMember / IfcColumn) | `stair.supports[]` { point, beamTypeId (ocelové profily), bottomOffset, footing } – díl schodiště, jde s ním | data S1 ✅, 3D S5 |
| betonová patka pod nástupem (IfcFooting) | `stair.startFooting` { length, width, height } | data S1 ✅, 3D S5 |
| zábradlí rameno + podesta + balkon jednou trasou | `railing.path` = seznam úseků s hostiteli (strana ramene, hrana podesty, **hrana desky balkonu**) – bod 30 | S3 |
| výplň z vodorovných lanek | typ zábradlí › výplň `cables` (mřížka polí, na rameni rovnoběžně se sklonem) – bod 32 | S3 |
| balkon | deska (podlaha) + ocelové trámy a sloupy (typy trámů, profily) – existuje; sloupy jako prvek později | mimo S |

Úpravy dat kvůli vzoru (migrace 68 → 69): typ dostal `treads`, `stringers`, `landing`; schodiště `supports`
a `startFooting`. Dosavadní schodiště zůstávají monolitická (výchozí hodnoty).

**Nejkratší cesta k cíli (pořadí etap):** S2 (kresba, nástroj, info box, otvor) → S3 (zábradlí s trasou přes
schodiště, podestu a hranu desky, výplň lanka) → **S5a** ze S5 jen ocelové schodnice (boční a středová,
rovná a zubová), otevřené stupně s nášlapem z dřeva, podesta rámem, sloupek a patka ve 3D a v půdorysu →
S4 (zabíhavé, točité, náčrt) → S5b (výkazy, kusovník, IFC).

## 10. Etapy

| Etapa | Obsah | Scéna `?ukazka=` |
| --- | --- | --- |
| **S1 jádro a výpočet** | `stair/` data, typ, sada pravidel ČSN (data k ověření), vazba výšky, předvolby rovné, s mezipodestou, L a U s podestou, výpočet a kontroly, `stair.solve`, příkazy a dotazy, AI scénář, jednoduché 3D (ŽB deska), migrace | `schodiste-rovne`, `schodiste-u` |
| **S2 kresba a nástroj** | půdorys pod / nad řezem, zlom, výstupní čára, popis, 3 podrobnosti, podlaží nad, řez a pohled, otvor ve stropě automaticky (zámek), nástroj Výstupní čárou + Předvolba, úchopy, info box, nápověda; schodiště v `dum` (1.NP → 2.NP) a do podkroví | `schodiste-pudorys`, `schodiste-otvor` |
| **S3 zábradlí** | `sweep/` profil po trase, `railing` s trasou (schodiště, hrana desky, stěna, volně), typ (madlo, sloupky, výplň mřížkou polí), výška podle volné hloubky, kontroly, kresba a 3D, zábradlí při vytvoření schodiště | `zabradli` |
| **S4 tvary a náčrt** | zabíhavé stupně (L, U, vyrovnání), točité (oblouk), vřetenové, náčrt (obrys + stupně, výšky zvlášť – zaměřené), převod na náčrt, půdní skládací schody | `schodiste-zabihave`, `schodiste-zamerene` |
| **S5a ocelové schodiště** (před S4, 9b) | schodnice boční / středová, rovná / zubová, otevřené stupně, nášlap z dřeva, podesta rámem, sloupek a patka – 3D, půdorys, řez | `schodiste-ocelove` |
| **S5b konstrukce, výkazy, IFC** | zavěšené stupně, kusovník; výkaz schodišť a zábradlí, kusovník; IFC export (IfcStair, IfcStairFlight, LANDING, IfcRailing, Pset) | `schodiste-konstrukce` |

Každá etapa: testy pravidel s odkazem na zdroj („katalog-schodiste / 15: …“), scéna nahoře v `scenes.ts`,
nápověda v `docs/napoveda/`, krok AI scénáře, `docs/STAV-schodiste.md`. Pokud půdní vestavba potřebuje
zabíhavé stupně dřív, část S4 (L se zabíhavými) se přesune do S2 (otázka 4).

## 11. Otázky pro uživatele (s doporučenou odpovědí)

1. **Ukládat schodiště jako výstupní čáru (Archicad) s odvozenými rameny a podestami, nebo jako díly
   (Revit)?** Doporučuji **výstupní čáru** + úchopy na dílech + náčrt pro nepravidelné (bod 2).
2. **Hodnoty ČSN 73 4130 a 74 3305** jsou z druhotných zdrojů a místy si odporují (rozbor, [ověřit]).
   Doporučuji: zapíšu je jako **data sady pravidel „k ověření“**; ty je při testu S1 porovnáš s normou
   (stačí poslat opravená čísla – nejvíc h max, sklon max, stupňů v rameni, šířky, výšky zábradlí).
3. **Zaokrouhlení:** h = H / n **přesně** (popis na 0,1 mm, „172,5“) a b = 630 − 2h **dolů na celé mm**.
   Doporučuji **ano** (učebnice VUT; Revit i Archicad stejně).
4. **Jaké schodiště bude v půdní vestavbě?** (rovné, do L s podestou, do L se zabíhavými, vřetenové,
   skládací). Doporučuji: když **zabíhavé nebo vřetenové**, přesunu je z S4 do S2, aby šly použít hned.
5. **Výchozí sada pravidel** pro nové schodiště: doporučuji **„ČSN – rodinný dům a byt“**, u půdní vestavby
   přepnout na „vedlejší / do podkroví“ ručně (norma se u změn staveb použije přiměřeně).
6. **Zábradlí jako obecný „profil po trase“ už v S3**, ale v rozhraní zatím jen nástroj Zábradlí (lišty,
   sokly, římsy později)? Doporučuji **ano** – jádro obecné, nástroje postupně.
7. **Výška zábradlí automaticky z volné hloubky** spočtené z modelu (900 / 1000 / 1100 podle ČSN 74 3305),
   s možností přepsat? Doporučuji **ano**.
8. **Půdorys nad rovinou řezu:** část schodiště nad řezem **čerchovaně se dvěma tečkami** (změněno 2026-12-06 rozhodnutím
   uživatele U1; dřív čárkovaně; opraveno téhož dne na dvě tečky, zdroj skripta ČVUT FA) s volbou stylu „skrýt“; výstupní čára za zlomem dvojčerchovaně až k šipce. Doporučuji **ano** (pošli prosím i screenshot
   z Arditu, jak to kreslí on – bod 48 d).
