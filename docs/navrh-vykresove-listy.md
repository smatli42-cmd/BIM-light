# Návrh: výkresové listy (list, razítko, výřezy pohledů, PDF) – k odsouhlasení

Pokyn uživatele 2026-12-11: „Ano, připrav návrh“ – na otázku, zda připravit obecné výkresové listy, které
potřebuje výkres atypu skříně (`docs/navrh-nabytek-na-miru.md` N2, `docs/navrh-editor-skrine.md`).
Velká věc (nové jádro, formát dat): specifikace a plán ke schválení, pak série funkcí.
Navazuje na `docs/koncepce-rozhrani.md` část 4 (Obsah: Projekt → Pohledy → **Výkresy** → Export),
`docs/rozhodnuti-platforma-ui-vystupy.md` § 19 a 20 („jedno PDF, jedno razítko“, 2D výkres na listu)
a `docs/postup-etapy-bim-light.md` (listy s razítkem a PDF = milník dokumentace pro povolení).

## 1. Co program už má a co chybí (soupis 2026-12-11)

| Má | Kde | Pro listy |
|---|---|---|
| Uložené pohledy: půdorys (`View`: výřez `crop`, měřítko, styl), řez a pohled (`Section`), výkres obkladu (`RoomElevation`), výkazy (`schedules`), 2D kresba (`drafts`) | `packages/core/src/view`, `section`, `room-elevation`, `schedule`, `drafting` | Výřez na listu = odkaz na uložený pohled; kreslí ho dnešní `drawView` / `drawSection` / `drawRoomElevation`. |
| Jedna kresba z jádra (primitiva v mm modelu, text v mm papíru), pera ISO 128 × měřítko | `drawing/`, `style/pens.ts`, `resolveGraphics` | Každý výřez se vykreslí ve svém měřítku a posune na papír. |
| Posuvné výřezy ve výkresu obkladu (klíč, automatická poloha + uložený posun, `moveViewport`, `resetLayout`) | `room-elevation/viewports.ts`, web `viewport-input.ts` | Princip převezmeme (automatika + ruční posun, tah = jeden příkaz), ale tam mají všechny výřezy jedno měřítko. |
| Rozpiska obkladu jako tabulka v primitivech | `room-elevation/legend.ts` | Vzor pro výkaz / legendu na listu. |
| SVG z kresby | `drawing/svg.ts` | Jen pro obrázky pro AI (zesílené čáry) – pro tisk nová varianta. |

**Chybí:** list, formát papíru, rámeček, razítko, výřez s vlastním měřítkem, výkaz jako kresba, text na listu,
export PDF, tisk, záložka Výkresy v Obsahu. (`PaperSizes` v `style/paper-sizes.ts` nejsou formáty papíru,
ale výšky textů na papíře.)

## 2. Jak to dělají jinde (průzkum 2026-12-11)

| Program | Jak to funguje | Na co si uživatelé stěžují |
|---|---|---|
| **Revit** (Sheets) | List = rodina razítka; pohled se přetáhne z Project Browseru; pohled smí být jen na jednom listu (výkazy a legendy na víc); měřítko výřezu = měřítko pohledu, razítko pak napíše „dle výkresu“; ořez = oblast ořezu pohledu; titulek výřezu se generuje; PDF přímo, list = soubor podle pravidla názvu. | Razítko přes sdílené parametry a editor rodin; duplikování pohledů kvůli „jeden list“; titulky a legendy nejdou přichytit; zarovnání napříč listy nespolehlivé. |
| **Archicad** (Kniha výkresů) | Předloha (formát + razítko s Autotextem) → list; výkres = odkaz na uložený pohled; titulek výkresu s Autotextem; číslování listů samo; sady publikování do PDF / DWG. | Automatická aktualizace výkresů nespolehlivá („před publikováním vždy Update All“); Autotext se ztrácí v DWG. |
| **Vectorworks / AutoCAD** | Výřez s vlastním ořezem a měřítkem; VW: zastaralý výřez se musí aktualizovat; AutoCAD: zoom v nezamčeném výřezu změní měřítko. | Výřezy přestanou odpovídat modelu; ztráta měřítka; moc kroků na jeden výkres. |

