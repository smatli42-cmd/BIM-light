# Návrh 2 – schodiště: stopa → kostra → díly, ovládané AI

Návrh k rozhodnutí uživatele (2026-12-06, Claude Code, Fable 5.2). **Nic se neprogramuje.** Nahrazuje směr
z `docs/navrh-schodiste-ai.md` (ten zůstává jako podklad). Podklady průzkumu se zdroji:
`docs/navrh-schodiste-ai-2-pruzkum.md` (A kresba podle ČSN, B konstrukce) a
`docs/navrh-schodiste-ai-2-pruzkum-programy-ai.md` (C jiné programy, D AI a geometrie);
**doplňky E1–E16 z rozboru Archicadu** (videa od uživatele): `docs/navrh-schodiste-ai-2-archicad.md`. Drží se rozhodnutí
prvky stavby 7 („schodiště = geometrie stupňů + vyměnitelná konstrukce“, dva způsoby: čárou a náčrtem) –
oba způsoby spojuje do jednoho modelu.

## Shrnutí

- **Pojetí jednou větou:** uživatel nakreslí **stopu** (kde jsou stupně a kde podesta), jádro z ní spočítá
  **kostru** (každý stupeň jako plochu s výškou) a AI na kostru nasadí **díly** ze stavebnice sedmi obecných
  dílů; cokoli z toho jde připíchnout a zamknout.
- **Uživatel zadá:** stopu v půdorysu (pár kliků, jako obrys desky), nástup a výstup, výšky z podlaží – a větu.
  Atypický tvar (první stupeň, profil schodnice) **nakreslí 2D čarou a ukáže na něj**, nepopisuje ho.
- **AI udělá:** přečte okolí, vybere a sestaví skladbu (nosná část, stupnice, podstupnice, podesta, podpory,
  zábradlí), nastaví výjimky jednotlivých stupňů a dílů, nechá jádro zkontrolovat ČSN, kolize a podchodnou
  výšku, opraví a ukáže obrázek. **Nikdy nepočítá souřadnice** – jen volí, připichuje a přepisuje.
- **Naprogramovat:** (1) stopu a kostru v jádře (obecné dělení stupňů mezi dvěma okraji), (2) stavebnici dílů
  místo čtyř pevných konstrukcí, (3) 15 nástrojů pro AI + malý MCP server (most mezi AI a jádrem) s obrázkem
  zpět, (4) kresbu půdorysu a řezu z kostry a dílů. Dnešní výpočty, kontroly, řez, 3D a IFC zůstávají.
- **První etapa (K0):** MCP server nad dnešním registrem a obrázek půdorysu / řezu zpět k AI – za jednu
  session jde zkoušet skutečné schodiště z Claude Code; nový model přijde v K1 a K2.

## 1. Co ukázal průzkum (podrobně a se zdroji v podkladech)

- **A – kresba podle ČSN.** Text kapitoly ČSN 01 3420 o schodištích a vzorové výkresy se našly (převzaté
  kopie ve skriptech, originál normy je placený). Dnešní kresba se od normy liší ve zlomu, čarách nad řezem,
  výstupní čáře, číslech i popisu ramen – tabulka v části 5.1.
- **B – konstrukce z praxe** (katalogy, evropská technická posouzení systémů, poptávkové formuláře českých
  truhlářů). Napříč konstrukcemi se opakuje totéž: nosný prvek **volený zvlášť pro vnitřní a vnější stranu**
  (zadlabaná / sedlová / zubová schodnice, stěnové kotvy, svorníky, táhla), stupnice s tloušťkou podle
  materiálu (dřevo 40–50, kámen 30, konzolový box ≥ 70), podstupnice ano / ne / poloviční (18–20), kotvení
  nahoře a dole jako samostatný díl, **hrubá a čistá geometrie zvlášť** (obklad a skladby podlah mění první
  a poslední stupeň). Zákazník všude zadává jen: výšku čistá–čistá podlaha, tloušťku stropu, otvor, tvar
  a směr, materiál, podstupnice, zábradlí. Vřetenové, půdní a roštové stupně jsou katalogové výrobky.
- **C – jiné programy.** Nutné jádro vstupu je všude stejné: výška, začátek a směr, **půdorysná stopa**,
  šířka, co je v každém zlomu, jedna volná veličina z trojice počet – výška – šířka stupně. Nejmenší
  „gramatika“ je řada *rameno → zlom → rameno*. Atyp drží programy třemi způsoby: náčrt hran (Revit –
  volný, ale nevratný a bez pravidel), volba metody zabíhání (Archicad – uživatel bojuje s řešičem), nebo
  úprava jednotlivého stupně nad vypočteným (StairDesigner, Chief Architect) – ten třetí chtějí uživatelé.
  Stížnosti: Revit – návrh „schodiště, které opravdu funguje“ má 260 hlasů, vadí začátek, konec a zábradlí;
  Archicad – „i jednoduché schodiště trvá hodiny“, devět sekcí nastavení symbolu; Vectorworks – projektanti
  chtějí klikat začátky a konce ramen, ne vyplňovat dialog.
- **D – AI a geometrie.** Souřadnice psané modelem dopadají jako náhodné rozmístění, záměr + výpočet strojem
  dvakrát lépe (Holodeck). Úspěšnost padá s počtem kroků. Kontrola musí být v odpovědi nástroje a pomáhají
  nejvýš 2–3 kola oprav. Nejlépe funguje měření z jádra **spolu** s obrázkem; počty z obrázku modely čtou
  špatně (0,40–0,55). Výrobci (Autodesk, Graphisoft) tvorbu prvků přes AI zatím nenabízejí; práce, kde by
  model prokazatelně navrhoval schodiště, se nenašla – bude potřeba vlastní sada zkušebních zadání.

