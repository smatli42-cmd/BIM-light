# STAV – 3D tvary parametrických předmětů

Návrh: `docs/navrh-3d-tvary.md` (kap. 5, 7, 8). Uživatel 2026-12-21 schválil fázi A i B, 2026-12-22 „Spustit 3D hned“.
T2–T5 a fáze B schváleny uživatelem a sloučeny do `main` 2026-12-22. Ukázky `?ukazka=koupelna` a `?ukazka=tvary3d`.

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| T1 | síť trojúhelníků v jádru: kontrola, řez, pohled, 3D | hotovo 2026-12-22, `auto/tvary3d-t1` |
| T2 | rotace profilu, trubka po dráze (`SCHEMA_VERSION` 146) | v `main` 2026-12-22 |
| T3 | přechod mezi obrysy (loft), obrysové funkce | v `main` 2026-12-22 |
| T4 | prohlubeň v přechodu (hollow) | v `main` 2026-12-22 |
| T5 | vestavěné zařizovací předměty (schválení vzhledu) | v `main` 2026-12-22 |
| T6 | IFC předmětů a nábytku na míru | hotovo 2026-12-22, `auto/ifc-predmety` |
| B | hrany ve 3D (H), odečítání těles (O), skořepina (K), zaoblení a sklon (Z) (`SCHEMA_VERSION` 146, společné s T2) | v `main` 2026-12-22 |
| J, P, L | sloučení dílů se zaobleným spojem, přechod po dráze, lem a šev, křeslo ušák (`SCHEMA_VERSION` 160) | v `main`, schváleno 2026-12-24 |
| – | import GLB | – |

## T1 – akceptační list (testy `packages/core/src/mesh/`, `item/mesh-item.test.ts`)

1. Zkušební koule R 100 je uzavřená a má kladný objem ≈ 4/3·π·R³; síť s chybějícím trojúhelníkem, s dvojitou hranou
   nebo s nulovým objemem kontrola odmítne českou hláškou.
2. Řez koulí 60 mm od středu = kruh o poloměru 80; řez mísou středem = tvar U; řez prstencem napříč = mezikruží
   (plocha s otvorem), svisle = dva kruhy. Dva překrývající se díly téhož materiálu mají v řezu jeden obrys.
3. Pohled na kouli = kruh R 100, na prstenec zepředu = kruh s otvorem, kterým je vidět prvek za ním.
4. Vyznačená hrana (okraj mísy) se kreslí jen tam, kde ji nezakrývá vlastní těleso ani bližší díl; hrana, která leží na
   siluetě, se nekreslí dvakrát.
5. Bližší předmět síť zakryje a síť zakryje vzdálenější předmět podle hloubky v daném bodě.
6. 3D: oblé plochy mají plynulé normály, hrana ostřejší než 25° zůstane ostrá; zrcadlený kus má normály ven.
7. Dva kusy stejného typu a měr sdílejí jednu síť (mezipaměť); síť nad 20 000 trojúhelníků na kus je chyba s cestou.
8. Dosavadní předměty beze změny: zlaté snímky stejné, formát dat stejný.

## T2 – akceptační list (testy `item-template/revolve.test.ts`, `tube.test.ts`, `ai/scenario-tvary-3d.test.ts`)

1. Kulaté umyvadlo ø 420 × 140 z rotace profilu (body s oblouky): obálka 420 × 420 × 140, uzavřená síť, řez středem = stěna
   mísy se zaobleným okrajem.
2. Oválné umyvadlo = stejný profil s měřítkem kolmo na osu (`scale: [1, "hloubka/šířka"]`): 560 × 400.
3. Rotace o 180° dá půlku s rovnými čely; profil z knihovny odsazený od osy (`offset`) dá prstenec.
4. Trubka po dráze: sifon ø 32 s ohyby R 40, se stěnou je v řezu dutá; vodorovná i svislá osa rotace.
5. Chyby s cestou: profil přes osu, úhel mimo 1–360, příliš velký poloměr ohybu, dráha se vrací, neznámý profil.
6. `itemTemplate.language / evaluate / flex` tvary popisují a zkoušejí; `evaluate` nevypisuje síť, jen počet trojúhelníků.
7. Půdorys: silueta shora a vyznačené hrany (vnitřní okraj mísy) podle podrobnosti jako u ostatních dílů.
8. AI jen příkazy založí umyvadlo na desku se sifonem a výřezem, změní průměr a zkontroluje řez; jeden krok Zpět.

## T3 – akceptační list (testy `item-template/loft.test.ts`, `samples/tvary-3d-sample.test.ts`, `ai/scenario-tvary-3d.test.ts`)