**České zvyklosti:** formáty řady A a prodloužené A4×n (297 × 630, × 841, × 1051), skládání na A4, okraje
20 mm vlevo / 10 mm ostatní, rámeček plnou čarou, popisové pole vpravo dole. Razítko architekta (žádný
předpis ho přesně neurčuje): kancelář a logo, stavba, místo, investor, stupeň (studie, DUR / DSP – do
30. 6. 2027 –, DPZ, DPS, DSPS), část / profese, název výkresu, číslo výkresu, číslo zakázky, měřítko, formát
(počet A4), datum, změna, vypracoval, kontroloval, zodpovědný projektant (podpis, razítko ČKA), číslo paré.
Elektronicky má každý samostatný výkres vlastní autorizační razítko (MMR) → **jedno PDF na list**.
Měřítka: situace 1:200–1:500, DPZ 1:100, DPS 1:50, detaily 1:20–1:1, truhlářské výrobky 1:10–1:25.
Zdroje: help.autodesk.com (Revit 2022–2026, Sheets), help.graphisoft.com (AC 27 Layout Book), fóra Autodesk
a Graphisoft, app-help.vectorworks.net, fce.vutbr.cz (formáty, popisové pole, skládání), ISO 7200 (ukázka),
cka.cz (standardy DPZ), mmr.gov.cz (EAR na každém výkresu). Neověřeno: šířka popisového pole, rozměry A3×n,
zda vyhláška 131/2024 Sb. předepisuje obsah razítka.

**Poučení:** (1) výřez je **živý odkaz** – žádný „zastaralý výřez“ a žádné „Aktualizovat vše“; (2) měřítko
a ořez jsou na **jednom místě** (v pohledu); (3) razítko se **vyplňuje formulářem**, ne kreslí v editoru;
(4) kolečko myši na listu nikdy nemění obsah výřezu; (5) výřezy se přichytávají a zarovnávají.

## 3. Návrh

### 3.1 Pojmy

- **List** (výkres): papír daného formátu s rámečkem a razítkem, číslem a názvem; nese výřezy a texty.
  Patří sadě zobrazení (Studie / Projekt / Elektro…), jako uložené pohledy.
- **Výřez:** odkaz na uložený pohled (půdorys, řez, pohled, výkres obkladu, 2D výkres), výkaz nebo legendu
  + poloha na papíře + titulek. Měřítko, ořez a styl **patří pohledu** – výřez je nemá podruhé.
- **Razítko:** šablona (pole a jejich rozložení) je položka knihovny jako typ; hodnoty se berou z údajů
  projektu, z listu a z výpočtu.
- **Údaje projektu:** stavba, místo, investor, kancelář, číslo zakázky, stupeň, část, zodpovědný projektant,
  vypracoval, kontroloval. Vyplní se jednou (Projekt › Údaje projektu) a platí pro všechny listy.

### 3.2 Okno listu

```
┌─ okno: [záložky] Výkres D.1.1.02 · Půdorys 1NP ▾            sada: Projekt    [PDF]  [Tisk] ────────────┐
│ ┌──┐ ┌──────────────────────────── papír A4×3 naležato ────────────────────┐ ┌─ Vlastnosti ─────────┐ │
│ │⬉ │ │ ┌───────────────────────────────────────────────────────────────┐   │ │ List                 │ │
│ │T │ │ │  ┌──────────────────────┐   ┌─────────────┐                    │   │ │ Číslo [D.1.1.02]     │ │
│ │──│ │ │  │                      │   │   Řez A     │                    │   │ │ Název [Půdorys 1NP]  │ │
│ │  │ │ │  │   Půdorys 1NP 1:50   │   │   1:50      │                    │   │ │ Formát [A4×3 ▾] ⟲    │ │
│ │  │ │ │  │                      │   └─────────────┘                    │   │ │ Datum  [12/2026]     │ │
│ │  │ │ │  └──────────────────────┘           ┌─────────────────────────┐│   │ │ Změna  [–]           │ │
│ │  │ │ │   ① PŮDORYS 1NP  1:50               │ razítko (z údajů)       ││   │ │ ─ Výřez ──────────── │ │
│ │  │ │ │                                     │ měřítko 1:50 · 3×A4     ││   │ │ Pohled: Půdorys 1NP  │ │
│ │  │ │ └─────────────────────────────────────┴─────────────────────────┘│   │ │ Měřítko [1:50 ▾] *   │ │
│ └──┘ └──────────────────────────────────────────────────────────────────────┘ │ Titulek ☑            │ │
│ Stav: tah výřezu = posun · přichycení k okrajům a osám · Alt = bez přichycení   └──────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
* měřítko mění pohled – je-li pohled i na jiném listu, program to řekne
```

- List je **záložka okna** jako výkres obkladu. Otevře se z **Obsahu › Výkresy** (nová záložka), dvojklikem
  na značku řezu / pohledu, který je na listu, nebo tlačítkem *Výkres atypu* v editoru skříně.
- **Nový list:** Obsah › Výkresy › *+ Nový výkres* → formát, orientace, razítko (předvyplněné z projektu),
  číslo se nabídne další v pořadí.