## 2. Pojetí

### 2.1 Proč dnešní schodiště působí náhodně (můj rozbor kódu, k potvrzení)

1. **Uložená je jen čára a šířka.** Kde stupně začnou a skončí, rozhodne program: když nevyjdou, „prodlouží
   se poslední rameno“ (STAV-schodiště 13), podesta v rohu je vždy čtverec šířky ramene, počet stupňů v rameni
   plyne z délky úseku. Uživatel řekl, kudy schodiště vede, ale ne **kde co je** – a to nemá jak říct.
2. **Konstrukce je výběr ze čtyř druhů** (`slab / carriage / cantilever / stringers`) s asi dvanácti čísly.
   Co ve výčtu není (jedna stěnová schodnice + konzolky, jiný první stupeň, podstupnice jen dole), nejde.
3. Revit a Archicad řeší totéž stovkami parametrů a režimem náčrtu, kde se ztratí automatika – to je
   ta pracnost, kterou uživatel nechce (průzkum C).

Z toho dvě zásady návrhu: **(a) stopa je pevná, přizpůsobuje se dělení** – nic se samo neposouvá, když
něco nevyjde, kontrola řekne o kolik a nabídne opravy; **(b) místo výčtu konstrukcí stavebnice** obecných
dílů, které se skládají.

### 2.2 Tři vrstvy

| Vrstva | Co to je | Kdo ji tvoří | Ukládá se? |
|---|---|---|---|
| **Záměr** | stopa (zóny), výšky, pravidla dělení, skladba dílů, špendlíky a výjimky | uživatel rukou, AI příkazy | **ano** – jediná uložená data |
| **Kostra** | stupně a podesty: půdorysný obrys, výška, přední hrana, šířka b na výstupní čáře; výstupní čára; okrajové čáry se sklonem | **jádro** (deterministicky) | ne (základ 4) |
| **Díly** | tělesa: stupnice, podstupnice, deska, schodnice, rám podesty, sloupky… s materiálem, třídou IFC a klíčem (`tread:7`, `stringer:left`) | **jádro** podle skladby | ne; uloží se jen výjimka dílu se zámkem (základ 16) |

Kostra je **čistá geometrie** (hotové povrchy, po kterých se chodí) a na konstrukci nezávisí: stejné stupně
unese ŽB deska i ocelová schodnice; hrubou geometrii (beton pod obkladem, jiný první a poslední hrubý stupeň
kvůli skladbám podlah) z ní odvodí díly. **Kontrola ČSN, půdorysná značka, podchodná výška a otvor ve stropě
se počítají jen z kostry** – proto fungují pro libovolný tvar a libovolnou skladbu. Řez, 3D, výkaz a IFC se počítají z dílů.

### 2.3 Co zadává uživatel rukou – stopa ze zón

**Stopa** = uspořádaná řada **zón** od nástupu k výstupu:

- **zóna stupňů (rameno)** má **levý a pravý okraj** (lomená čára, úsek může být oblouk – základ 23).
  Spojnice začátků okrajů je první hrana, spojnice konců poslední. Rovnoběžné okraje = přímé rameno; okraje,
  které zahýbají = **zabíhavé stupně**; soustředné oblouky = **točité**, vnitřní poloměr 0 = **vřetenové**;
  rozbíhavé okraje = rameno, které se rozšiřuje. „Zabíhavé“ tedy není zvláštní druh, jen tvar okrajů;
- **zóna podesty** je mnohoúhelník; výchozí „sama“ = plocha mezi koncem jednoho a začátkem dalšího ramene.

Kreslení (jeden nástroj; vzor: skládání ramen v Revitu a Chief Architectu a přání projektantů z fóra
Vectorworks „klikat začátky a konce ramen“ – průzkum C):
klik první hrana (dva body, nebo bod + šířka číslem) → tah ve směru výstupu, tracker ukazuje „7 stupňů ×
280, zbývá 9“ a konec se chytá na celé stupně → klik = konec ramene → další rameno začne kdekoli, podesta se
doplní sama (nebo se nakreslí jako mnohoúhelník) → konec, když zbývá 0. Hotové okraje jdou táhnout po bodech
jako obrys desky. Dnešní „čára + šířka“ a předvolby tvaru zůstanou jako **rychlé vytvoření stopy**.

**Co přesně jsou „základní rozměry“ – tři možnosti, prosím vybrat:**

| | Uživatel zadá | Program / AI doplní | Pro | Proti |
|---|---|---|---|---|
| **A – prostor** | obrys prostoru (místnost, otvor ve stropě), bod nástupu, hrana výstupu | 3–5 variant stopy (přímé, L, U, se zabíhavými) s čísly n × h × b; uživatel jednu vybere | nejméně práce | o tvaru rozhoduje program; atyp nevznikne |
| **B – zóny** (doporučuji) | zóny stupňů a podest, jak výše | dělení stupňů, výšky podest, vše ostatní | uživatel určí, **kde co je**; unese atyp; pár kliků | o něco víc kliků než A |
| **C – čára + šířka** (dnešek) | lomená čára a šířka | zóny, podesty, dělení | nejrychlejší u běžného tvaru | to, co uživatel odmítl jako náhodné |

Navrhuji **B jako jediný uložený tvar**; A a C jsou jen dvě cesty, jak stopu B vyrobit (A přes dotaz
`stair.propose`, C přes předvolbu). Kdo chce, začne A nebo C a zóny pak doladí.