1. Obrysové funkce `roundRect`, `ellipse`, `superellipse`, `dShape` mají obálku přesně podle měr; „D“ má záda na v = 0.
2. Čtverec dole, kruh nahoře: rohy čtverce zůstanou ostré, plášť se nekroutí, síť je uzavřená; malé zaoblení (R 10 na
   vaně 1700) má pořád aspoň 5 bodů.
3. Zaoblení okraje a spodku je v řezu kruhový oblouk; zaoblení větší než roh obrysu stáhne roh na ostrý bez děr.
4. Hladký přechod prochází všemi obrysy bez překmitu; obrys s `edge` je zlom a kreslí se v pohledu.
5. Odsazení dovnitř i ven, posun obrysu, osa x / y / z, obrys z bodů, profilu i z výkresu (`$sheet`).
6. Chyby s cestou a s mezí: „zaoblení 40 mm se nevejde – nejvýš 29 mm“, pořadí výšek, počet obrysů, hodnoty funkcí.
7. Tělo závěsného WC 360 × 530 a mýdlenka: `evaluate` hlásí jen počet trojúhelníků, `flex` projde, půdorys je souměrný.
8. AI opraví zaoblení podle hlášky, založí tělo WC a změní vyložení.

## T4 – akceptační list (testy `item-template/hollow.test.ts`, `samples/tvary-3d-sample.test.ts`, `ai/scenario-tvary-3d.test.ts`)

1. Nádoba 400 × 300 × 200 je jeden uzavřený plášť: objem = rozdíl hranolů, svislý řez = tvar U, vodorovný = mezikruží.
2. Zaoblení okraje a dna je v řezu; okraj s poloměrem půl šířky je plně kulatý.
3. Dno menší a posunuté (sklon zad vany); otvor hodně stranou nemá překlopený okraj.
4. Průchozí prohlubeň (sedátko) = prstenec bez dna, zaoblený nahoře i dole.
5. Chyby s cestou a návrhem: „vnitřní obrys přesahuje vnější o 12 mm – zmenši ho nebo posuň (shift)“, tenká stěna (i
   šikmá, měřená kolmo), tenké dno, výšky mimo přechod, okraj užší než zaoblení.
6. Závěsné umyvadlo, rohová vana z bodů a dvojdřez: rozměry, `flex` projde, v řezu jeden obrys, do 7 000 trojúhelníků.
7. Půdorys: hrubá jen obrys, střední navíc hrana mísy.
8. AI zesílí dno podle hlášky, vyzkouší rozsahy, založí umyvadlo a prohloubí mísu.

## T5 – akceptační list (testy `item/templates/sanitary.test.ts`, `ai/scenario-koupelna.test.ts`)

1. Pět vestavěných předmětů s rozměry podle měr; baterie, sifon ani zvednutý poklop rozměr kusu nemění.
2. Tvar vyjde v celém rozsahu měr (krajní hodnoty i kombinace), do 12 000 trojúhelníků na kus.
3. Kus uložený dřív (jen staré míry) se postaví s výchozími hodnotami nových měr.
4. Značka: hrubá obrys, střední mísa, jemná výpust nebo sedátko; vše uvnitř obrysu kusu.
5. Odtok sifonu a odpad WC leží v ose odpadu; kam se nevejdou, tam se nekreslí.
6. Poklop jde zvednout, sedátko zůstane ležet.
7. Umyvadlo na desku leží na desce a má v ní kruhový otvor 45 mm.
8. Řez vanou je tenká skořepina s panelem.
9. AI zařídí koupelnu, zvedne poklop, posune odpad a dostane srozumitelnou chybu.
10. V programu: 3D se vykreslí a poklop jde zvednout v info boxu (`apps/web/e2e/koupelna.spec.ts`).

| Předmět | Výchozí míry | Trojúhelníků |
|---|---|---|
| Umyvadlo (závěsné) | 600 × 450, hrana 850 | 6 844 |
| Umyvadlo na desku | 500 × 380 × 140 | 4 028 |
| WC kombi | 360 × 650 × 800 | 8 964 |
| WC závěsné | 360 × 530, sedátko 430 | 8 256 |
| Vana | 1700 × 750 × 600 | 5 916 |

Přepočet jednoho kusu po změně míry trvá asi 30 ms, stejné míry se berou z paměti.

## T6 – akceptační list (testy `packages/ifc/src/furniture*.test.ts`, čtení zpět knihovnou web-ifc)

1. Předmět má třídu podle funkce typu (sanita `IfcSanitaryTerminal`, nábytek `IfcFurniture`, spotřebič
   `IfcElectricAppliance`, radiátor `IfcSpaceHeater`…) a typ; stejné kusy, i natočené, sdílejí typ a geometrii.
   GlobalId kusu a typu předmětu = id z modelu, opakovaný export dá stejný soubor.