- **Vložit výřez:** přetažení uloženého pohledu / výkazu z Obsahu na papír; nebo nástroj ⊞ *Výřez* v okně
  (seznam uložených pohledů). Nový výřez se položí do volného místa nad razítko.
- **Výběr a posun:** klik = výřez; tah = posun s **přichycením** k okrajům rámečku, k okrajům a osám jiných
  výřezů a k **projekční vazbě** (pohled nad půdorysem v ose, řez vedle ve výšce); Shift = jen svisle /
  vodorovně; Alt = bez přichycení; šipky = posun o 1 mm (Shift = 10 mm). Jeden tah = jeden příkaz (Zpět).
- **Ořez:** úchopy rámečku vybraného výřezu mění **výřez pohledu** (`crop`) – tentýž, který se nastavuje
  v pohledu; obsah na papíře se nehýbe.
- **Zoom a posun papíru** kolečkem a prostředním tlačítkem; obsah výřezu se tím nikdy nemění (poučení
  z AutoCADu). **Dvojklik na výřez** otevře jeho pohled v pracovním okně.
- **Titulek výřezu** (číslo ve výkresu, název pohledu, měřítko) se generuje a jde vypnout; přichytí se pod
  levý okraj výřezu a jede s ním.
- **Text na listu** (nástroj T): poznámky, např. ustálené poznámky z výkresu skříně (kap. 3a návrhu nábytku);
  2D jádro dostane text a vlastníka „list“ (základ 22).
- **Panel Vlastnosti** vpravo: nic vybráno = list (číslo, název, formát, orientace, datum, změna, sada,
  razítko); výřez = pohled (název, měřítko, styl jen ke čtení s odkazem „Upravit pohled“), titulek.

### 3.3 Formát, rámeček, razítko

- **Formáty z tabulky** (data, ne kód): A4 na výšku i naležato, A3, A2, A1, A0, A4×3 / ×4 / ×5 / ×6 …,
  vlastní (š × v). Tlačítko ⟲ *Nejmenší formát* zvolí nejmenší formát, do kterého se výřezy vejdou
  (praxe: kreslí se na nejmenší přehledný formát).
- **Rámeček:** okraje 20 mm vlevo a 10 mm ostatní, rámeček plnou čarou silným perem; volitelně značky
  přehybů na A4 (pro tisk kopií).
- **Razítko:** výchozí šablona „Razítko CZ“ (pole podle kap. 2) v pravém dolním rohu rámečku. Pole a jejich
  rozložení jsou data v knihovně; uživatel si může šablonu upravit nebo uložit vlastní (s logem kanceláře)
  a uložit do šablony projektu. **Měřítko** vypočte list (jedno měřítko = „1:50“, víc = „dle výkresu“),
  **formát** jako „3×A4“, **číslo listu / počet** ze seznamu výkresů. Prázdné povinné pole je v okně listu
  zvýrazněné (na papír ani do PDF se zvýraznění nedostane).

### 3.4 Výkaz a legenda na listu

- Výkaz (základ 8) se na listu kreslí jako tabulka v primitivech (vzor `room-elevation/legend.ts`);
  sloupce, řazení a filtr patří výkazu, list ho jen položí. Legenda = výkaz s obrázky / vzorky.
- **Legenda dílců skříně** = výkaz dílců vybrané skříně (role, materiál, tloušťka, počet).
- **Seznam výkresů** = výkaz listů (číslo, název, formát, měřítko, změna) – položí se na titulní list.

### 3.5 Export a tisk

- **PDF vektorově ve skutečné velikosti**, pera z tabulky ISO 128 podle měřítka každého výřezu, skutečné
  šrafy, texty jako text (hledání v PDF). **Jeden soubor na list** s názvem `<číslo>_<název>.pdf` (kvůli
  autorizačnímu razítku na každém výkresu); volitelně jedno spojené PDF celé sady. Ukládání přes `Platform`
  (základ 13).
- **Tisk** přes PDF (prohlížeč tiskne PDF ve skutečné velikosti) – žádná vlastní tisková cesta.
- Barvy na papíře vždy původní (dnešní pravidlo podkladu `render/paper.ts`).

### 3.6 Výkres obkladu a výkres atypu skříně

- **Výkres obkladu** zůstane svým oknem (pracovní výkres). Na list se položí jako jeden výřez celého výkresu
  obkladu místnosti (s jeho vnitřními výřezy a rozpiskou).
- **Výkres atypu skříně:** tlačítko *Výkres atypu* v editoru skříně vytvoří (nebo otevře) list: uložený
  pohled půdorysu oříznutý kolem skříně, uložený pohled na čelo a svislý řez (vzniknou samy, jména podle
  atypu), legenda dílců, text poznámek, razítko; měřítko 1:25 (nastavitelné); výřezy v projekční vazbě.
  Kóty skříně patří pohledům (automatické kóty z N2), ne listu.