**Ukázat místo popsat.** Tvar, který nejde říct větou, uživatel nakreslí nástroji 2D kresby (půdorys prvního
stupně, boční pohled na schodnici, profil hrany stupnice), vybere ho a napíše „první stupeň podle této
křivky“. AI si výběr přečte dotazem `input.shapes` a tvar předá dílu odkazem – sama ho nepřekresluje.

**Špendlíky** (to, co dnes chybí): počet stupňů ramene, výška podesty („mezipodesta na +1,500 kvůli oknu“),
poloha jedné hrany stupně, šířka b. Co má špendlík, dělení nemění; co nemá, dopočítá.

### 2.4 Dělení stupňů – pravidla jádra

1. H z vazby na podlaží (čistá podlaha → čistá podlaha, základ 12); n = nejmenší počet s h ≤ mez (nebo
   špendlík); h = H / n přesně.
2. Stupně se mezi zóny rozdělí podle délek výstupních čar tak, aby b vyšlo ve všech ramenech co nejstejněji.
   **b = délka zóny / počet stupnic** – stupně zónu vyplní přesně. Vyjde-li 2h + b mimo mez nebo se b ramen
   liší, je to nález kontroly s návrhem („rameno 2 zkrátit o 35 mm, nebo o stupeň méně“), ne tichý posun.
3. Výstupní čára zóny podle ČSN 73 4130 (v ose přímého ramene, u zakřiveného v normové vzdálenosti od okraje);
   hrany stupňů jdou přes její dělicí body od levého okraje k pravému: v rovné části kolmo, v ohybu vyrovnané
   tak, aby nejužší místo splnilo mez (dnešní `winders.ts`, zobecněný ze „čáry se šířkou“
   na dva okraje).
4. Jediná volba napojení nahoře: výstupní stupeň **v úrovni podlahy**, nebo **o stupeň níž** (dřevěná
   schodiště). Přepínače „začít / končit podstupnicí“ a výběr matematické metody vyrovnání – na které si
   uživatelé Revitu a Archicadu stěžují (průzkum C) – se nezavádějí: metodu volí jádro, výsledek se ladí
   špendlíkem hrany (vzor StairDesigner: „tyhle stupně jsou pevné, mezi nimi se zabíhá“).
5. Počet stupňů se nabízí jako **seznam přípustných** („16 × 171,9 · 17 × 161,8“ – vzor StairBox), ne jako
   volné číslo, které pak neprojde kontrolou.

### 2.5 Co dělá AI a co jádro

| Úkol | Kdo | Poznámka |
|---|---|---|
| Kde jsou stupně a podesty | **uživatel** (stopa), AI jen na požádání (varianta A) | geometrii z textu modely odhadují špatně (průzkum D) |
| Počet, výška, šířka stupňů, zabíhání, výšky podest | **jádro** | AI mění jen pravidla a špendlíky |
| Výklad věty → skladba dílů, materiály, rozměry | **AI** | hodnoty bere z knihovny skladeb (data se zdrojem z praxe), ne z hlavy |
| Tělesa dílů, průniky, zkrácení stupnic ke schodnici | **jádro** | AI nezapisuje žádný vrchol tělesa |
| ČSN, podchodná a průchodná výška, kolize, první a poslední stupeň s podlahami | **jádro** → nálezy s hotovými návrhy oprav | AI z návrhů vybírá, nevymýšlí je |
| Výběr opravy, výjimky, dotaz na uživatele při nejasnosti | **AI** | jedna otázka, ne výslech |
| Atypický tvar | **uživatel kresbou**, AI ho přiřadí | „ukázat místo popsat“ |
| Půdorys, řez, 3D, výkaz, IFC | **jádro** | AI dostane obrázek ke kontrole |

Bez AI zůstává program úplný: skladba je uložený typ, každý nástroj AI je příkaz registru, který jde
zavolat i z info boxu (základ 6, 15).

### 2.6 Datový model (náčrt, ne konečný zápis)

```ts
interface Stair {                       // uložený záměr
  footprint: Zone[];                    // odspodu nahoru
  height: HeightBinding;                // dnešní vazba na podlaží
  division: {                           // pravidla dělení
    risers: number | 'auto'; going: number | 'fit';
    top: 'flush' | 'below';             // výstupní stupeň v úrovni podlahy / o stupeň níž
    walkline: 'norm' | { from: 'left' | 'right' | 'axis'; offset: number };
  };
  assemblyId: Id;                       // skladba = typ schodiště (základ 21)
  steps: Record<string, StepOverride>;  // 'step:1' → výjimka stupně se zámkem
  parts: Record<string, PartOverride>;  // 'stringer:left' → výjimka dílu se zámkem
  extra: ExtraPart[];                   // přidané díly ukotvené ke kostře
}
type Zone =
  | { kind: 'flight'; left: Curve; right: Curve; risers?: number }
  | { kind: 'landing'; outline: Polygon | 'auto'; level?: number };
interface StepOverride {                // vše volitelné
  riserLine?: [Vec2, Vec2];             // připíchnutá hrana
  outline?: ShapeEdit[] | ShapeRef;     // rozšířit vlevo o 300, zaoblit R150 … nebo nakreslený tvar
  level?: number;                       // zaměřené stávající schodiště
}
interface Assembly { name: string; mark: string; rulesId: Id; parts: PartSpec[]; }
type PartSpec = { id: string; kind: PartKind; where?: Scope; material: Id | null } & PartParams;
type Scope = { zones?: number[]; steps?: [number, number]; landings?: boolean };  // „jen spodní rameno“
```