2. Skříň na míru, společný díl a pracovní deska = `IfcFurniture`; sestava = `IfcElementAssembly`, která je obsahuje.
3. Kvádr a deska = vytažený obrys (výřezy jako otvory v obrysu), oblý tvar = síť; obálky i objemy sedí s 3D modelem.
   Barvy a materiály po dílech.
4. Podlaží, skupina, stav a označení se přenesou.
5. Zpráva předměty počítá; doplňky a štafáž spočítá zvlášť, kus bez typu nebo bez tvaru vypíše jako vynechaný.

Změřeno na všech ukázkách s nábytkem: obálka do 0,1 mm, objem do 0,3 %. Ukázkový dům 1,3 MB, koupelna 1 MB; deset
stejných WC přidá proti jednomu do 20 kB.

## S – silueta oblých těles ve 3D (testy `view3d/silhouette-lines.test.ts`, `e2e/koupelna-3d.spec.ts`)

1. Obrys koule je uzavřená kružnice kolmá na pohled, v axonometrii i perspektivě.
2. Každý oblý díl koupelny má z každého směru uzavřený obrys.
3. Silueta má barvu obrysových hran ve všech režimech; otáčení, vzhled ani výběr ji nepočítají znovu.
4. Přírůstková scéna vymění siluetu jen změněnému kusu a výsledek je jako od nuly.
5. Těleso oříznuté kvádrem siluetu má; klik vybírá dál plochou.
6. V programu: Skryté hrany ukážou obrys WC v perspektivě, axonometrii i po otočení.

Hrany sítě jsou na grafické kartě jednou i s normálami sousedních ploch, siluetu vybírá shader. Snímek při otáčení
(medián, Skryté hrany): koupelna 3,6 → 3,8 ms, ukázkový dům 6,0 → 6,0 ms; bez grafické karty (softwarové vykreslení)
koupelna 19 → 28 ms. Příprava hran celé koupelny trvá 23 ms, jen při načtení nebo změně tvaru.

## H – hrany oblých předmětů ve 3D (testy `mesh/edges-3d.test.ts`, `view3d/silhouette-lines.test.ts`)

1. Zaoblené dno a jiný plynulý přechod (od R 4) ve 3D čáru nemá; v půdorysu a pohledu vyznačená hrana zůstane.
2. Spára dvou dílů téhož materiálu (bez materiálu téže role), které na sebe navazují, není vidět; jiný materiál, odskok
   nebo mezera od 1 mm ano.
3. Hrana i obrys schované uvnitř jiného neprůhledného oblého dílu se nekreslí (prosvítaly tečkovaně); příčka zapuštěná
   oběma konci obrys má.
4. Okraj mísy do R 15 má jednu čáru: hranu tam, kde je vidět obě plochy, jinak obrys. Tenký okraj (do 1 cm) zaoblený
   z obou stran kreslí jen obrys.
5. `edge: false` hranu vypne všude, `"always"` ji vynutí i ve 3D; u rotace `edges: [{ at, edge }]`.
6. AI hranu vynutí a vypne definicí šablony, špatná hodnota je chyba s cestou (`ai/scenario-tvary-3d.test.ts`).
7. Slabý zlom (25–40°) se rozhodne za celou hranu: u dna se spádem k výpusti nezbudou útržky čar.
8. V pohledu a řezu skrytý díl nekreslí nic, ani hranu přesně na obrysu bližšího dílu téhož předmětu (noha za pláštěm
   vany); vestavěná vana má pod okrajem jednu čáru (`item/view-hidden-parts.test.ts`).

Hrana se zkouší malým kruhem kolmo na ni: podle toho, kolik z kruhu zabírá hmota, je místo ostré, zaoblené, nebo
plynulé. Příprava celé koupelny trvá 114 ms (vana 30, umyvadlo 30, WC 11), jen při načtení nebo změně tvaru; stejné
kusy ji mají společnou. Snímek při otáčení se nemění (stejný shader jako silueta).

## O – odečtení tvaru (testy `item-template/subtract.test.ts`, `ai/scenario-tvary-3d.test.ts`)

1. Válec odečtený z kvádru: uzavřené těleso, objem menší o válec, v řezu dva obrysy.
2. Bez `from` se díl odečte ze všech dílů, kterých se dotýká; s `from` jen z vyjmenovaných.
3. Opakování a zrcadlení odečítaného dílu udělá řadu otvorů.
4. Hrana otvoru je ve 3D i v půdorysu, plášť válce čáry nemá.
5. Vyznačené a vynucené hrany původního tvaru zůstanou, otvor je přeruší.
6. Bez knihovny zůstane díl celý, šablona to oznámí v `notes`; po načtení se tvary spočítají znovu.
7. Špatný `from`, díl, ze kterého nic nezbylo, a úchytka čela = chyba s cestou; díl, který se ničeho nedotýká = upozornění.
8. AI otvory odečte, opraví odkaz na díl, vypne otvor mírou a díl smaže.

