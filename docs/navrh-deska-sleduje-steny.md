# Návrh: podlaha a strop sledují stěny (schváleno 2026-12-09)

Připomínka uživatele 2026-12-09: „Když mám místnost ze stěn a vytvořenou podlahu a strop a posunu stěny, tak se
tyto dvě desky nezmění. Potřebuji, aby měnily tvar podle stěn.“ Stav: **schváleno uživatelem 2026-12-09 s pravidlem dotyku (kap. 6)**; etapy spouští uživatel.

## 1. Co je dnes a proč se deska nezmění

Jádro vazbu obrysu desky **už má** (2026-11-27, `packages/core/src/slab/link.ts`, `STAV-archiv-2.md`):
deska nese `link` = místnost (`{ kind: 'room' }`, jen podlaha) nebo smyčka stěn (`{ kind: 'walls', boundary:
'face' | 'core' }`); po každém příkazu `followSlabs` obrys přepočítá. Ruční změna obrysu vazbu zamkne (`locked`).
Test jádra (posun pravé stěny o 1 m) ověřil: podlaha z místnosti i deska podle stěn se **přepočítají**.
Uživatelova deska se přesto nezmění – zkouškou příkazů (2026-12-09) jsou tři příčiny:

1. **Výchozí metoda nástroje Deska je Mnohoúhelník** (`apps/web/src/session/slab-defaults.ts`). Obrys
   obkreslený po lících stěn je ruční – vazba se vůbec neuloží. Metody Podle místnosti / Podle stěn jsou
   schované ve výběru metody a uživatel o nich nemusí vědět.
2. **Posun výběru, ve kterém je i deska, vazbu zamkne.** Výběr oknem kolem místnosti chytí stěny i podlahu
   a strop; `selection.move` pak desku posune jako celek (obrys se nedeformuje, jen přesune) a pravidlo
   „obrys změněn příkazem = ruční úprava“ vazbu zamkne. Od té chvíle deska nesleduje už nic. Zamčení je
   vidět jen v info boxu desky.
3. **Strop nejde navázat na místnost** – příkaz odmítne vše kromě podlahy (`slab.create` s `roomId`) a nástroj
   metodou Podle místnosti vždy vytvoří funkci `floor`, i když je vybraný typ ŽB strop.

Navíc: zámek je na celé desce – posun jednoho bodu odpojí i hrany, které uživatel neměnil.

## 2. Průzkum praxe

| Program | Jak deska vznikne | Co při posunu stěny | Ruční úprava / rozpad |
|---|---|---|---|
| **Revit** | Náčrt podlahy (Floor) – výchozí kreslicí nástroj **Vybrat stěny** (Pick Walls), volba „Prodloužit do stěny (k jádru)“ a odsazení; strop (Ceiling) i automaticky klikem do místnosti | Hrany z Pick Walls jdou se stěnou (podle praxe na fórech i při posunu stěn společně s podlahou). Praktici radí Pick Walls + odsazení místo zámků; častá chyba „podlaha nejde se stěnami“ = zapnutá volba Rozpojit (Disjoin) při přesunu | Každá čára náčrtu zvlášť: vybraná ze stěny drží vazbu, kreslená ručně je volná |
| **Archicad** | Deska kouzelnou hůlkou (Mezerník + klik) uvnitř stěn nebo zóny | **Nesleduje** – deska je pevný tvar, po změně se kreslí znovu hůlkou; jen automatické zóny umí „Aktualizovat zóny“, a to ručně | – (slabina, na kterou si uživatelé stěžují) |
| **Vectorworks** | Deska z vybraných stěn (Picked Walls) nebo vnitřní hranicí (Inner Boundary) | Hrana se **sama přepočítá** při posunu, změně tvaru, tloušťky i skladby stěny | **Hrany po jedné**: každá vázaná na stěnu, nebo ruční; přetvarování obrysu desku převede na ruční; ruční odpojení v Info paletě, deska zůstane na místě |
| **Allplan** | Podlahové plochy a podhledy jako součást místnosti | Jdou s místností | Nosné desky (stropy) vazbu nemají |

Zdroje: fóra Autodesk (Pick Walls, Disjoin), nápověda Archicadu „Updating Zones“ a fórum Graphisoft (hůlka),
nápověda Vectorworks „Automatically bounded and manual slab edges“, „Converting slab boundary associations“.