Tvary se zadávají jen **2D a v místních souřadnicích dílu** (podél hrany stupně / ve směru výstupu / nahoru),
polohy **kotvou na kostře** („pod stupněm 5, 50 % šířky“, „vnější roh podesty 1“) – díl proto přežije
přepočet a AI se nemá kde splést o podlaží nebo o zrcadlení.

### 2.7 Stavebnice – sedm obecných dílů

| Díl | Co pokrývá | Hlavní proměnné |
|---|---|---|
| **plát na stupni** `tread` | stupnice, nášlap obkladu, rošt, plechová vana, pochozí vrstva podesty | tloušťka (i „plný blok“ = h), přesah vpřed, přesah / odsazení do stran, mezera vzadu, hrana (ostrá / zaoblená / zkosená / nakreslený profil) |
| **čelo stupně** `riser` | podstupnice, obklad čela, lišta „dětská pojistka“ | tloušťka, výška plná / částečná, sklon (šikmá podstupnice), před / pod stupnicí |
| **těleso pod stupni** `body` | ŽB deska, lomenice, plné stupně, schody na terénu | pruh šířky (celá / od–do), vršek po stupních snížený o tloušťku obkladu, spodek: rovnoběžně se sklonem (tloušťka) / po stupních (lomenice) / vodorovně na úroveň; podesta deskou |
| **pás po čáře** `stringer` | schodnice boční, stěnová, středová, dvojice; sokl – **každá strana zvlášť** (praxe: u stěny zubová, vně rovná) | vodicí čára (levý / pravý okraj / výstupní čára / odsazení, počet), průřez (plech t × v, nebo profil z typů trámů), vršek: nad čárou nosů o x / pod stupnicemi; spodek: rovný / zubový; pokračuje pod podestou ano / ne; uložení stupňů: zadlabané / nasedlané / na konzolkách |
| **prut** `member` | sloupek, vřeteno, táhlo ze stropu, konzolka pod stupněm, svorník, kotva do stěny, kotvení na čelo stropu, patka | pravidlo („pod každým stupněm“, „v rozích podesty“, „ve středu oblouku“) nebo kotva; profil; odkud – kam (kostra / úroveň / terén / strop) |
| **rám podesty** `frame` | ocelový rám, dřevěná trámková podesta | profil obvodu, rozteč výztuh, uložení (sloupky, do stěny) |
| **volný díl** `free` | co stavebnice nemá: ozdobný sloupek, tvarovaný blok | nakreslený 2D profil + vysunutí, kotva na kostře |

Zábradlí zůstává samostatný prvek s trasou po okraji kostry (hotové, S3). **Knihovna skladeb** (data, ne kód)
dá pojmenované výchozí sestavy s hodnotami z praxe a zdrojem: ŽB deska s obkladem, dřevěné schodnicové
zadlabané, dřevěné sedlové, ocelové bočnice + dřevo, ocelová středová zubová + dřevo, konzolové, lomenice,
vřetenové, venkovní blokové. Dnešní čtyři konstrukce se na ně převedou migrací.

### 2.8 Osm schodišť v jednom modelu

| Schodiště | Stopa | Skladba | Výjimky |
|---|---|---|---|
| Přímé ŽB s dlažbou | 1 zóna, rovnoběžné okraje | `body` (sklon, 150) + `tread` dlažba 10 + `riser` 10 + sokl (`stringer` 10 × 70 u stěny) | – |
| L se zabíhavými, dřevěné | 1 zóna, okraje zahýbají o 90° | 2 × `stringer` dřevo 45 × 300 nad nosy, zadlabané + `tread` 40 + `riser` 18 + `member` sloupek ve vnitřním rohu | špendlík: hrana stupně do rohu |
| U s mezipodestou, ocelové | zóna + podesta + zóna | 2 × `stringer` plech 10 × 250 i pod podestou + `tread` + `frame` | výška podesty špendlíkem |
| Točité (volné zrcadlo) | 1 zóna, okraje = soustředné oblouky | `body` se sklonem, nebo 2 × `stringer` po obloucích | – |
| Vřetenové | 1 zóna, vnitřní poloměr = vřeteno | `member` vřeteno ve středu + `tread` klínové + `member` distanční pod stupni | poslední stupeň = podestový (obrys výjimkou) |
| Konzolové | 1 zóna u stěny | `tread` ≥ 70 + `member` kotva do stěny pod každým stupněm (vazba na stěnu jako dnes) | – |
| Atyp: rozšířený zaoblený nástupní stupeň | běžná zóna | běžná skladba | `step:1` obrys: rozšířit + zaoblit, nebo nakreslený tvar; `tread:1` jiný materiál |
| Venkovní na terén | zóny, výška mezi dvěma úrovněmi terénu (pevná) | `tread` plný blok, nebo `body` se spodkem vodorovně + obklad | – |

Dál unese: lomenici (`body` spodek po stupních), zavěšené (`member` táhla ke stropu), žebříkové a mlynářské
(strmá zóna, sada pravidel pro pomocná schodiště), zaměřené stávající (výška u každého stupně), rampu (zóna
bez stupňů).

**Meze (poctivě):** plochy dvojí křivosti jen po ploškách (hladký podhled točitého ŽB, zakružovaná schodnice
a madlo); **rozdvojené schodiště** (rameno se dělí na dvě) jako dvě až tři schodiště se společnou podestou –
stopa je řada, ne strom; schody se střídavými stupni jen výjimkami stupňů (pracné, bez předvolby); půdní
skládací schody jsou výrobek s otvorem, ne tento model; terén jako plocha v modelu zatím není; výrobní
detail (spoje, šrouby, CNC) se nemodeluje – dělá ho výrobce po zaměření.