Knihovna `manifold-3d` 4.0.0 (Apache-2.0, bez závislostí): 602 kB (226 kB komprimovaně) a stáhne se jen v projektu, který
odečítaný díl má. Umyvadlo se čtyřmi otvory se spočítá za 26 ms (bez otvorů 6 ms), příprava hran 27 ms (17 ms).

## K – skořepina (testy `item-template/shell.test.ts`, `ai/scenario-tvary-3d.test.ts`)

1. Kvádr otevřený zespodu má stěny i strop v zadané tloušťce, objem odpovídá výpočtu.
2. Otevřený zezadu nemá záda, ostatní strany drží.
3. Mísa s prohlubní má tloušťku kolmo ke stěně (i šikmé) a prohlubeň zůstane neporušená.
4. Skořepinu jde zrcadlit a odečíst z ní otvor.
5. Špatná tloušťka nebo strana a skořepina, která se nevejde = chyba s cestou; `flex` projde rozsah tloušťky.
6. Hladké tělo WC s rovnými zády je duté až ke dnu a otvor zezadu sahá od boku k boku bez klínů; rovná stěna dutiny
   se nedělí zbytečně.
7. AI založí duté umyvadlo, změní tloušťku a skořepinu vypne.

## Z – zaoblení vrstvy, sklon a tloušťka stěny (testy `item-template/loft-fillet.test.ts`, scénář jako K)

1. `fillet` u vnitřního obrysu je oblouk zadaného poloměru (kolmo na obrys, i když dno běží šikmo k výpusti), který
   na stěny navazuje tečně; čára dna nemá v rozích boule.
2. Do limitu osmi obrysů se počítají jen zadané; po zaoblení hrana nezůstane.
3. Zaoblí se i dno se spádem k výpusti; co se nevejde, ohlásí největší možný poloměr.
4. `slope` místo obrysu: jeden sklon po obvodu, nebo zvlášť vlevo, vpravo, vzadu, vpředu; nad 90° se rozšiřuje.
5. Tloušťka stěny se měří ke skutečnému povrchu: náhlá změna obrysu falešnou hlášku nedá, tenká stěna ano.
6. Chyby s cestou; sklon i zaoblení smí být vzorec.
7. AI opraví zaoblení podle hlášky a změní sklon mírou.

Přepočet vany v jednom kuse se skořepinou a dvěma otvory trvá asi 150 ms (bez skořepiny a otvorů 30 ms), stejné míry se
berou z paměti.

## J – sloučení dílů se zaobleným spojem (testy `mesh/blend.test.ts`, `item-template/join.test.ts`)

Zadání uživatele 2026-12-23: složitější 3D tvary stačí přes AI, bez ovládání myší.

**Praxe.** *Fusion*: Combine › Join a pak Fillet na hranu spoje; zaoblit jde jen hrana jednoho tělesa, proto se nejdřív
slučuje. *Rhino*: BooleanUnion + FilletEdge (valící se koule), BlendEdge pro plynulejší přechod. *Blender*: Boolean +
Bevel, u organických tvarů Remesh. Všude platí: poloměr = koule, která se kutálí po obou plochách; velký poloměr selže.

1. Díl s `join: { to, radius }` splyne s cílovým dílem v jedno uzavřené těleso; materiál má cílový díl.
2. Kolmý spoj je v řezu oblouk zadaného poloměru a přidaný objem odpovídá (1 − π/4)·R² na délku spoje.
3. Zaoblený spoj nemá čáru ve 3D, v půdorysu, pohledu ani řezu; `radius: 0` jen sloučí a zlom spoje se kreslí.
4. Šikmý spoj, válec do válce i tři díly v jednom místě: uzavřené těleso a plynulý povrch.
5. Zrcadlené a opakované díly se spojí se sousední kopií; každý díl smí mít svůj poloměr.
6. Oblý tvar, který zakrývá sám sebe (ucho před opěrákem), má v pohledu a půdorysu čáru i uvnitř obrysu.
7. Chyby s cestou: neznámý díl, kruh, díly se nedotýkají, poloměr se nevejde (s největším možným), díl, který sloučit
   nejde. Bez knihovny zůstanou díly zvlášť a šablona to oznámí.
8. AI sloučí díly, opraví poloměr podle hlášky, změní ho mírou a spoj zruší.

## P – přechod obrysů po dráze (testy `item-template/sweep.test.ts`)