Závěr: standard pro náš program = **Revit + Vectorworks** (vazba po hranách, posun společně s deskou vazbu
nezruší, ruční úprava odpojí jen dotčené hrany). Archicad je tu vzor, jak to nedělat.
Uživatel to 2026-12-09 rozšířil: vazbu zakládá **dotyk** desky se stěnou (kap. 6, 3.2).

## 3. Návrh (schváleno 2026-12-09, viz kap. 6)

### 3.1 Vazba po hranách (základy 16, 23, 24)

- Deska ukládá ke **každé hraně** obrysu vztah (uložený objekt, ne shoda souřadnic – jako napojení stěn
  ATSTART / ATEND): `{ wallIds, reference, offset }` nebo „volná“ (pevné body), případně „odpojená“
  (volná se zámkem, viz 3.2 bod 6).
  - `reference`: vnitřní líc · hranice jádra (vnitřní / vnější) · osa · vnější líc; `offset` v mm
    (kladně ven ze stěny) pro hranu uvnitř tloušťky stěny mimo tyto čáry.
  - `wallIds`: obvykle jedna stěna; víc stěn za sebou na jedné přímce (rozdělená stěna, dvě stěny v řadě),
    když hrana leží na všech.
  - Oblouková stěna dá obloukovou hranu soustřednou se stěnou (dnešní `outlineFromWalls` to umí, základ 23).
- Rohy = průsečík sousedních hran (dnešní `corners`): vedle volné hrany se volný bod drží a navázaná hrana
  se k němu prodlouží / zkrátí po své stěně.
- Podlaha / strop **podle místnosti** zůstává vazba celé desky na místnost (obrys od líce k líci i s ostrovy
  a proužky pod dveřmi); funguje pro **každou funkci** desky. Hrany se počítají z místnosti, dotyk se u ní
  nepoužije.

### 3.2 Vazba vzniká dotykem (pravidlo uživatele 2026-12-09)

**Každá deska, která se dotýká stěny, se s ní pohybuje při změně rozměru** – podlaha, strop, podhled i nosná
deska, bez ohledu na metodu, kterou vznikla.

1. **Dotyk v půdorysu:** hrana desky je s osou stěny rovnoběžná (oblouk: soustředný), leží v pásu stěny
   – na líci, hranici jádra, ose nebo uvnitř tloušťky – s tolerancí a **překrývá se se stěnou po délce**.
   Dotyk jen v bodě (roh, konec stěny) vazbu nedělá.
2. **Dotyk svisle:** deska a stěna sousedí nebo se překrývají ve výšce: výškový rozsah desky (horní líc −
   tloušťka … horní líc) a stěny (spodek … vršek, i s vazbou na podlaží, základ 12) se překrývají nebo se
   dotýkají (spodek desky = vršek stěny, horní líc desky = spodek stěny). Platí i přes podlaží (stropní deska
   nad 1.NP leží na stěnách 1.NP a nese stěny 2.NP).
3. **Dotyk vazbu jen ZALOŽÍ** (základ 24 zůstává): uloží se hrana → stěna + reference + odsazení. Potom
   rozhoduje uložená vazba – posunutá stěna táhne hranu, i když se souřadnice už neshodují.
4. **Kdy se dotyk hledá:**
   - vytvoření desky (každou metodou, i ručně kreslený mnohoúhelník a obdélník);
   - úprava tvaru desky (bod, hrana, kóta, nový obrys) a posun samotné desky – vazby se určí znovu: hrana,
     která se stěny přestala dotýkat, se uvolní (s upozorněním v `notes`), nově dotčená se naváže;
   - nakreslení stěny nebo posun / změna stěny, po které se stěna nově dotkne **volné** hrany desky;
   - jednorázově **migrace** starších projektů (3.4) – tím se opraví i hlášený případ uživatele.
5. **Změna stěny** (posun, táhnutí konce, délka, tloušťka, skladba, referenční čára, oblouk) → navázané
   hrany se posunou, sousední hrany se znovu protnou a rohy se dopočítají. Platí i pro oblouk.
6. **Odpojení:** uživatel může hranu výslovně odpojit (`slab.setEdgeLink` s `wallId: null`, místní nabídka).
   Odpojená hrana je zamčená (základ 16) – dotyk ji znovu nenaváže, dokud ji uživatel nenaváže sám
   (Obnovit vazbu). Jiný zámek vazby není: úprava tvaru vazby jen přepočítá podle dotyku.