### 2.9 Co zůstane z dnešního kódu (`packages/core/src/stair/`, 42 souborů, ~4400 řádků)

| Část | Osud |
|---|---|
| `calc`, `checks`, `headroom`, sady pravidel, `opening` / `follow` (otvor ve stropě) | **zůstává**, vstupem bude kostra místo `StairLayout` |
| `walk`, `winders`, `layout`, `layout-units`, `path` | **zobecní se**: ze „čáry se šířkou“ na dva okraje; dnešní výpočet zůstane jako předvolba „stopa z čáry“ |
| `Stair.points / lineAt / width / corners / landingDepth` | **nahradí** `footprint` + `division`; migrace je výpočet (stopa z čáry), nic se neztratí |
| `StairType.structure / treads / stringers / landing`, `Stair.supports / startFooting / wallId` | **nahradí** `Assembly.parts` (migrace čtyř konstrukcí, sloupky a patky → `member`) |
| `solids*`, `section`, `plan-*`, `draw*` | tělesa přepsat na generátory dílů (konvexní tělesa zůstávají, řez a 3D se nemění); půdorys z kostry |
| Příkazy `stair.*`, `stairType.*` (12), `stair.list`, `stair.solve` | nahradí sada z části 3; staré názvy zůstanou jako zkratky, dokud je používá UI |
| Zábradlí `railing/` | beze změny (trasa po okraji kostry) |
| UI nástroj a info box (`apps/web/src/ui/stair/`) | nástroj Stopa; info box: Dělení, Skladba (seznam dílů), Kontrola |

## 3. Nástroje pro AI

Stejné pro MCP zvenku i pro pozdější okno v aplikaci; každý je příkaz nebo dotaz registru (základ 6, 15).
AI dostane jen tuto sadu (~15 nástrojů), ne celý registr (448).
*Rozšířeno 2026-12-09 na pokyn uživatele: k sadě přibyl obecný přístup k celému registru `command.find` /
`command.run` (stěny, desky, podlaží… – AI je předtím obcházela přepsáním souboru .bim). Sada schodiště zůstává,
opravy ze `stair.check` dál jen z ní. Stav v `STAV-ai.md`.*

| Nástroj | Parametry (hlavní) | Vrací / dělá |
|---|---|---|
| `stair.context` (dotaz) | `storeyId`, `region` nebo `stairId` | úrovně čistých podlah a skladby, stěny a jejich líce v okolí, desky a otvory nad, spodní líc stropu / střechy, dveře a okna v dosahu, obrys místnosti |
| `input.shapes` (dotaz) | – | co má uživatel vybráno a nakresleno 2D kresbou (id, druh, body) – „ukázat místo popsat“ |
| `stair.propose` (dotaz) | `space`, `start`, `end`, `height`, `prefer` | 3–5 variant stopy s n × h × b a nálezy; nic nezapisuje |
| `stairAssembly.library` (dotaz) | `filter` | knihovna skladeb, schéma sedmi dílů, obvyklé hodnoty se zdrojem |
| `stair.get` (dotaz) | `stairId`, `detail`: přehled / stupně / díly | záměr, kostra (stupně: číslo, výška, b, nejužší místo), díly (klíč, druh, materiál, rozměry, zámek) |
| `stair.check` (dotaz) | `stairId` | jen nálezy: pravidlo, kde, naměřeno × mez, zdroj, **opravy jako hotová volání** (`{tool, args, účinek}`) |
| `drawing.render` (dotaz) | `stairId` / pohled, `kind`: půdorys / řez / pohled / axonometrie | obrázek s čísly stupňů a hlavními kótami |
| `stair.create` | `footprint` nebo `fromLine` nebo `fromVariant`, `height`, `assembly` | nové schodiště |
| `stair.setFootprint` | `stairId`, `zones` nebo úprava jedné zóny | změna stopy |
| `stair.setDivision` | počet stupňů celkem / v rameni, b, výšky podest, výstupní čára, napojení nahoře | **„rozděl stupně“** – pravidla a špendlíky |
| `stair.setStep` | `step`, posun nebo hrana, úpravy obrysu nebo `shapeId`, výška, zámek | výjimka jednoho stupně |
| `stair.setAssembly` | `stairId` nebo typ, `from` (knihovna) + změny, nebo celý seznam dílů | **„nasaď konstrukci“** |
| `stair.setPart` | klíč dílu, parametry, `shapeId`, skrýt, zámek | výjimka jednoho dílu |
| `stair.addPart` | `member` / `free`, kotvy, profil | díl navíc (sloupek, táhlo, blok) |
| `ai.batch` | `begin` / `commit` / `rollback`, název | dávka = náhled a **jeden krok Zpět** (`mark` / `squash` už jádro umí) |

Zábradlí dál dělá hotový `railing.createOnStair`.

**Tři úrovně** a proč právě ony:

1. **Záměr** (`setFootprint`, `setDivision`, `setAssembly`) – deklarace; 90 % práce. AI řekne *co*, jádro
   spočítá *kde*. Tady AI chybu v geometrii udělat nemůže.
2. **Výjimka** (`setStep`, `setPart`) – jeden stupeň nebo díl, adresovaný klíčem, hodnoty místní a 2D. Atyp.
3. **Díl navíc** (`addPart`) – ukotvený ke kostře. Poslední možnost, když stavebnice nestačí.