**Praxe.** *Fusion*: Sweep umí jen jeden profil, víc profilů po křivce je Loft se střednicí (centerline). *Rhino*: Sweep1
s více obrysy; Freeform = obrys se nekroutí, Roadlike = drží svislici. *Blender*: křivka s profilem a měřítkem v bodech.
V ohybu ostřejším než obrys se plocha protne sama – programy to hlásí jako chybu.

1. Díl `sweep`: obrysy u bodů dráhy (`at` = pořadí bodu, i 1,5), mezi nimi plynulý přechod; dráha je křivka body
   (`curve`), nebo lomená s ohyby (`bend`) a pokosy.
2. Stejný obrys po rovné dráze = vytažení, po čtvrtkruhu odpovídá objem ploše × délce střednice.
3. Obrys se na prostorové dráze nekroutí; natočit ho jde jen záměrně (`turn`).
4. Lom bez ohybu je pokos bez překryvu.
5. Ohyb ostřejší než obrys = chyba s cestou, místem a největším obrysem.
6. Zaoblené konce (`startFillet`, `endFillet`), vyznačená hrana obrysu, zrcadlení, sloučení s jiným dílem.
7. Chyby s cestou: málo bodů, pořadí `at`, dráha se vrací. `flex` projde rozsahy.
8. AI postaví opěrku po křivce, opraví ohyb podle hlášky a změní míru.

## L – lem a šev po povrchu (testy `item-template/trim.test.ts`)

**Praxe.** *Rhino*: křivka se na plochu promítne (Project / Pull) a obalí trubkou (Pipe). *Fusion*: Pipe po hraně tělesa.
*Blender*: křivka přichycená k povrchu (Shrinkwrap) s kruhovým profilem. Kedr mívá průměr 4–8 mm, prošití leží 5–10 mm
od hrany a ve výkresu je to čára.

1. Díl `trim` s `on` (díl, po kterém vede) a dráhou: body přitažené k povrchu, hrana tělesa (`follow: "edge"`), nebo
   řez rovinou (`plane`).
2. Kedr (`d`) je uzavřená šňůra napůl zapuštěná do povrchu, s vlastní rolí materiálu.
3. Šev (bez `d`) je čára na povrchu, těleso nemá a do IFC nejde.
4. Podrobnost: hrubá nic, střední jedna čára, jemná obrys šňůry (šev pořád čára).
5. Čára leží na povrchu do 0,5 mm, i na sloučeném tělese; co zakrývá jiný díl, se nekreslí.
6. Změna míry dílu lem posune s ním; zrcadlení a uzavřený lem.
7. Chyby s cestou: neznámý díl, dráha daleko od povrchu (o kolik), rovina díl neprotíná, tělesu chybí hrana.
8. AI vyšije šev, změní ho na kedr a opraví rovinu podle hlášky.

Kroky AI k J, P a L jsou v `ai/scenario-tvary-3d-tela.test.ts`, nálezy kontroly v `item-template/shapes-review.test.ts`,
export do IFC hlídá `packages/ifc/src/furniture.test.ts` na křesle. **Přepočet kusu:** jednoduchý spoj 15–80 ms, tři oblá
tělesa do 215 ms; přechod po dráze 4–29 ms; šest lemů a šev na křesle 15 ms.

## Křeslo ušák (ukázka `kreslo-usak`, test `samples/kreslo-usak-sample.test.ts`)

1. Obálka 880 × 800 × 1050, sed 430; osm měr jde měnit v celém rozsahu bez chyby.
2. Boky s područkami, uši a záda jsou jedno těleso se spoji R 24, zadní rovina je jedna.
3. Tělesa jsou uzavřená a povrch se nepřekládá (hlídá se proužek širší než 2,5 mm).
4. Řez středem je jeden obrys bez dutin; v půdorysu jsou vnitřní hrany područek a předek opěráku.
5. Lem vede po čele područek, po uchu a dvakrát po sedáku; míra 0 ho vypne. Přes opěrák vede šev.

Asi 15 900 trojúhelníků (limit 20 000). Přepočet kusu 0,3 s, půdorys 0,3 s. Založení nebo úprava šablony přes AI trvá
asi 5 s, protože zkouška rozsahů spočítá 19 variant měr; celá ukázka se otevírá asi 6 s.

**Co zbývá:** na některých mezích měr zůstanou u spoje proužky do 2,2 mm (nejsou vidět); v půdorysu jsou u rohů uší
krátké čáry spoje s opěrákem.

## D – vlastní díly nábytku (testy `cabinet/custom-part*.test.ts`, `ai/scenario-vlastni-dily.test.ts`, `samples/vlastni-dily-sample.test.ts`)