7. **Posun výběru se stěnami i deskou:** navázané hrany se samy neposouvají, jdou za stěnami (deska je
   „dítě“ stěn); volné hrany se posunou o vektor, jen když jsou ve výběru všechny stěny, na kterých deska
   visí (posun celé místnosti). Vazba zůstane.
8. **Smazání stěny** → její hrana se uvolní v poslední poloze, deska zůstane, upozornění v `notes`.
   **Rozdělení stěny** → hrana nese obě části (tvar stejný); když se pak části rozjedou, hrana se v místě
   styku rozdělí na dvě (nový roh). **Sloučení** → hrana nese sloučenou stěnu.
9. **Obrys nejde spočítat** (sousední hrany se po změně neprotnou, obrys se přetne nebo zmizí) → deska drží
   poslední platný obrys, hlásí „vazbu nejde spočítat“ (kontrola celistvosti) a vazbu nemaže.
10. **Otvory v desce** (`slab-opening`, schodiště, šachta) jsou samostatné prvky (základ 19) a dotyk se
    jich netýká; ostrovy místnosti se u vazby na místnost počítají jako dnes.
11. **Kopie** samotné desky: vazby se určí dotykem v novém místě (obvykle žádné). Kopie desky i se stěnami →
    vazba se přenese na nové stěny (v DS1b ověřit mapování id ve schránce).

### 3.3 Rozhraní

1. Nástroj Deska: metoda zůstává volbou tvaru (mnohoúhelník, obdélník, podle stěn, podle místnosti);
   vazbu dá dotyk vždy. **Podle místnosti** jde pro každou funkci, funkce se bere z typu (dnes se vnutí
   `floor`).
2. Podle stěn: Shift+klik na stěnu = celý uzavřený obvod (jako kouzelná hůlka); volba reference
   (vnitřní líc, jádro, osa, vnější líc) ve výchozím nastavení desky.
3. Vybraná deska ukazuje u navázaných hran malý znak vazby (řetízek), u odpojených přeškrtnutý; info box:
   „Navázáno 5 ze 6 hran“, Obnovit vazbu; místní nabídka hrany: Odpojit od stěny / Navázat na stěnu.

### 3.4 Kde se počítá, migrace, AI (základy 6, 9, 15)

- Jádro: `slab/contact.ts` (hledání dotyku hrany se stěnou, čisté funkce), `slab/edge-link.ts` (obrys
  z hran a vazeb), `slab/link.ts` řídí přepočet v `followSlabs` po každém příkazu (jeden krok Zpět spolu se
  změnou stěny). UI nic nepočítá.
- **Migrace** (`SCHEMA_VERSION`): u každé desky bez vazby na místnost se hrany navážou podle dotyku
  (3.2 body 1–2); dnešní `{ kind: 'walls' }` i zamčené vazby (`locked` z pravidla 2026-11-27, které
  uživatel zrušil) se převedou stejně. Zamčená vazba na místnost → vazba na místnost zmizí a hrany se
  navážou dotykem (zamčená podlaha mohla mít ruční tvar). **Migrace nemění tvar žádné desky**, jen ukládá
  vztahy.
- Příkazy: `slab.create` (beze změny parametrů, vazby dotykem; `roomId` pro všechny funkce),
  `slab.linkByContact { slabIds? }` (znovu najde dotyky, odpojené hrany nechá; bez `slabIds` = všechny
  desky podlaží), `slab.setEdgeLink { slabId, edge, wallId | null, reference?, offset? }`,
  `slab.restoreLink` (celá deska nebo jedna hrana), `slab.unlink`; `slab.linkRoom` / `slab.linkWalls`
  zůstávají (linkWalls = navázat zvolené stěny bez ohledu na toleranci).
- Dotaz `slab.edges { slabId }` (a pole `edges` v `slab.list` / `slab.get`): u každé hrany co sleduje
  (`wallIds`, `reference`, `offset`) nebo `free` / `detached`, stav `ok` / `cannotCompute`; dotaz
  `wall.slabs { wallId }` = které desky a hrany stěna táhne. AI tak pozná, proč deska nesleduje stěnu.
