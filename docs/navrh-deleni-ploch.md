# Návrh – univerzální dělení a slučování ploch povrchů

Stav: **schváleno uživatelem 2026-12-08** (i podlaha a strop – etapa D3); etapa **D1 hotová** 2026-12-08
(`STAV-povrchy.md` › Dělení ploch D1). Navazuje na `STAV-povrchy.md` (zóny líce, plochy přes
zóny – krok C, Rozhodl Code 35, rozhodnutí uživatele 36) a `navrh-pohled-steny-edit.md` část 6.

Připomínka uživatele 2026-12-08: „u spárořezu není možnost rozdělit plochu svisle, i když jsem to v požadavcích
podle mě měl. Chci mít možnost například rozdělit plochu na čtyři čtverce a tři sloučit do jedné plochy a jeden
aby zůstal samostatný, aby to bylo úplně univerzální.“

## 1. Co dnes jde a proč svislé dělení nebylo k nalezení (ověřeno na webu, scéna `?ukazka=deleni-steny`)

Svislé dělení **existuje** (krok C 2026-12-07), ale:

1. **Jen v okně výkresu obkladu.** Scéna se otevře v půdorysu; výkres je až v *Obsah › Výkresy obkladu*.
   V půdorysu, ve 3D ani v info boxu stěny o dělení nic není.
2. **Malé textové tlačítko v dolní liště okna** („Posunout počátek · Svislé dělení · Plocha · Úpravy: …“) bez
   ikony, mezi štětci typů. Při běžné šířce okna se lišta vpravo ořízne (ověřeno: „Místnost“ useknuté).
   V pasivním okně (dvě okna vedle sebe) lišta chybí úplně.
3. **Na přirozeném místě je jen vodorovné dělení.** Klik do zóny vybere místnost a info box › Povrchy ukáže
   zóny s tlačítkem **Rozdělit** – to dělí jen vodorovně, v polovině pásu (Rozhodl Code 22). Svislé tam není.
4. **Chování neodpovídá názvu.** „Svislé dělení“ nerozdělí zónu, do které kliknu, ale vytvoří plochu od kliku
   k **bližšímu rohu na celou výšku** (od podlahy ke stropu, přes sokl i malbu – Rozhodl Code 35). Rozdělit jen
   pás obkladu, nebo už existující plochu, nejde.
5. **Sloučit nejde nic** (kromě dvou vodorovných zón „Sloučit s horní“); plocha je jen obdélník.
6. **Podlaha a strop se nedělí** (rozhodnutí uživatele 36).

Příklad uživatele (čtyři čtverce, tři sloučit do L, čtvrtý zvlášť) dnes udělat nejde: ani rozdělení pásu na
2 × 2, ani plocha tvaru L.

## 2. Jak to funguje v praxi (zdroje ověřené 2026-12-08)

- **Revit Split Face + Paint:** na ploše se načrtne otevřená čára od okraje k okraji, nebo uzavřená smyčka;
  každá vzniklá oblast se natře jiným materiálem. Zrušení = vybrat oblast a Delete. Nefunguje na obloukových
  stěnách ([Autodesk – Split Face](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-567D0E2A-E406-4B47-86FD-3C7170F0B83B.htm)).
  Vzor obkladu (model pattern) se zarovnává zvlášť pro každou plochu nástrojem Align
  ([Autodesk – zarovnání vzoru](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-C2FC3823-56EB-4F21-A3EC-56CD15250AB0.htm)).
- **Revit Parts (díly):** *Divide Parts* dělí náčrtem nebo protínajícími referencemi (podlaží, osy, roviny
  s odsazením); otevřená čára musí protnout dva okraje nebo jinou dělicí čáru, uzavřená smyčka nemusí nic
  ([Autodesk – Divide Parts](https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Model/files/GUID-924CBB1E-71D9-47A4-9463-89CCB680C633.htm)).
  *Merge Parts* sloučí dva a více dílů stejného materiálu; sloučený díl jde dál doplnit nebo zmenšit
  ([Autodesk – Merge Parts](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Model/files/GUID-22D24055-61A2-40BB-A2F7-A37990300B2B.htm));
  API žádá souvislou geometrii, obdélník nežádá
  ([API MergeParts](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API-MainReference/files/html/062db0b2-fe9b-49a5-52e7-caa5297a05d1.htm)).