Pokyn uživatele 2026-12-22: vlastní kovová podnož stolu, madlo i tvarovaná podpěra police se vytvoří ve 3D a pak
použijí v editoru nábytku. Schváleno uživatelem 2026-12-22 (náhled), v `main` 2026-12-22; formát dat 148 společně
s popiskami stěn, bez převodu.

**Jak to dělá praxe**

- *Archicad* (Custom Components): tvar se uloží s druhem komponenty (noha, knobka), objekt ji nabídne v seznamu vedle
  svých vlastních a natáhne do rámečku; které směry se natahují, určuje komponenta. *Revit*: vnořená rodina vybraná
  parametrem „Family Type“, rozměry přes přiřazené parametry, sdílená rodina se vykáže zvlášť.
- *Podnože* (rám X, U, lichoběžník z jeklu): vybírá se podle velikosti desky; parametr je šířka, hloubka a výška, pevný
  profil a detail spojů. Dlouhý stůl má dvě stejné na koncích, prodávají se po kusech nebo v páru.
- *Konzole*: parametr je vyložení podle hloubky police, pevná je výška stojiny, šířka a tloušťka plechu; rozteč
  určuje únosnost (asi 800–1200 mm).

**Akceptační list**

1. V editoru šablon má předmět „K čemu slouží“: samostatný předmět, úchytka čela, podnož stolu, podpěra police.
2. Stůl 1600 × 800 × 750 s vlastní podnoží: podnož je uprostřed pod deskou, široká a hluboká podle desky bez odsazení,
   vysoká 725; po změně stolu na 1800 × 900 se přizpůsobí. Míra, kterou šablona nepřebírá, se nezmění.
3. Dvě podnože u stolu 2400: stejné, zrcadlené, vnější hrany 50 mm od konců desky.
4. Pevná výška podnože srovná výšku stolu (deska neleží ve vzduchu) a příkaz to oznámí; podnož větší než deska = chyba.
5. Podpěra police: hloubka police − 20, horní líc na spodku police, záda na stěně nebo zádech skříně; počet a rozteč
   jako konzole L, počet jde změnit. Úchytka se nezměnila.
6. Půdorys, pohled, řez, 3D i výkres atypu kreslí skutečný tvar (i trubku a rotaci); výpis má řádek kování s počtem,
   názvem a materiálem; kolize hlásí náraz do dílce, IFC má díl v nábytku.
7. Změna šablony změní všechna použití; smazání použité šablony se odmítne se seznamem míst; schránka, Moje atypy
   i jiný projekt díl přenesou.
8. Příkazy `cabinet.createTable / setTable › basePart`, `cabinet.addFitting / updateFitting › part`; dotaz
   `cabinet.partTemplates`; krok scénáře; ukázka `vlastni-dily`; nápověda.

## Rozhodl Code

- **Sloučení (J)** se zapisuje u připojovaného dílu (`join`). Materiál má cílový díl, řetěz dílů splyne s tím prvním.
  Spoj dvou připojených dílů má menší z obou poloměrů. Slučuje se před odečtením; `from` s připojeným dílem platí pro cíl.
- **Čára ve spoji (J)** je jen tam, kde povrch láme ostrý kout, čelo nebo hrana dílu; kratší než 3 mm se nekreslí.
- **Dráha (P):** `at` = pořadí bodu dráhy; před prvním a za posledním obrysem se průřez nemění. Při pohledu po směru dráhy
  je první osa obrysu vpravo a druhá nahoře. Bez `up` se obrys natáčí co nejméně (Freeform), s `up` drží směr (Roadlike).
- **Ohyb (P)** ostřejší než obrys je chyba. Hlídá se překryv v ohybu, ne to, že se dráha potká sama se sebou jinde.
  Uzavřená dráha, sklon a zaoblení vrstvy u obrysu dráhy nejsou.
- **Roh hladkého přechodu (P):** křivka, která mezi obrysy roh o kousek přejede (smyčka do 2 mm², návrat do 6 mm), se
  srovná do rohu; větší křížení zůstane chybou.
- **Kedr (L)** je osmiboká šňůra se středem na povrchu a nezvětší rozměry předmětu; `d` = 0 ho vypne. **Šev** (bez `d`)
  je jen čára a do IFC nejde. Bod dál než 30 mm od povrchu je chyba.
- **Podrobnost (L):** hrubá lem nekreslí, střední jednou čarou, jemná obrysem; šev je ve střední i jemné. Schovaný lem se
  nekreslí ani čárkovaně.
- **Skrytý díl (J, L):** díl vypnutý přes `when` se do cíle nesloučí, takže se z něj ani neodečítá a lem po něm se nekreslí
  (jen upozornění). Smazání cílového dílu připojené díly osamostatní; díl, po kterém vede lem, smazat nejde.