- Scénář AI (`core/src/ai/scenario*.test.ts`): místnost ze stěn → podlaha mnohoúhelníkem po lících a strop
  podle místnosti → změna délky a posun stěny → plochy desek = plocha místnosti; posun celé místnosti
  výběrem → vazby drží; odpojení hrany → posun stěny ji nechá.
- Nápověda „Deska sleduje stěny“ v `docs/napoveda/prvky/`, ukázka `?ukazka=deska-sleduje-steny`.

## 4. Etapy

Hlášená chyba se opraví až vazbou po hranách s dotykem a migrací – proto je to první etapa.

| Etapa | Obsah | Model / effort |
|---|---|---|
| **DS1a – hrany, dotyk, migrace (jádro)** | 3.1; 3.2 body 1–7 a 9 (dotyk při vytvoření a úpravě desky, přepočet po změně stěny i oblouku, odpojení se zámkem, posun výběru se stěnami); smazání / rozdělení / sloučení stěny (bod 8 bez rozdělení hrany); migrace; příkazy `slab.linkByContact`, `slab.setEdgeLink`, dotazy `slab.edges`, `wall.slabs`; scénář AI, scéna, nápověda. Tím je hlášený případ opravený. | **Opus 5.5, high** – změna dat a migrace |
| **DS1b – dotyk od stěny** | 3.2 bod 4 třetí odrážka (nová / posunutá stěna naváže volnou hranu), bod 8 rozdělení hrany při rozjetí částí, bod 11 kopie se stěnami, upozornění v `notes` | Sonnet 5.5, high – navazuje na hotový model |
| **DS2 – rozhraní** | 3.3 (Podle místnosti pro každou funkci, Shift+klik celý obvod, volba reference, znak vazby u hran, info box, místní nabídka hrany); e2e | Sonnet 5.5, high |

Mimo rozsah: vazba střechy na obrys budovy (stejný mechanismus, samostatný krok), vazba výšky desky
na podlaží (už je, základ 12).

## 5. Rozhodl Code (k potvrzení)

1. Vzor Revit + Vectorworks (vazba po hranách), ne Archicad (bez vazby).
2. **Tolerance dotyku v půdorysu 1 mm** (stejně jako přichytávání a sdílené rohy v modelu); rovnoběžnost do
   0,1°, oblouk soustředný do 1 mm. Hrana uvnitř tloušťky stěny mimo líc / jádro / osu se naváže na osu
   s odsazením.
3. **Překryv po délce aspoň 100 mm** (nebo celá hrana, je-li kratší); menší překryv = dotyk v bodě.
4. **Svislý dotyk** s tolerancí 1 mm; stačí sousedit (spodek desky = vršek stěny, horní líc = spodek
   stěny), stěny ze sousedního podlaží se počítají.
5. **Hrana se dotýká dvou stěn** (stejná přímka, různé stěny): když leží za sebou na jedné přímce, nese
   obě. Když se dotýká dvou stěn přes sebe (stěna 1.NP pod deskou a stěna 2.NP nad ní, nebo předstěna na
   stěně): přednost má čára přesně na líci / jádře / ose před polohou uvnitř tloušťky, pak větší překryv
   po délce, pak **stěna pod deskou** (deska na ní leží, Revit váže podlahu na nosné stěny), pak stěna
   stejného podlaží.
6. Hrana na stěně, která je kratší než hrana, se posouvá celá (i část za koncem stěny).
7. Úprava tvaru desky vazby jen znovu určí dotykem; jediný zámek je výslovné odpojení hrany.
8. Smazaná stěna → volná hrana v poslední poloze; nespočítatelný obrys → poslední platný obrys + hlášení.
9. Migrace nemění tvar desek, jen ukládá vztahy; zamčená vazba na místnost se mění na vazby dotykem.

## 6. Rozhodl uživatel (2026-12-09)

Doslova: „chci aby se kazda deska ktera se dotyka steny pohybovala spolu s ni pri zmene rozmeru“.

- Platí pro **každou funkci** desky: podlaha, strop, podhled i nosná deska (odpověď na původní otázku,
  co je „strop“ – obojí, podle dotyku).
- Vazba vzniká **dotykem** (3.2), ne jen volbou metody v nástroji; základ 24 zůstává – dotyk vztah jen
  založí.
- **Mění se rozhodnutí 2026-11-27** „posun vázané desky = ruční úprava → zámek“: posun ani úprava tvaru
  vazbu nezamykají, vazba se drží a určuje podle 3.2.