- **Revit – obvodový plášť:** panely se slučují **odebráním úseku osnovy**, vrácením úseku se znovu rozdělí
  ([Autodesk – úseky osnovy](https://help.autodesk.com/cloudhelp/2019/ENU/Revit-Model/files/GUID-C13AC7DE-2F62-45F7-92FA-0C52E49E2668.htm)).
- **Archicad:** Surface Painter přepíše povrch celého prvku nebo jedné jeho plochy (Tab přepíná plochy)
  ([Graphisoft – Surface Painter](https://help.graphisoft.com/AC/28/INT/_AC28_Help/025_Attributes/025_Attributes-50.htm));
  dělit plochu na oblasti nativně neumí, *Split* dělí celé prvky
  ([Graphisoft – Split](https://help.graphisoft.com/AC/24/INT/_AC24_Help/030_Interaction/030_Interaction-89.htm)),
  vodorovné dělení stěny chybí ([fórum Graphisoft](https://community.graphisoft.com/t5/Wishes/Horizontal-Wall-Split-Function/td-p/384998)).
  Doplněk ArchiTiles (Cigraph) skončil ([fórum](https://community.graphisoft.com/t5/General-discussions/Cigraph/m-p/639276)).
- **Programy na obklady:** ViSoft pracuje s plochami obkladu a **startovním bodem kladení** (např. „osa spáry
  sprcha“), obkládá všechny aktivní plochy ([ViSoft – novinky 2023](https://www.visoft.de/neuigkeiten-im-update-2023-1/));
  Palette CAD má „plochu kladení obkladu“, na kterou se obklad přetáhne (jen z výsledku hledání, PDF nepřečteno).
  Jak se plochy dělí a slučují: neověřeno.
- **Tabulky (Word):** sloučit jde dvě a více **sousedních** buněk
  ([Microsoft – sloučit a rozdělit buňky](https://support.microsoft.com/en-us/office/merge-or-split-cells-in-a-table-8b458deb-0fc5-4c8d-8d94-2d4da98193f8)),
  obsah zůstane v levé horní ([Excel Range.Merge](https://learn.microsoft.com/en-us/office/vba/api/Excel.Range.Merge));
  tabulky slučují jen do obdélníku – to je pro nás málo (L ze tří čtverců).
- **Náš základ 18 – mřížka polí** (`panel-grid/`): strom dělení na sloupce a řady (okno, plášť, výplně).
  Strom umí 2 × 2, ale **ne** sloučení tří polí do L, šikmou čáru ani vazbu hran na otvory a rohy. Povrchy
  v základu 18 nejsou. → Sdílíme názvy a ovládání („Rozdělit svisle / vodorovně“, „n × m“), data ne
  (Rozhodl Code 2).

**Z toho plyne:** všude stejný model – **dělicí čáry + slučování sousedních dílů**. Čára končí na okraji plochy
nebo na jiné čáře; ukládají se čáry, díly se počítají; sloučení nemusí být obdélník (Revit Parts); každý díl má
vlastní materiál a vlastní počátek kladení (Revit, ViSoft). Co se stane po změně stěny, nápověda neříká – tam
máme výhodu logických odkazů (základ 14).

## 3. Návrh – jak to bude fungovat

### 3.1 Pojmy

- **Plocha povrchu** = líc stěny (`wallId:strana`), čelo, později podlaha a strop (etapa D3).
- **Dělicí čára** = svislá, vodorovná nebo šikmá úsečka na ploše; končí na okraji plochy, na hranici zóny nebo
  na jiné dělicí čáře.
- **Buňka** = nejmenší kus plochy, který čáry a hranice zón ohraničí (počítá jádro, neukládá se).
- **Díl** = jedna nebo víc sousedních buněk sloučených dohromady (může být L, U, mnohoúhelník) s vlastním typem
  úpravy, počátkem spárořezu a křížkem. Buňka bez dílu má typ své zóny (jako dnes).

### 3.2 Příklad uživatele krok za krokem (výkres obkladu)

1. Klik do pásu obkladu na stěně B → vybraná část (modrý obrys), info box › **Plocha povrchu**.
2. Info box › **Rozdělit › 2 × 2** (nebo tlačítka **Svisle** / **Vodorovně** a klik na místo s přichycením).
   Pás má čtyři díly, každý se svým křížkem.
3. Klik na tři díly se Shiftem → **Sloučit** (Ctrl+klik / Shift+klik přidá, jako výběr v půdorysu). Vznikne
   díl tvaru L s typem prvního vybraného, jedním spárořezem a jedním křížkem; vnitřní čáry zmizí.
4. Čtvrtý díl: štětec „Mozaika 50×50“ → klik. Zůstane samostatný, se svým počátkem.
5. Kóty pod a vpravo od stěny ukážou polohu dělicích čar; tažením čáry se dělení posune (L i čtverec se mění
   spolu, protože sdílejí čáru).

### 3.3 Ovládání podle principu Arditu (`koncepce-rozhrani.md` – výběr klikem, vlastnosti v info boxu)

| Kde | Co | Příkaz |
|---|---|---|
| Výkres obkladu, klik / Shift+klik | výběr dílu nebo buňky zóny, více dílů | – |
| Info box › Plocha povrchu | typ, m², **Rozdělit: Svisle · Vodorovně · Šikmo · n × m…**, **Sloučit** (≥ 2 sousední), **Zrušit dělení dílu** | viz 3.6 |
| Pravé tlačítko na dílu | totéž (Rozdělit svisle / vodorovně, Sloučit vybrané, Zrušit dělení) | – |
| Lišta okna (dole) | nástroj **Dělit** (ikona) místo „Svislé dělení“; **Plocha** (obdélník) zůstává; lišta se zalomí, neořízne | – |
| Kreslení čáry | náhled sleduje kurzor uvnitř vybraného dílu, přichycení (rohy, střed, osa a hrany otvorů, parapet, nadpraží, hrany zón a dílů, **spára celé dlaždice**), číslo do trackeru = vzdálenost od levého / spodního okraje dílu; Shift = čára přes celou plochu; šikmo = dva klikání | `covering.divide` |
| Klik na dělicí čáru | výběr čáry; tažení posune, Delete smaže (sousední díly se sloučí) | `covering.moveDivider`, `removeDivider` |
| Půdorys (D3) | stejný nástroj pro podlahu a strop | stejné příkazy, plocha `floor` / `ceiling` |

Dnešní „Rozdělit“ u zóny v info boxu (vodorovně v polovině pásu) zůstane jako **Vodorovně**; „Sloučit s horní“
zůstane pro zóny.

### 3.4 Data (jádro, základ 14 – logické odkazy, ne souřadnice)

```
room.coverings.divisions?: Record<plocha, SurfaceDivision>      // plocha = 'wallId:strana' | 'floor' | 'ceiling'
SurfaceDivision {
  dividers: Divider[]   // 'd1', 'd2'… trvalá id
  parts: DivisionPart[] // díly: { id: 'p1', typeId, cells: podpis[] }
}
Divider {
  id; dir: 'v' | 'h' | 'free'
  at:   svislá  → { from: 'start' | 'end' | 'opening:<id>:left|right|axis', d }
        vodorovná → { from: 'floor' | 'ceiling' | 'sill:<id>' | 'head:<id>', d }
        šikmá → dva body (každý se svislým a vodorovným odkazem jako výše)
  ends: [konec, konec]  // 'edge' | 'zone:<hranice>' | '<id čáry>' – kde čára končí
}
```

- **Buňky** spočítá jádro rozdělením plochy čarami a hranicemi zón (rovinný graf; algoritmus obcházení stěn
  už máme v kouzelné hůlce `region/wand.ts` – vyjmout do společné funkce, Rozhodl Code 5).
- **Podpis buňky** = které čáry a hranice ji ohraničují a z které strany (např. `d1+ d2- z1+`). Nezávisí na
  souřadnicích: prodloužení stěny, posun okna nebo čáry podpis nezmění, díl zůstane dílem.
- **Kresba, plochy, výkaz, 3D, rozpiska, spárořez** berou díly z jednoho výpočtu (`covering/surfaces.ts`
  rozšířené o díly) – nic se neukládá jako kresba (základ 4).

### 3.5 Vztah k dnešku, migrace, zpětná kompatibilita

- **Zóny zůstávají** (vodorovné pásy pro celou místnost – sokl, obklad do 2 100, malba; každá stěna může mít
  vlastní). Hranice zón jsou pro dělení „čáry zadarmo“: buňky se o ně dělí, díl přes ně sahat smí.
- **Plochy přes zóny (`wallRegions`) se převedou** (migrace 79 → 80, číslo se sjednotí po rebase): obdélník =
  až čtyři čáry omezené na obdélník + díl s jednou buňkou; pozdější plocha nahoře = dřívější díl přijde
  o překryté buňky. **Id dílu = id plochy (`p1`)** → klíče počátku `wallId:strana#p1` a klíče částí
  `#p1/p0` z rozhodnutí 36 platí dál beze změny. Kout sprchy v domě a scéna `deleni-steny` vypadají stejně
  (zlaté snímky kresby to ohlídají).
- **Příkazy `covering.addRegion / updateRegion / removeRegion` zůstanou** jako zkratky nad novým dělením
  (AI a starší recepty fungují); nové nástroje používají nové příkazy.
- **Rozhodnutí 36 platí:** každý díl má vlastní počátek a křížek; díl rozdělený otvorem má kusy `/p0`, `/p1`.

### 3.6 Příkazy pro AI (základ 6, 15) a dotazy

| Příkaz | Parametry | Co udělá |
|---|---|---|
| `covering.divide` | `roomId`, `surface`, `part` nebo bod `at`, `dir` (`v`/`h`/`free`), poloha (odkaz + `d`, nebo dva body), `extent: 'part' \| 'surface'` | čára přes díl (výchozí) nebo celou plochu; oba nové díly převezmou typ |
| `covering.divideGrid` | `roomId`, `surface`, `part`, `cols`, `rows`, `sizes?` | rozdělí díl na n × m (jako „Rozdělit buňky“) |
| `covering.mergeParts` | `roomId`, `surface`, `parts` / `cells`, `typeId?` | sloučí sousední díly (souvislé přes hranu, ne jen roh), typ prvního |
| `covering.moveDivider` | `dividerId`, nová poloha nebo `bind` | posun čáry, změna vazby (od začátku / konce / osy okna) |
| `covering.removeDivider` | `dividerId` | smaže čáru, sousední buňky se spojí |
| `covering.setPart` | `partId`, `typeId` | typ dílu (štětec, info box) |
| `covering.unmergePart` | `partId` | zruší dělení dílu (buňky zpět na typ zóny) |

Dotaz **`covering.division`** vrátí čáry s polohou, buňky a díly s obrysem, m², typem a sousedy (AI vidí, co
může sloučit). Krok ve scénáři AI: přesně příklad uživatele (2 × 2, tři do L obkladem, čtvrtý mozaika).
`covering.setOrigin` s `part` = počátek dílu (jako dnes s `region`).

### 3.7 Spárořez v mnohoúhelníku, kóty, výkres

- Spárořez dílu = rozložení dlaždic oříznuté obrysem dílu (mnohoúhelník s dírami; ořez už umíme u podlahy,
  `covering/polygon.ts`). Výchozí zarovnání = obálka dílu (rozhodnutí 36), křížek na křížení spár.
  Řezy u šikmé hrany se počítají jako řezané, úzké řezy podle dnešní meze.
- **Kreslí se jen hranice mezi různými díly** (a mezi dílem a zónou); čára uvnitř sloučeného dílu se nekreslí.
- Kóty generované: svislé čáry v řadě pod stěnou, vodorovné vpravo (jako dnes hrany ploch); šikmá čára –
  kóty obou konců a úhel textem.
- Rozpiska, výkaz ploch, 3D a výpis povrchových úprav berou díly jako dnes plochy.

## 4. Rozhodl Code (k potvrzení spolu s návrhem, vše nastavitelné)

1. Jeden model pro všechno: **čáry + díly ze sousedních buněk** (Revit Parts / úseky osnovy pláště); ukládají
   se čáry, ne mnohoúhelníky.
2. Mřížku polí (základ 18) nepoužít jako data – strom neumí L, šikmé čáry ani vazby na otvory; sdílí se jen
   ovládání a názvy. `divideGrid` je „mřížka“ pro povrchy.
3. Nová čára ve výchozím stavu dělí **jen vybraný díl** (zónu nebo plochu, kam kliknu); Shift = přes celou
   plochu. To je opak dnešního „Svislého dělení“ (celá výška) a odpovídá tomu, co uživatel hledal.
4. Sloučit jde jen díly souvislé přes hranu (ne jen rohem). Výsledek má typ a počátek **prvního vybraného**
   (Excel: obsah levé horní); ostatní počátky se zahodí.
5. Algoritmus rovinného grafu z kouzelné hůlky se vyjme do společné funkce (jeden mechanismus, základ 20).
6. Po smazání čáry, která dělí dva různé díly, vyhraje **větší díl** (typ i počátek); výsledek hlásí diff.
7. Příkazy zón (`splitZone`, `removeZone`, přepis zón stěny) přečíslují odkazy čar na hranice zón na jednom
   místě s testem (poučení z nálezu K5a-1 – odkazy na pořadí se tiše posunou).
8. Rozdělení stěny (`wall.split`) zkopíruje dělení na obě části jako dnes plochy; čáry mimo část se zahodí.
9. Šikmá čára jen pro rovinné líce (oblouková stěna: jen svislé a vodorovné, jako Revit Split Face nejde na
   oblouk vůbec).
10. Nástroj **Dělit** dostane ikonu a klávesu z tabulky kláves (test kolizí); „Svislé dělení“ a „Plocha“
    v liště se přejmenují / sloučí, lišta se zalamuje.
11. Ostění otvorů zůstávají navázaná na zóny (ne na díly), jako dnes.

## 5. Etapy

- **D1 – stěny, svislé a vodorovné, slučování:** data, buňky, díly, migrace ploch, příkazy a dotaz,
  spárořez v mnohoúhelníku, kresba hranic a kóty, výběr dílu, info box Rozdělit / n × m / Sloučit, pravé
  tlačítko; scéna `deleni-ploch` (příklad uživatele) a v domě; nápověda `sparorez.md` › Dělení ploch.
- **D2 – šikmé čáry a úpravy čar:** šikmá čára (podkroví, schodiště), tažení a vazba čar, přichycení na spáry,
  nástroj Dělit v liště s ikonou.
- **D3 – podlaha a strop** (jen se souhlasem, mění větu rozhodnutí 36): stejný nástroj v půdorysu a ve výkresu
  stropu, čáry vázané na líce stěn a otvory (dlažba sprchy jiná než místnost, pruh u vstupu).

## 6. Otázka pro uživatele – zodpovězeno

Mám dělení a slučování udělat i pro **podlahu a strop** (etapa D3)? Tím se mění vaše rozhodnutí 36 („podlaha
a strop se nedělí“); stěny (D1, D2) se udělají tak jako tak.

**Odpověď uživatele 2026-12-08: ano** – návrh schválen, podlaha a strop se dělí také (etapa D3). Rozhodnutí 36
v `STAV-povrchy.md` je podle toho upravené; data D1 už nesou klíče `floor` / `ceiling` (bez další migrace).

## 7. Akceptační list D2 a D3 (Code 2026-12-14, podle návrhu výše)

**D2 – šikmé čáry a úpravy čar** (scéna `?ukazka=deleni-sikme`; testy `division-free.test.ts`,
`free-divide.test.ts`, AI scénář `scenario-division.test.ts`):

1. Líc 3000 mm, šikmá čára v malbě z (0; 2300) do (3000; 2700) → dva díly; spodní lichoběžník
   3000 × (200 + 600) / 2 = 1,2 m², horní zbytek; součet = plocha zóny, obrys „polygon“.
2. Krátká šikmá čára (1000; 2400)–(2000; 2500) se protáhne k hranám dílu: (0; 2300)–(3000; 2600).
3. Plocha a spárořez dílu pod šikmou čarou jsou oříznuté šikmou hranou (m² lichoběžníku).
4. Klik na šikmou čáru ji vybere, Delete smaže (díly se spojí, větší vyhraje), Zpět ji vrátí.
5. Posun šikmé čáry (oba body / tah) nechá díly s id, změní m².
6. Svislá čára `from: opening:<id>:right` jde s pravým ostěním (okno širší o 500 → čára o 500); změna vazby
   jen `from` nechá čáru na místě.
7. Bod dělení se přichytí ke spáře celé dlaždice (popisek „spára“).
8. Šikmá čára na obloukové stěně se odmítne (Rozhodl Code 9).
9. Kreslení šikmé čáry: dva kliky, po prvním bodu číslo = délka, Tab úhel, Enter, Esc zruší, úhel po 15°.

**D3 – podlaha a strop:**

1. `covering.divide { surface: 'floor', dir: 'v', d: 1200, from: 'start' }` v místnosti 4000 × 3000 →
   díly 1,2 × 3 a 2,8 × 3 m².
2. `covering.setPart` dlažba sprchy → výkaz podlahy má dva řádky typů, součet = plocha podlahy.
3. Místnost tvaru L: díly oříznuté obrysem místnosti (díl mimo obrys nemá plochu).
4. Strop (`surface: 'ceiling'`) stejně – pás SDK podhledu u okna.
5. Hranice dílu podlahy se kreslí v půdorysu a ve výkresu obkladu (panel podlahy), díl má vlastní spárořez.
6. Pruh u vstupu: čára 600 mm od okraje obálky místnosti (start / end = levý / pravý, floor / ceiling =
   spodní / horní okraj v půdorysu).
7. Posun stěny místnosti: čára vázaná na protější okraj jde s ním, díly zůstanou.

### Rozhodl Code (D2, potvrzeno uživatelem 2026-12-14)

1. Buňky přes šikmé čáry: mřížka z poloh čar, konců úseček a průsečíků; šikmá čára políčko rozřízne na
   konvexní kusy (políčka už nejsou jen obdélníky). Rovinný graf z kouzelné hůlky nebyl potřeba.
2. Šikmá čára = přímka dvěma body s logickou vazbou (každý bod vodorovně k bližšímu konci líce, výška od
   podlahy); úsečku vymezí konce jako u svislé čáry. Strana `+` = nad čarou.
3. Tah šikmé čáry ji posune celou (oba body o stejný vektor); body jdou přepsat číslem v panelu výběru.
4. Vazba na otvor: svislá od levého / pravého ostění nebo osy, vodorovná od parapetu / nadpraží; `d` od
   otvoru smí být záporné. Smazaný otvor = čára zmizí (díly se spojí podle podpisů).
5. Při kreslení šikmé čáry drží Shift význam „přes celou plochu“ (jako u svislé), ne 0° / 90° – vodorovná
   a svislá mají vlastní směr na mezerníku.
6. Tah svislé / vodorovné čáry s číslem (služba tahu) zůstává na etapu RK4 standardu kreslení; přesné číslo
   jde v panelu výběru.
7. Rozdělení stěny (`wall.split`): body šikmé čáry se přepočtou na část (přímka zůstane na místě; celá pod
   podlahou části = čára tam zmizí); čára od otvoru se přenese beze změny vazby (otvor na druhé části chybí →
   čára tam zmizí). Bod šikmé čáry mimo líc se uloží jako průsečík téže přímky s okrajem (kontrola 14. 12.).

### Rozhodl Code (D3, potvrzeno uživatelem 2026-12-14)

1. Podlaha a strop = jeden úsek, jedna zóna; rozměry z obálky obrysu v rovině plochy (podlaha u = x, v = y,
   s proužky v otvorech dveří; strop zespodu v = −y jako ve výkresu obkladu). Díly se ořezávají obrysem.
2. Vazby jako u líce: svislá od levého / pravého okraje obálky (`start` / `end`), vodorovná od spodního /
   horního (`floor` / `ceiling`); u stropu je „spodní“ okraj severní (pohled zespodu).
3. Sokl zůstává podle obvodu místnosti (nese ho plocha podlahy bez dílu), díly ho nedělí.
4. V půdorysu se kreslí obrys dílů podlahy (pero pohledu místnosti); díly stropu jen ve výkresu obkladu.
5. Etapa D3 = jádro, příkazy, výkazy a kresba; nástroj myší v půdorysu a výběr dílu podlahy ve výkresu
   obkladu je další krok (D3b).