- **K čemu předmět slouží (D)** je uložení šablony (`mounts`): `front`, `tableBase`, `shelfSupport`. Díl nábytku má jen toto
  jedno uložení a funkci kování; volně se nevkládá. Osy podnože a podpěry jsou osy předmětu: šířka podél stolu nebo
  police, hloubka od zad dopředu. Rám na konec stolu se tedy kreslí úzký v šířce.
- **Převzaté rozměry (D)** jsou v šabloně (`takes`: míra pro šířku, hloubku, výšku). Bez zápisu se poznají podle
  názvu míry; prázdný zápis = vše pevné. Hodnota se drží rozsahu a kroku míry. Podpěra přebírá jen hloubku.
- **Podnož (D):** odsazení stejné jako u noh (50 mm), kulatý stůl má podnož ve vepsaném čtverci. Dvě podnože šířku
  nepřebírají a druhá je zrcadlená; kulatý stůl má jednu.
- **Materiál dílu (D)** se bere z typu; nový typ podnože a podpěry dostane u rolí bez materiálu kov podnože z knihovny.
- **Smazání šablony dílu (D):** použitou program nesmaže a vypíše místa; nepoužité typy dílu smaže s ní.
- **Vzory knihovny (D):** rám X, rám lichoběžník a ohýbaná konzole se nabízejí vždy; šablona se do projektu založí až
  výběrem, ve stejném kroku Zpět.
- **Půdorys v podrobnosti Projekt (D)** kreslí ze stolu a skříně jen obrys, stejně jako u vestavěných noh; díl pod deskou je
  čárkovaně v podrobnosti Studie a na výkrese atypu. Co přes obrys vyčnívá, je vidět vždy.
- **Editor nábytku (D)** kreslí nábytek s vlastním dílem jádrem, jako u profilů a ohýbaných desek – zjednodušený obrázek
  libovolný tvar neumí.
- **Kolize dílu (D)** se počítají z průřezů po 25 mm výšky; dosednutí na desku, polici a stěnu kolize není.
- **Stejný typ (D):** výběr šablony se stejnými mírami použije hotový typ, jako u úchytek.

- **Členění nábytku v IFC (T6):** skříň je jeden prvek a dílce jsou jeho tělesa (tak ji exportuje Revit jako rodinu
  i Archicad jako objekt) – dílec není samostatný prvek, nářezový plán do IFC nepatří. Sestava je celek
  `IfcElementAssembly`; v podlaží je zapsaná ona, její díly jen v ní.
- **Typ v IFC (T6):** předmět = typ z projektu; stejné skříně = jeden typ (klíč Označení po druzích), pracovní deska =
  typ podle materiálu a tloušťky. Mají-li kusy typu různé míry, nese geometrii každý tvar zvlášť a typ ji nemá.
  GlobalId typu skříně se odvozuje od první stejné skříně v projektu – když ji smažeš nebo upravíš, typ zbylých ho změní.
- **Místnost (T6):** nábytek patří do podlaží jako ostatní prvky, vztah k místnosti se nezapisuje.
- **Doplňky a štafáž (T6)** se do IFC nepřenášejí (tabulka funkcí, `navrh-jednotny-predmet` 3.3); hláška je spočítá.
- **Druh, který IFC4 nezná (T6)** (průchodka `CABLEARRANGER` je až v IFC4.3), se zapíše jako `USERDEFINED` s názvem
  šablony. Kování nemá v IFC4 společnou sadu vlastností, stav je v sadě `BIMlight_AccessoryCommon`.
- **Barva bez materiálu (T6)** je stejná jako ve 3D; tabulka barev rolí se kvůli tomu přesunula z webu do jádra.

- **Skořepina (K)** patří k přechodu (`loft.shell`) a otevírá se jen zespodu, nebo zezadu – to pokryje umyvadlo, vanu
  i závěsné WC. Kam se dutina nevejde (úzký konec), tam zůstane plná hmota. Potřebuje stejnou knihovnu jako odečtení.
- **Sklon (Z)** se měří od roviny obrysu (90° = kolmá stěna), jako ve výkresech sanity. Čtyři hodnoty mění obrys po
  stranách, rohy se přizpůsobí.
- **Zaoblení vrstvy (Z)** nejde u hladkého přechodu – ten je zaoblený sám.

- **Odečítaný díl (O)** je role `odečíst` vedle role `výřez` (Void v Revitu): výřez řeže hostitele, `odečíst` ostatní díly
  téhož předmětu. Tvar smí být libovolný. Když se knihovna nenačte, předmět zůstane bez otvorů a program to oznámí.
- **Načtení knihovny (O)** není krok Zpět a projekt neoznačí za změněný.