Úroveň „zapiš těleso souřadnicemi“ **záměrně chybí**: je to přesně to, co modelům nejde (průzkum D), a díl
bez vazby na kostru by se při první změně výšky podlaží rozpadl. Opačný extrém – jediný nástroj „udělej
schodiště“ s padesáti parametry – by zase neunesl atyp a AI by neměla jak opravit jednu věc.

**Zásady odpovědí** (průzkum D): každý zápis vrací stručný rozdíl a **nálezy kontroly – co přibylo a co
zmizelo** (dobrovolnou kontrolu modely vynechávají; oprava často rozbije něco jiného); chyba říká, co je
špatně a jakou hodnotu zkusit; směry a strany jsou výčty (vlevo / vpravo ve směru výstupu), ne úhly
a znaménka; výpisy mají úroveň podrobnosti; každý příkaz jde pustit nanečisto (`dryRun`); popis nástroje
nese 2–3 příklady volání. **Nejvýš tři kola oprav**, pak AI předá stav uživateli – další kola podle měření
nepomáhají. Požadavek uživatele smí AI povolit jen výslovně a ohlásí to („b 262 místo 280“). Obrázek je druhá
kontrola: první jsou čísla z `stair.check`, protože počty a milimetry modely z obrázku čtou nespolehlivě,
zato špatný tvar poznají jen z něj.

## 4. Ukázky

**U1 – přímé ŽB mezi stěnami.** Ruka: jedna zóna mezi dvěma stěnami, 1.NP → 2.NP. Věta: „železobeton,
keramická dlažba, sokl“. → `stair.context` (stěny, strop 250, podlahy 120 / 150) → `stairAssembly.library`
→ `ai.batch begin` → `stair.setAssembly {from: 'zb-deska-obklad', změny: dlažba 10 + lepidlo 5, sokl 70}` →
vrací nález „první stupeň betonu vyšší o 135, poslední nižší – skladby podlah“ jako informaci (jádro už
započítalo) a nález „podchodná výška pod stropem 1 870 < 2 100 u stupňů 1–4“ s opravou „otvor ve stropě
prodloužit o 620“ → AI opravu zavolá → `stair.check` bez nálezů → `drawing.render` půdorys + řez → `commit`.

**U2 – do L se zabíhavými, dřevěné, v rodinném domě.** Ruka: zóna ve tvaru L podél dvou stěn (6 kliků),
nástup, výstup. Věta: „dubové schodnicové se zadlabanými stupni, s podstupnicemi, zábradlí na volné straně“.
→ `context` → `setAssembly {from: 'drevene-zadlabane', dub}` → nález „nejužší zabíhavý stupeň 112 < 130“
s opravami (a) vyrovnat přes 9 stupňů místo 7, (b) výstupní čáru blíž k vnitřnímu okraji, (c) o stupeň méně
(h 178) → AI zvolí (a) přes `setDivision`, kontrola čistá → `railing.createOnStair {side: vnitřní}` →
obrázek → `commit`. Schodnice u stěny jde po stěně, vnitřní končí ve sloupku v rohu (`member` ze skladby).

**U3 – venkovní ocelové do L na balkon** (cílový vzor uživatele, katalog 9b). Ruka: zóna kolmo k fasádě,
podesta v rohu, zóna podél fasády; vršek = balkon; nástup na terén −0,450. Věta: „středová zubová schodnice
z plechu 15, dubové stupnice 50 bez podstupnic s přesahem do stran, podesta ocelový rám s dubem, jeden sloupek
ve vnějším rohu podesty na patce, nástup na betonovém bloku, zábradlí s vodorovnými lanky vně“. →
`setAssembly {parts: [stringer {čára: výstupní, plech 15 × 200, vršek pod stupnicemi, spodek zubový},
tread {50, přesah 30, do stran celá šířka}, frame {jekl 100/50}, member {vnější roh podesty 1, jekl 100/100,
dolů na terén, patka}, member {patka pod nástupem}]}` → `check` (sloupek pod rámem ano; 2h + b; hloubka
podesty) → zábradlí po okraji a hraně balkonu → obrázky → `commit`.

**U4 – atypický nástupní stupeň.** Ruka: v hotovém schodišti U2 nakreslí 2D křivkou půdorys prvního stupně
(rozšířený do místnosti, zaoblený) a vybere ji. Věta: „první stupeň podle této křivky, z kamene 40“. →
`input.shapes` → `stair.setStep {step: 1, shapeId, lock}` → `stair.setPart {tread:1, materiál, tloušťka 40}`
→ `check` (šířka b na výstupní čáře beze změny; hrana schodnice končí u stupně 2 – nález s volbou „schodnici
zkrátit / sloupek posunout“) → obrázek → `commit`.

**U5 – úprava hotového promptem.** Věta: „mezipodestu dej na +1,575 a na spodním rameni vynech podstupnice“.
→ `stair.get` → `stair.setDivision {landingLevels: {1: 1575}}` → jádro přerozdělí stupně 9 + 8 → 10 + 7,
vrátí nález „rameno 1 je o 280 delší než zóna“ s opravami (prodloužit zónu k nástupu / b 262 v rameni 1) →
AI se **zeptá uživatele** (mění půdorys) → po odpovědi `setFootprint` → `setAssembly {změna: riser.where =
zóna 2}` → `check` → obrázek → `commit`. Jeden krok Zpět vrátí vše.

## 5. Kresba a kontroly z nového modelu

### 5.1 Pravidla kresby podle ČSN 01 3420 × co dnes BIM-light kreslí

