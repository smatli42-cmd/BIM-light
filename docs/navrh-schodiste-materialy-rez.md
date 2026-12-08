# Schodiště – materiály dílů v řezu a spojování podle priorit (návrh k odsouhlasení, 2026-12-08)

Požadavek uživatele 2026-12-08: „Chtěl bych, aby jednotlivé součásti schodišť měly také materiály v řezu a ty
navazovaly na stejné materiály podle priorit spojování.“

Navazuje na: `navrh-schodiste-ai-2-rozhodnuti.md` (U5 – tělesa v řezu se řeší zvlášť, C6 – zakončení bez
tělesových operací), `STAV-schodiste.md` (K2 skladba a díly, K5a řez), `STAV-materialy.md` (priority spojování),
`katalog-sraf-materialu.md` (základ 34). Tento návrh je první krok tématu U5 pro schodiště. Kód zatím nezměněn.

**Stav: schváleno uživatelem 2026-12-08** („Ano, podle priorit“ – odpověď na otázku v části 5; Rozhodl Code 4
platí). **MS1 hotová 2026-12-08** (`STAV-schodiste.md`, Rozhodl Code 155–160 v `STAV-schodiste-rozhodnuti.md`); MS2 a MS3 na pokyn.

## 1. Co jde dnes (ověřeno v kódu)

| Věc | Stav | Kde |
|---|---|---|
| Materiál dílu | **ano** – každý díl skladby (těleso, schodnice, stupnice, podstupnice, vřeteno) má `materialId`, null = materiál typu | `stair/parts/types.ts` |
| Přepis materiálu u jednoho schodiště | jen kopií typu (`stair.setPart` sdílený typ zkopíruje) | `commands/stair` |
| Řez – šrafa a barva | průřez po materiálech dílů je, ale **výchozí grafika kategorie Schodiště šrafu neměla** – díly se kreslily jen obrysem (zjištěno v MS1, opraveno migrací 81 → 82); ocel vyčerněná (hrubá, střední) | `stair/section.ts`, `style/presets/defaults.ts` |
| Bez čáry mezi stejnými materiály | **jen když se tělesa dotýkají** – společná hrana dvou prvků se stejným materiálem se nekreslí (test E6: ŽB těleso × ŽB strop) | `wall/cut-lines.ts` › `roleOf` |
| Priorita spojování (kdo koho prořízne) | **u schodiště ne.** Platí pro stěny (půdorys, roh, T), uložení stropu na stěně a trámy v řezu; schodiště se s nikým neořezává | `join-priority/rank.ts`, `junction/frame.ts`, `junction/slab-wall.ts`, `section/beam-joins.ts` |
| Překryv těles | **chyba vzhledu:** zakončení tělesa „na nosnou“ (K2, C6) sedí pod hotovou podlahou, takže blok u nástupu a dosedací plocha u výstupu **leží ve vrstvách podlahy desky** (potěr, izolace). Obojí se kreslí přes sebe – dvojitá šrafa, čáry vrstev podlahy přes těleso. Totéž vetknuté stupně konzolového schodiště ve zdi (fronta S5a-1) | `stair/parts/ends.ts`, `stair/floors.ts` |
| Půdorys v rovině řezu | jen čáry (stupně, schodnice, zlom), žádná šrafa řezaných dílů; sloupky a patky mají | `stair/draw.ts`, `plan-structure.ts` |
| 3D | barva materiálu po dílech | `apps/web/src/view3d/stair-solids.ts` |
| Pravidla grafiky podle materiálu | **jen materiál typu a nášlapů**, materiály dílů skladby se nepočítají – pravidlo „materiál = Dřevo“ obklad nechytí | `stair/draw-view.ts` › `stairFacts` |
| Výkazy | výpis dílů schodiště má materiál a objem po dílech (K5b); společný výkaz „objem podle materiálu“ přes všechny prvky není | `schedule/source-stairs.ts` |
| Zábradlí | materiály po dílech v řezu a 3D; s ničím se nespojuje (ocel na ocel schodnice dnes čára) | `railing/section.ts` |

**Shrnutí:** materiály dílů a šrafy už jsou. Chybí **priorita** – schodiště nevstupuje do jednoho mechanismu
spojování, takže se nepřekrývající stejné materiály spojí, ale překrývající se tělesa se nekreslí správně
a různé materiály si „neustoupí“.

## 2. Jak to dělají jinde (průzkum praxe)