- **Hrany ve 3D (H)** se vybírají samy podle tvaru, šablony se nemusely měnit; `edge: true` proto ve 3D znamená „kde se
  povrch láme“. Kresba ve 2D (půdorys, pohled, řez) se nezměnila.

- **Zařizovací předměty (T5)** jsou šablony v jazyku šablon, ale půdorys mají vlastní značku (české výkresy), ne průmět
  těles. Klíče `washbasin`, `wc`, `bathtub` zůstaly, takže staré kusy mají nový tvar; `wc` se jmenuje WC kombi.
- **Míry (T5)** jsou obvyklé z technických listů: umyvadlo 600 × 450, hrana 850, odpad 550; WC závěsné 360 × 530, sedátko
  430, odpad 230; kombi 360 × 650 × 800, odpad 180; vana 1700 × 750 × 600, hloubka 430, výpust u nohou.
- **Baterie a sifon (T5)** patří k závěsnému umyvadlu a jdou vypnout; u umyvadla na desku je baterie samostatný kus.
- **Materiály (T5):** knihovna má Sanitární keramiku, Sanitární plast bílý a Chrom lesklý, v řezu bez šrafy; starší typ
  bez materiálu má ve 3D stejné barvy.
- **Osa odpadu (T5)** je ve výchozím stavu vypnutá (pokyn uživatele 2026-12-22); zapnutá se nekreslí u předmětu,
  který je v pohledu celý schovaný (fasáda domu); řezaná zeď ji neořízne.
- **Silueta ve 3D (S)** je ve všech režimech, protože všechny kreslí i ostatní hrany; má jejich barvu a sílu. Čárový režim
  ukáže i zadní obrys (jako u ostatních hran), Skica siluetu nepřetahuje – krátké dílky by se třepily.
- **Silueta (S)** se týká těles ze sítě (rotace, trubka, přechod); válec (`cylinder`) a oblé stěny ji zatím nemají.
- **Řez WC (T5)** kreslí mísu jako plnou keramiku bez vnitřního sifonu.

- **Prohlubeň (T4)** patří k přechodu (`loft.hollow`) a začíná vždy v rovině jeho posledního obrysu; nejmenší tloušťka
  stěny i dna je 3 mm (`wall` ji změní), měří se v prostoru, ne vodorovně.
- **Zaoblený okraj (T4)** nemá v pohledu ani ve 3D čáry na obloucích; hranu dá jen `edge` u obrysu.

- **Párování obrysů (T3):** obrys se dělí krajními body vzadu, vpravo, vpředu a vlevo na čtvrtiny a v nich se body dělí
  napůl podle délky a podle zatočení; ostrý roh vždy drží. Výchozí počet je 64 bodů.
- **Počátek obrysu (T3):** funkce mají střed v bodě dílu, „D“ střed zad; body, profil a výkres si nechají vlastní počátek.
- **Hladký přechod (T3)** je monotónní křivka (nepřekmitne přes míry obrysů); bez `smooth` jsou stěny rovné jako Blend.

- **Bod dílu** u rotace leží na ose ve výšce 0 profilu, u trubky je počátek dráhy; `dx / dy / dz` tvary nemají (velikost
  plyne z profilu a dráhy). Oblouky profilu se dělí po 7,5–22,5°, rotace má výchozích 48 dílků na kruh, trubka 24.
- **Hrany:** zlom profilu ostřejší než 25° se vyznačí sám (stejná mez jako hladké stínování ve 3D), pole `edges` přidá
  další body profilu (vnitřní okraj mísy). Obě čela půlkruhu leží v jedné rovině, proto na ose hranu nemají.
- **Trubka:** bez `bend` se lomí pokosem, lom nad 150° je chyba. Uzavřená dráha se nedělá – prstenec je rotace kruhu.
- **Díl výřez** zůstává kvádr, válec nebo obrys; **vlastní úchytka čela** rotaci a trubku neumí (chyba při uložení),
  protože úchytky počítají skříně z hranolů.
- **Rovina řezu přesně v líci** tělesa řez dá (jako u hranolů). Průmět sítě v témže řezu se drží v mezipaměti.
- **Limit** 20 000 trojúhelníků na kus; chyba je u dílu, který ho překročí.
- **Kus se zastaralou šablonou** (`stale.shape`) drží poslední platný tvar včetně sítě, ta se tedy v tomto jediném
  případě uloží do souboru.
- **Půdorys:** zakrývá skutečný povrch v daném bodě, ne nejvyšší bod dílu – výpust v otevřené míse je vidět plnou čarou.
- **Ukázkový dům** má v koupelně vanu, umyvadlo a WC kombi; pět předmětů pohromadě ukazuje scéna `koupelna`.