### 3.7 AI a příkazy

Každá akce je příkaz s Undo: `sheet.create / update / delete`, `sheet.placeView`, `sheet.moveViewport`,
`sheet.removeViewport`, `sheet.setViewportTitle`, `sheet.addText`, `project.setInfo`, `sheet.exportPdf`
(soubor přes `Platform`), `cabinet.createSheet`; dotazy `sheet.list`, `sheet.viewports`, `project.info`;
krok ve scénáři AI (`ai/scenario-sheets.test.ts`): „vytvoř výkres A3 s půdorysem 1NP a řezem A vedle“.

### 3.8 Zatím ne (vědomě)

Revize s mráčky a tabulka změn (jen pole *Změna* v razítku), export DXF / DWG, sady publikování a Organizátor
(čtyři sloupce), společná poloha výřezů napříč listy, editor razítka myší (šablona razítka se v první verzi
upravuje formulářem polí), import PDF jako podkladu.

## 4. Rozhodl Code (k potvrzení)

1. **Pohled smí být na více listech** (Archicad); program to v panelu výřezu ukáže („také na D.1.1.05“).
   Značka řezu odkazuje na první list. Revitovo „jen jeden list“ nutí duplikovat pohledy.
2. **Měřítko a ořez jsou vlastnosti pohledu**, výřez je nemá podruhé (základ 26); změna měřítka ve výřezu
   změní pohled a program upozorní, je-li pohled i jinde.
3. Poloha výřezu se ukládá jako **bod pohledu (střed ořezu) → bod na papíře v mm**; při změně ořezu zůstává
   obsah na místě (Revit „počátek pohledu“).
4. List patří **sadě zobrazení**; výřez kreslí pohled jeho vlastním stylem (sada listu ho nemění – přepisy
   „jen na listu“ se podle `navrh-sablony-pohledy.md` nezavádějí).
5. Rámeček a razítko se kreslí přes funkci grafiky jako nová skupina **Výkresový list** (rámeček, razítko,
   titulek výřezu, text) – pera z nastavení zobrazení, žádné pevné tloušťky (základy 11, 32).
6. Titulek výřezu: „① NÁZEV POHLEDU  1:50“ (číslo kroužku = pořadí na listu), výška textu z `PaperSizes`.
7. Číslo výkresu je volný text (praxe: „D.1.1.02“, „A14“); pořadí v Obsahu podle čísla.
8. Export PDF počítá jádro jako primitiva v mm papíru; převod do PDF udělá web malou knihovnou s licencí MIT
   (např. pdf-lib) – volba knihovny v etapě L3 s testem velikosti a čitelnosti textu.
9. Formát dat: nové `sheets`, `titleBlocks`, `projectInfo` → `SCHEMA_VERSION` +1 (vývojová fáze bez migrace).

## 5. Etapy (L = listy; přepínač `?flags=listy`, náhled `nahledy/listy` – mění formát dat)

| Etapa | Obsah | Výsledek |
|---|---|---|
| **L1 – list a výřezy** | Údaje projektu, list (formát z tabulky, orientace, rámeček, razítko CZ z údajů), Obsah › Výkresy, okno listu, výřez uloženého půdorysu / řezu / pohledu, posun s přichycením a projekční vazbou, titulek, zoom papíru, dvojklik otevře pohled; příkazy, dotazy, krok AI, scéna `?ukazka=listy`, nápověda. | Výkres s pohledy v různých měřítkách a razítkem na obrazovce. |
| **L2 – obsah listu** | Ořez úchopy rámečku, výkaz a legenda na listu, text na listu, seznam výkresů, výkres obkladu jako výřez, *Nejmenší formát*, šablony razítka (formulář polí, logo). | Plnohodnotný list pro DPZ / DPS. |
| **L3 – PDF a výkres atypu** | Export PDF (list = soubor, spojené PDF), tisk přes PDF, značky přehybů; *Výkres atypu* z editoru skříně (3 výřezy, legenda dílců, poznámky). | Náhrada výkresu z AutoCADu; truhlářský výkres skříně. |
| Později | Revize a mráčky, DXF, Organizátor a sady publikování, společné polohy výřezů. | – |

Souběh: listy jsou nová oblast (`sheet/`, okno listu); s nábytkem se potkají až v L3 (*Výkres atypu*) –
session nábytku do té doby dělá editor (E2, E3) a automatické kóty a legendu jako výkaz.

## 6. Otázka pro uživatele

Razítko: mám začít **obvyklým českým razítkem** z kap. 2 (doporučeno, rozložení pak upravíš), nebo pošleš
**své razítko z AutoCADu** (obrázek nebo PDF) a první verze ho napodobí?