- **Archicad:** průnik řídí priorita stavebního materiálu – prvek s vyšší prioritou ořízne nižší; platí pro
  stěny, trámy, sloupy, desky, střechy, skořepiny a morfy, **schodiště v seznamu není**
  ([Graphisoft Help, Basic Intersection Principles](https://help.graphisoft.com/AC/28/INT/_AC28_Help/040_ElementsVB/040_ElementsVB-271.htm)).
  Od AC21 mají díly schodiště (stupně, podstupnice, konstrukce) stavební materiály a čáry mezi nimi v řezu
  zmizí, v pohledu zůstanou ([fórum Graphisoft – Stair section fill](https://community.graphisoft.com/t5/Modeling/Stair-section-fill/td-p/185382)).
  Napojení na desku se v praxi řeší nastavením spodního napojení schodiště nebo ručně operací těles (SEO,
  deska cíl, schodiště odečítá) – a to zpomaluje program
  ([fórum – Intersection Priority with Staircase & Slab](https://community.graphisoft.com/t5/Modeling/Intersection-Priority-with-Staircase-amp-Slab/m-p/382573)).
- **Revit:** monolitické schodiště jde se stropem spojit (Join Geometry) jen když sedí přesně na desce; když
  zasahuje do potěru, spoj se ignoruje nebo zůstane silná čára i mezi stejným betonem; obvyklé obcházení =
  snížit nosnou desku, potěr jako zvláštní podlaha, neviditelné čáry
  ([RevitCat – Stair-Floor Joins in Section, 2020](https://revitcat.blogspot.com/2020/11);
  [Revit Ideas – Join Geometry stair with floor](https://forums.autodesk.com/t5/revit-ideas/join-geometry-stair-with-floor/idi-p/7491457)).
- **Česká zvyklost (ČSN 01 3420 a výuka kreslení):** monolitická ŽB deska ramene, podesta a strop jsou v řezu
  jeden celek se šrafou železobetonu bez dělicí čáry; nášlapná vrstva a obklad stupňů se v 1 : 50 kreslí
  samostatně (tenkou hranicí), podlaha k nim dobíhá; tenké ocelové průřezy se vyčerní (v kódu už je, S5a).
  Text normy online nemáme ověřený (placená, výukový PDF se nepodařilo přečíst) – bereme jako zvyklost,
  uživatel ji zná z praxe.

**Závěr:** oba programy to mají jako slabé místo, které uživatelé obcházejí ručně. U nás to jde udělat
rovnou dobře, protože priority už jsou jedna funkce (`joinRank`) a schodiště je data (díly + materiály).

## 3. Návrh

### 3.1 Data
- Díl skladby má materiál jako dnes (výchozí ze skladby knihovny, null = materiál typu). **Přepis u jednoho
  schodiště** nově bez kopie typu: `stair.partMaterials { [partId]: materialId }` (jako přepis vrstvy u prvku
  v Archicadu). Typ zůstane sdílený, info box ukáže „přepsáno“ a „Vrátit podle typu“.
- Zábradlí: díly už materiál mají, jen se zapojí do spojování (3.2).

### 3.2 Řez – jeden mechanismus spojování (základ 7)
- Nová společná funkce `section/joins.ts` (z dnešního `section/beam-joins.ts`): dostane řezané kusy všech
  prvků (stěny, desky, střechy, trámy, **schodiště, zábradlí**) a pro každou dvojici kusů různých prvků, které
  se **překrývají**:
  1. vyšší `joinRank` materiálu ořízne nižší (ŽB těleso schodiště prořízne potěr a izolaci podlahy; dřevěný
     obklad ustoupí potěru, protože potěr je v tabulce výš – Rozhodl Code 4);
  2. stejná úroveň a **stejný materiál** = sjednotí se, bez čáry (ŽB deska ramene + ŽB strop + ŽB podesta
     jako jeden celek);
  3. stejná úroveň, různé materiály = pořadí podle druhu prvku z tabulky (sloupec `joinOrder` v
     `rules/kinds-*.ts`: nosná deska > stěna > schodiště > trám > zábradlí), pak id.
- Dotyk bez překryvu se řeší jako dnes (`cut-lines`: stejný materiál bez čáry, jinak hranice vrstvy).
- Uvnitř schodiště platí totéž mezi díly: obklad na tělese se nepřekrývá (K2 těleso zmenší), pásy a stupnice
  ano – vyšší priorita (ocel) ořízne dřevo.
- Sloupec „účastní se spojování v řezu“ v tabulce druhů prvků – schodiště a zábradlí ano. Trámy přejdou na
  stejnou funkci beze změny výsledku (role v krovu zůstane druhým klíčem).
- Hrubá podrobnost: schodiště dál jeden obrys s materiálem typu (nosným), spojuje se stejně.

### 3.3 Půdorys v rovině řezu
- Díly proříznuté rovinou řezu půdorysu (boční schodnice, vřeteno, těleso pod podestou u stěny, sloupky)
  dostanou šrafu a výplň materiálu přes funkci grafiky a spojí se se stěnou podle stejné priority (konzolové
  stupně ve zdi). Stupně nad rovinou řezu dál jen čarou podle ČSN (zlom). Položka kresby
  `stair.cutHatch` ve stylu (výchozí zapnuto v Projekt, vypnuto ve Studii).

### 3.4 Grafika, 3D, výkazy
- `stairFacts` › `materialIds` = materiály všech dílů skladby (oprava mezery: pravidla podle materiálu).
- Šrafy, barvy, pera jen přes funkci grafiky a materiál (základy 11, 34) – generátor nic pevného nekreslí.
- 3D beze změny (barva materiálu dílu); povrchová šrafa materiálu až s tématem „šrafa povrchu“.
- Výkaz **Objem podle materiálu** – jeden obecný zdroj (základ 8) přes stěny, desky, střechy, trámy, schodiště
  (po dílech) a zábradlí; dnešní výpis dílů schodiště zůstane.

### 3.5 Příkazy a dotazy pro AI (základy 6, 15)
- `stair.setPartMaterial { stairId, partId, materialId | null }` (null = podle typu), `stairType.setPart`
  beze změny; `railing.setPartMaterial` obdobně.
- Dotaz `section.joins { sectionId }` – které dvojice prvků se v řezu potkaly, kdo koho ořízl, sjednocené
  materiály a podezřelá místa (`finish-over-core` rozšířené o schodiště: obklad nad nosnou deskou ramene).
- `stair.parts` vrátí i výsledný materiál, zdroj (typ / přepis) a úroveň priority.
- Scénář AI: „obklad schodiště změň na dub, zkontroluj řez“.

### 3.6 Migrace
- `SCHEMA_VERSION + 1`: schodiště dostane `partMaterials: {}`. Kresba starých projektů se změní jen tam, kde
  se tělesa překrývala (dnes vadná dvojitá šrafa) – hlídá test otisku řezů ukázkového domu (jen dotčená místa).

### 3.7 Etapy
| Etapa | Obsah | Model, effort |
|---|---|---|
| MS1 | `section/joins.ts` (z trámů), sloupec v tabulce druhů, schodiště × deska / stěna / podesta v řezu, testy (nástup na potěru, výstup do stropu, konzolové ve zdi, Z1, Z3), scéna `?ukazka=schodiste-materialy-rez` | Opus 5.5, high |
| MS2 | přepis materiálu dílu u schodiště, `stairFacts`, info box, příkazy a dotaz `section.joins`, scénář AI, migrace, nápověda | Sonnet 5.5, high |
| MS3 | půdorys v rovině řezu se šrafou, zábradlí do spojování, výkaz Objem podle materiálu | Sonnet 5.5, medium |

## 4. Rozhodl Code (k potvrzení)

1. **Žádné nové tělesové operace ve 3D** – spojování se počítá jen ve 2D průřezech (řez, půdorys), jako
   u trámů. Ve 3D a IFC tělesa zůstanou, jak jsou (IFC nese priority vrstev už dnes). Důvod: rychlost
   (Archicad SEO zpomaluje) a stejný výsledek na výkresu.
2. **Jedna funkce pro všechny prvky** – trámy přejdou na `section/joins.ts`; jejich výsledek se nezmění (test).
3. **Přepis materiálu dílu u instance** bez kopie typu (Archicad přepis u prvku); dnešní kopie typu
   v `stair.setPart` zůstává pro změnu rozměrů.
4. **Platí tabulka priorit bez výjimek pro schodiště:** potěr (Beton prostý) je výš než dřevo, takže kde se
   dřevěný obklad s potěrem překryje, potěr vyhraje – v praxi podlaha dobíhá k obkladu. Kdo chce opak, přesune
   úroveň v okně Priority spojování.
5. **Pořadí druhů při stejné úrovni a různém materiálu:** nosná deska > stěna > schodiště > trám > zábradlí >
   ostatní; data v tabulce druhů, ne v kódu kresby.
6. **Stejný materiál = vždy sjednotit**, i mezi různými prvky a podlažími (rameno + podesta + strop), jako
   dnes u dotyku. Výjimka „kreslit pracovní spáru“ se nezavádí (spáru jde dokreslit 2D čárou).
7. **Hrubá podrobnost** zůstává jeden obrys schodiště s nosným materiálem typu.
8. **Šrafa řezaných dílů v půdorysu** výchozí zapnutá v Projektu, vypnutá ve Studii (položka stylu).
9. **Zábradlí** vstupuje do spojování až v MS3 (ocel na ocel schodnice bez čáry); dnes se nemění.

## 5. Otázka pro uživatele

Má se při spojování **podlaha (potěr, dlažba) u nástupu a výstupu řídit tabulkou priorit** – tj. ŽB těleso
schodiště prořízne podlahu až k nosné desce a dřevěný obklad stupně ustoupí potěru (Rozhodl Code 4) – nebo
chcete, aby **schodiště vždy vyhrálo nad podlahou** bez ohledu na materiál?

**Odpověď uživatele 2026-12-08:** „Ano, podle priorit“ – podlaha se řídí tabulkou priorit.