Text kapitoly o schodištích se podařilo najít ve dvou převzatých kopiích, které se shodují doslova, a ověřit
na vzorových výkresech (zdroje a obrázky: průzkum A). Rozdílů proti dnešní kresbě je víc, než se čekalo:

| Prvek | Pravidlo | Dnes | Změna |
|---|---|---|---|
| Rovina řezu | u schodiště přes celé podlaží „přibližně ve 2/3 výšky“ podlaží, řeže výstupní rameno; vyrovnávací schodiště (nepřekoná podlaží) celé v pohledu, bez zlomu | rovina řezu pohledu nebo číslo v typu | výchozí 2/3 výšky; vyrovnávací bez zlomu |
| Zlom | **jedna tenká plná čára se zlomem**, přes rameno pod 30° k hranám stupňů; u zakřiveného vede od vřetene ven a protíná hrany stupňů | dvojitá šikmá čára (zvyk Archicadu) | výchozí čára se zlomem; dvojitá jen jako volba stylu |
| Pod řezem | obrys ramen, hrany stupňů, viditelné schodnice, schematické zábradlí – tlustá plná; uložení stupňů a zakryté schodnice – tlustá čárkovaná | odpovídá | – |
| Nad řezem | viditelné hrany ramene, podesty a schodnic – **tlustá čerchovaná**; zakryté hrany stupňů – **čerchovaná se dvěma tečkami**; zábradlí se nekreslí | vše čárkovaně (i podle rozhodnutí 7) | **k rozhodnutí uživatele:** norma × dosavadní „čárkovaně“ |
| Rameno z nižšího podlaží | viditelné části tlustou plnou; kde se kryje s čarou nad řezem, vyhrává plná | v podlaží nad celé schodiště plně | doplnit souběh dvou schodišť nad sebou |
| Výstupní čára | tenká plná, **každé rameno zvlášť**: kroužek na hraně nástupního stupně, šipka na hraně výstupního; v ose přímého ramene, u zakřiveného od **vnějšího** okraje 300 / 400 / B/3 / B/2 podle šířky; půlkroužek, když se hrana podesty kryje s nástupní hranou pod ní | jedna čára přes celé schodiště, za zlomem čárkovaně | po ramenech, plná i nad řezem |
| Čísla stupňů | jen **první a poslední stupeň každého ramene**, číslováno průběžně od nejnižšího podlaží domu | všechny stupně, od 1 v každém schodišti | první / poslední; návaznost schodišť nad sebou |
| Popis ramene | **n × h × b u každého ramene** („8x167x290“; jiný výstupní stupeň „+167x240“), v půdorysu nad výstupní čarou, v řezu podél sklonu | jeden popis „16 × 172,5/280“ u prvního ramene | po ramenech, tvar podle normy; pořadí jako volba stylu (v praxi i n × b × h) |
| Kóty v půdorysu | délka a šířka ramen, podest, zrcadla, prostoru; výškové kóty podest | žádné samy | etapa K5 |
| Řez | vede se nástupním ramenem; řezané velmi tlustě se šrafou, pohled tlustě, zakryté čárkovaně; točité vždy v pohledu; výškové kóty všech podest (čistá i hrubá), světlé výšky, popis ramen | řez a šrafy ano, kóty a popis ne | etapa K5 |

Hodnoty ČSN 73 4130 pro sady pravidel (dnes „k ověření“) má průzkum A s čísly článků z technického
standardu ČKAIT: 2h + b = 630 (600–650), 3–18 výšek v rameni, kosý stupeň ≥ 130, šířky 900 / 1100,
podchodná 1500 + 750 / cos α (min. 2100). Poloha výstupní čáry „od vnějšího okraje“ odpovídá dnešnímu kódu.

### 5.2 Jak se kresba a kontroly odvodí pro libovolný tvar

- **Půdorys se kreslí jen z kostry** – ta má u každého stupně přední hranu, obrys a výšku. Stupeň pod rovinou
  řezu = plně; čára zlomu leží tam, kde výšky stupňů projdou rovinou řezu (30° k hranám, u oblouku od
  vnitřního okraje ven); stupně nad ní = čára „nad řezem“. Výstupní čára, kroužek a šipka jsou výstupní čára
  kostry po zónách; čísla a popis jsou první / poslední stupeň zóny a její n, h, b. Nic z toho nezávisí na tom,
  zda je zóna rovná, zahnutá nebo kruhová.
- **Schodnice, sloupky a zábradlí v půdorysu** = průmět dílů (viditelné plně, zakryté čárkovaně).
- **Řez a pohled** = řez těles dílů (konvexní tělesa, dnešní `section/convex-solids.ts`): obrys, šrafa
  materiálu, hrany v pohledu. Výškové kóty podest a popis ramen berou čísla z kostry a tloušťky ze skladby.
- **Kontrola ČSN** čte jen kostru (h, b na výstupní čáře, 2h + b, sklon, počty, nejužší místo, hloubky podest,
  šířka mezi okraji) a okolí (podchodná a průchodná výška ke spodním lícům desek a střechy, dveře u podesty).
  Díly přidají kontroly stavby: díl bez podpory, sloupek mimo schodiště, konzola bez nosné stěny, rozdíl
  prvního a posledního stupně po započtení skladeb podlah.
- Typy čar, pera a šrafy jen přes funkci grafiky (základ 11, 32): přibudou užití čar „schodiště nad řezem“,
  „zakrytá hrana stupně nad řezem“ a „zlom“. **Nastavení značky patří stylu pohledu, ne schodišti** – desítky
  voleb symbolu u každého schodiště jsou nejčastější stížnost na Archicad (průzkum C).

## 6. Etapy

| Etapa | Obsah | Jak vyzkoušet | Pracnost | Model |
|---|---|---|---|---|
| **K0 – most k AI** | MCP server (malý program, přes který Claude volá příkazy jádra) nad projektovým souborem: sada nástrojů schodiště, `stair.context`, `stair.check` s opravami nad dnešním modelem, `drawing.render` (kresba jádra → SVG → PNG), `ai.batch`, `dryRun`; sada zkušebních zadání | uživatel v Claude Code: „v tomto projektu udělej schodiště…“, dostane obrázek a soubor otevře na webu | 1 session | Opus 5.5 high |
| **K1 – stopa a kostra** | `footprint`, `division`, špendlíky; obecné dělení mezi dvěma okraji (přímé, podesty, zabíhavé); migrace z čáry; kontroly a půdorysná značka z kostry; nástroj Stopa | první skutečné schodiště uživatele podle jeho výkresu – „kde co je“ | 2–3 sessions | Fable 5.2 high |
| **K2 – stavebnice dílů** | sedm dílů, knihovna skladeb, migrace čtyř konstrukcí, výjimky dílů se zámkem, řez / 3D / IFC z dílů, `setAssembly / setPart / addPart` | vzor 9b celý promptem; ŽB s obkladem | 2–3 sessions | Fable 5.2 high |
| **K3 – atyp a kontrola** | `setStep` (obrys, nakreslený tvar), `input.shapes`, `stair.propose`, kolize s dveřmi a stěnami, první / poslední stupeň se skladbami podlah | U4, U5 | 1–2 sessions | Opus 5.5 high |
| **K4 – oblouky** | zóny s oblouky: točité, vřetenové; díly po šroubovici po ploškách | vřetenové a točité promptem | 1–2 sessions | Fable 5.2 high |
| **K5 – výkres** | detail nástupu a výstupu, kóty schodiště, výpis schodišť a dílů | výkres DPS | 1 session | Opus 5.5 high |
| **K6 – okno AI v aplikaci** | vlastní klíč, sada nástrojů, náhled dávky, Potvrdit / Zahodit (podle prvního návrhu, část B) | na webu bez Claude Code | 2 sessions | Opus 5.5 high |

Po K0 a po K1 se zastavit a nechat uživatele zkoušet – teprve jeho schodiště ukáže, co stavebnici chybí.

## 7. Co potřebuji od uživatele

1. **Výběr zadání A / B / C** (část 2.3) – nebo říct, co na B nesedí.
2. **Dva vlastní výkresy schodišť** (půdorys + řez, stačí fotka nebo PDF): jedno běžné a jedno, které „podle
   vašich představ nešlo“. Stanou se z nich zkoušky K1 a K2 – budu podle nich měřit, ne podle učebnice.
3. **Tři konkrétní věci, které byly na dnešním nástroji „náhodné“** (jednou větou každá) – ověřím, že je
   zásada „stopa je pevná“ a špendlíky opravdu řeší.
4. **Čáry nad rovinou řezu:** podle normy čerchovaně (část 5.1), nebo zůstat u čárkované z rozhodnutí 7?
5. **Dva screenshoty z Arditu** – okno zadání schodiště a hotový půdorys se schodištěm (zdroj k Arditu se na
   webu najít nepodařilo).

## 8. Rizika a co se ověřit nepodařilo

**Rizika**

- **Obecné dělení mezi dvěma okraji** je nejtěžší kus jádra (K1): u nepravidelných okrajů může vyjít
  nehezky. Pojistka: špendlík hrany a zkoušky na výkresech uživatele.
- **Stavebnice nemusí stačit** na první atyp – proto volný díl a zastávka po K2; díly se přidávají jako data
  a generátor, ne přestavbou modelu.
- **AI a kvalita:** žádné měření pro schodiště neexistuje. Od K0 vést sadu 10–15 zkušebních zadání
  s ověřitelným výsledkem (počet stupňů, nálezy kontroly) a pouštět ji po každé změně nástrojů.
- **Migrace** dnešních schodišť (čára → stopa, čtyři konstrukce → skladby) musí dát stejnou kresbu; hlídat
  testem na uložených projektech.
- **Rozsah:** K1 + K2 je přestavba zhruba poloviny `stair/`; dnešní ruční nástroj mezitím zůstane funkční.

**Co se ověřit nepodařilo** (kde se hledalo, je v podkladech)

- Originály ČSN 01 3420 a ČSN 73 4130 – vše je z převzatých kopií a z technického standardu ČKAIT; výška
  roviny řezu v mm, obecný přesah stupnice a pravidla detailu 1 : 20 se nenašly. Průchodná výška min. 1950
  × 1900 a odstup dveří 350 × 300 se ve zdrojích liší (starší znění).
- Ardit / ArCon, výrobní programy (Staircon, Compass, SEMA – jen reklama), Reddit (blokovaný).
- Katalogy jmenovaných českých výrobců (Kalužík, Novák, Jirout, Hanák, ATRIUM; JAP bez rozměrů) a většina
  konfigurátorů – nahradily je formuláře menších českých výrobců, český katalog Stadler a technická
  posouzení německých systémů (minima konkrétních výrobků, ne obecná pravidla; před zápisem do knihovny
  ověřit v PDF). Bez čísel zůstal atypický nástupní stupeň, zubová ocelová schodnice a lomenicové ŽB.
- Měřené srovnání „obrázek × čísla“ pro půdorysy a čísla o vidění pro současné modely.
