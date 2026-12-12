# Návrh: informace o projektu, Organizátor a výkresy s razítkem – schváleno 2026-12-11 („Schvaluji, spusť V1“)

Pokyn uživatele 2026-12-11: „Ano, připrav návrh“ (obecné výkresové listy pro výkres atypu skříně) a upřesnění
téhož dne: „zatim obvykle razitko ale chci mit moznost si vytvorit vlastni s tim ze bude mit cely projekt
nejake zakladni informace a ty se budou prenaset na razitko. … projdi jake informace se bezne do projektu
zadavaji a priprav na to nastaveni. ikonu chci v pravo jako informace o projektu. muze to byt domeček.
Ardit ma organizator kde se pretahuji podlazi, rezy atd. do pohledu, kde se nastavi meritko, hladiny a vse
ostatni … a to se pak presune na vykres s razitkem kde se automaticky … doplni razitko upravi se pozice atd
a pak se vytvori sada na export. … myslim ze je to koncept z archicadu a to se mi libi. … zatim bude stacit
jenom do casti vykresu export se jeste resit nemusi. razitko chci mit moznost dat vlastni. asi nejlepe
nakreslit primo v programu a plus editace jednotlivych poli a automaticke pojmenovani“.
Přiložené obrázky z Arditu: panel *Informace o projektu* (pole níže v 3.2) a okno *Organizátor* se sloupci
Projekt / Pohledy / Výkresy / Export, tlačítky Nový výkres, Umístit na výkres, Hotovo.

Velká věc (nové jádro, formát dat): návrh ke schválení, pak série funkcí. Navazuje na
`docs/koncepce-rozhrani.md` část 4 (Projekt → Pohledy → Výkresy → Export, Organizátor), § 19 a 20
`docs/rozhodnuti-platforma-ui-vystupy.md` a `docs/navrh-sablony-pohledy.md` (uložené pohledy, sady).
Spouštěcí případ: výkres atypu skříně (`docs/navrh-nabytek-na-miru.md` N2, `docs/navrh-editor-skrine.md`).

## 1. Co program už má a co chybí (soupis 2026-12-11)

- **Má:** místa v modelu (podlaží, řezy, pohledy, výkres obkladu, výkazy, 2D kresba), **uložené pohledy**
  (Obsah › Pohledy: složky, sada, styl, měřítko, výřez, „+ Uložit pohled“), jednu kresbu z jádra (primitiva,
  pera ISO 128 × měřítko, funkce grafiky), posuvné výřezy výkresu obkladu (automatická poloha + uložený
  posun), rozpisku obkladu jako tabulku v primitivech, pravý panel se sekcemi (Obsah, Vrstvy, Editor typů,
  Materiály, Šrafy, AI, Nápověda), v Obsahu vypnuté záložky Výkresy a Export.
- **Chybí:** informace o projektu (dnes jen název), výkres (list), formát, rámeček, razítko, kresba
  s vlastním měřítkem na listu, výkaz jako kresba, text na listu, Organizátor.

## 2. Jak to dělají jinde (průzkum 2026-12-11)

| | Archicad | Revit | Poučení |
|---|---|---|---|
| Postup | Organizátor: mapa projektu (místa) → mapa pohledů (jak výkres vypadá: hladiny, měřítko, pera, přepisy, rovina řezu, výřez) → kniha výkresů (listy s předlohou). Tažení místa do pohledů = uložit pohled; pohledu na list = kresba; do prázdna / na složku = nový list; místo rovnou na list = uloží pohled a umístí. | Pohled se táhne z Project Browseru na list; pohled jen na jednom listu. | **Převzít Archicad** (uživatel ho chce, Ardit ho napodobuje). |
| Kresba | Odkaz na pohled; aktualizace automatická nebo ruční, stavy OK / změněno / chybí – uživatelé hlásí nespolehlivost, „před publikováním Update All“. Jméno kresby z pohledu (jméno, ID + jméno, vlastní). | Titulek = jméno pohledu, přepis „Title on Sheet“. | Kresba **vždy živá**, bez ruční aktualizace; jméno z pohledu s přepisem. |
| Číslování | Podskupiny knihy s předponou a stylem (1-2-3, A-B-C), ID listu = ID podskupiny + pořadí; ruční ID, vyřazení ze sekvence. | Nové číslo = poslední + 1. | Složka = část (D.1.1), číslo D.1.1.01 samo. |
| Razítko | Předloha (master) kreslená 2D nástroji + Autotext (`<PROJECTNAME>`, `<LAYOUTID>`, `<DRAWINGSCALE>`, `<NUMOFLAYOUTS>` …); jedno razítko na všechny formáty chce GDL – uživatelé to popisují jako pracné. | Rodina razítka, popisky ukazují na parametry projektu / listu; editor rodin – stížnosti. | Razítko **kreslit v programu + pole ze seznamu**; jedno razítko pro všechny formáty bez programování. |
| Info o projektu | Pevné skupiny (projekt a místo, architekt, klient) + vlastní pole; uložit / načíst XML jako kancelářský standard. | Project Information (organizace, budova, autor, datum, status, klient, adresa, číslo). | Pevná pole s klíčem + vlastní pole, přenos do jiného projektu. |

**Česká praxe** (vyhl. 131/2024 Sb. A.1.1, A.1.2, rozpisky kanceláří, ISO 7200): stavba (název, místo – kraj,
k. ú., parcelní čísla, adresa a č. p., předmět), stavebník / investor a objednatel s adresou, zpracovatel
(firma, IČ, sídlo), hlavní projektant s číslem ČKA / ČKAIT a oborem, projektanti částí, vypracoval,
kontroloval, číslo zakázky, stupeň (studie, DUR / DSP do 30. 6. 2027, DPZ, DPS, DSPS), část (D.1.1
Architektonicko-stavební řešení …), název a číslo výkresu (D.1.1.03), měřítko („dle výkresu“), formát
(počet A4), datum, revize, autorizační razítko, logo. ISO 7200: vlastník dokumentu, identifikační číslo,
datum vydání, číslo listu (povinné). Formáty A0–A4 a A4×n (297 × 630 / 841 / 1051), okraje 20 / 10 mm,
razítko vpravo dole, kopie skládané na A4.
Zdroje: help.graphisoft.com (AC 17–30: Organizer, Layout Book, Autotext, Project Info, clone folders),
help.autodesk.com (Revit sheets, Project Information), app-help.vectorworks.net (title block), tzb-info.cz
(vyhl. 131/2024 Sb.), ISO 7200 (ukázka), fce.vutbr.cz (formáty, skládání), mmr.gov.cz (EAR na výkresu).
Neověřeno: úplný seznam polí Project Info v AC 30, české názvy map v Archicadu, nic o Arditu na webu.

## 3. Návrh

### 3.1 Tři úrovně (jako Archicad a Ardit)

| Úroveň | Co to je | Co nese |
|---|---|---|
| **Projekt** | Místa v modelu: podlaží, situace, řezy a pohledy, výkresy obkladu, 3D, výkazy, 2D výkresy. | Nic o vzhledu. |
| **Pohledy** | Uložené pohledy = **jak výkres vypadá**. | Místo + sada / styl, měřítko, vrstvy, podrobnost, rovina řezu, fáze, výřez (dnešní uložený pohled). |
| **Výkresy** | Listy s razítkem; na nich **kresby** = odkazy na uložené pohledy (a výkazy, texty). | Formát, razítko, číslo, název, údaje výkresu, poloha kreseb. |
| Export | Sady pro odevzdání (PDF, IFC, výpisy) – **teď ne** (pokyn uživatele), sloupec jen připravený. | – |

### 3.2 Informace o projektu (pravý panel, ikona domeček)

- Nová sekce pravého panelu **⌂ Informace o projektu** (ikona domeček, vedle Obsahu). Formulář po
  sbalitelných skupinách, popisek vlevo, pole vpravo (jako Ardit), (i) = nápověda.
- **Pole s pevným klíčem** (program je zná, jdou do razítka a do IFC) a **vlastní pole** (+ Přidat pole,
  přejmenovat, přesunout, smazat). Víceřádková pole jsou opravdu víceřádková (Ardit „řádky oddělit ;“ se
  při načtení převede).

| Skupina | Pole |
|---|---|
| **Projekt** | název projektu, číslo zakázky, stupeň dokumentace (výběr: studie, DUR, DSP, DPZ, DPS, DSPS, vlastní), druh dokumentu, status, datum, verze dokumentu |
| **Stavba** | název stavby, místo stavby, kraj, katastrální území, parcelní čísla, adresa a č. p., předmět (nová stavba / změna, účel) |
| **Investor / stavebník** | jméno, adresa; **Objednatel**: jméno, adresa |
| **Zpracovatel** | kancelář, logo (obrázek), adresa, IČ, e-mail, telefon, web |
| **Projektanti** | hlavní projektant, číslo ČKA / ČKAIT, obor autorizace, projektant – údaje (víc řádků), e-mail projektanta, vypracoval, kontroloval |
| **Vlastník dokumentu** (ISO 7200) | vlastník, adresa |
| **Prezentace** (studie) | partner, partner – web, QR odkaz na PDF studie, QR odkaz na model |

- **Kancelářský standard:** *Uložit jako standard…* / *Načíst ze standardu…* (JSON) a součást šablony
  projektu (`project_applyStandards`, část „informace o projektu“) – kancelář, projektanti a logo se
  nevyplňují v každém projektu znovu.
- Pro AI: příkaz `project.setInfo` (jedno i víc polí najednou), dotaz `project.info` rozšířený o pole.

### 3.3 Organizátor

```
┌─ Organizátor ─────────────────────────────────────────────────────────────────────────────────────────┐
│ Dvojklik otevře. Tažení: Projekt → Pohledy uloží pohled; Projekt nebo Pohled → Výkresy umístí na výkres │
│ (do prázdna nový výkres).                                                                              │
│ ┌─ Projekt ─────────┐ ┌─ Pohledy ───────── měř. ┐ ┌─ Výkresy ──────────── kreseb ┐ ┌─ Export ───────┐ │
│ │ Podlaží           │ │ Situace          1:250 │ │ ▾ C  Situační výkresy        │ │ (připravujeme) │ │
│ │   1.NP, 2.NP      │ │ Půdorys 1.NP     1:50  │ │    C.01 · Situace         2  │ │                │ │
│ │ Řezy a pohledy    │ │ Řez A            1:50  │ │ ▾ D.1.1  Archit.-stav.       │ │                │ │
│ │   Řez A, Pohled 1 │ │ Pohled 1         1:50  │ │    D.1.1.01 · Půdorys 1.NP 1 │ │                │ │
│ │ Výkresy obkladu   │ │ Nábytek A14 čelo 1:25  │ │    D.1.1.02 · Řezy        2  │ │                │ │
│ │ Výkazy            │ │ …                      │ │ ▾ Atypy                      │ │                │ │
│ └───────────────────┘ └────────────────────────┘ └──────────────────────────────┘ └────────────────┘ │
│ [Nový výkres] [Umístit na výkres]                                                          [Hotovo] │
└───────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Otevře se z lišty (Obsah › ⋯ › Organizátor, klávesa) jako okno přes program (Ardit). V Obsahu se zapne
  záložka **Výkresy** (seznam výkresů po složkách – totéž jako třetí sloupec).
- **Tažení** (Archicad): místo → Pohledy = uložit pohled s nastavením aktivního okna, nebo s výchozím stylem
  sady, když okno otevřené není; místo nebo pohled → výkres = **kresba** na tom výkresu; → na složku nebo
  do prázdna = **nový výkres** s touto kresbou; místo rovnou na výkres = uloží pohled a umístí ho (jeden
  krok Zpět). Totéž tlačítky *Nový výkres* a *Umístit na výkres* a jedním příkazem (AI).
- Ve sloupci Pohledy je měřítko, ve Výkresech počet kreseb; dvojklik otevře pohled / výkres; přejmenování
  dvojklikem na název; Delete smaže (výkres nesmaže pohledy, smazání pohledu na výkrese se zeptá).
- Seznamy patří přepínači sad (koncepce rozhraní, lišta A): ukazují pohledy a výkresy aktivní sady.

### 3.4 Výkresy: složky, číslování, automatické názvy

- **Složka výkresů = část dokumentace** s předponou (C, D.1.1, D.1.2, Atypy …). Číslo výkresu se tvoří samo:
  předpona + pořadí se dvěma číslicemi (**D.1.1.01**), oddělovač a počet číslic jsou nastavení složky.
  Přesun výkresu ve složce čísla přepočítá; číslo jde přepsat ručně (pak se nepřepočítává) a výkres vyřadit
  z číslování (titulní list).
- **Název výkresu** se při první kresbě převezme z názvu pohledu (Půdorys 1.NP); jde přepsat.
- **Název kresby** (titulek pod kresbou) = název pohledu; na výkrese jde přepsat jen pro tento výkres.
- **Měřítko** v razítku: jedno měřítko = „1:50“, víc měřítek = „dle výkresu“. **Formát**: „3×A4“.
  **Výkres X z Y** v rámci složky.

### 3.5 Okno výkresu

```
┌─ okno: [záložky] D.1.1.01 · Půdorys 1.NP ▾        sada: Projekt   formát A4×3 ▾  razítko: Razítko CZ ▾ ─┐
│ ┌──┐ ┌────────────────────────── papír A4×3 naležato ───────────────────────┐ ┌─ Vlastnosti ─────────┐ │
│ │⬉ │ │ ┌──────────────────────────────────────────────────────────────────┐ │ │ Výkres               │ │
│ │⊞ │ │ │  ┌──────────────────────┐   ┌─────────────┐                      │ │ │ Číslo  D.1.1.01 (auto)│ │
│ │T │ │ │  │   Půdorys 1.NP 1:50  │   │  Řez A 1:50 │                      │ │ │ Název  [Půdorys 1.NP]│ │
│ │  │ │ │  └──────────────────────┘   └─────────────┘                      │ │ │ Vypracoval [M. Rosa] │ │
│ │  │ │ │   ① PŮDORYS 1.NP  1:50              ┌──────────────────────────┐ │ │ │ Kontroloval [      ] │ │
│ │  │ │ │                                     │ razítko (vyplněné)       │ │ │ │ Datum vydání, Změna  │ │
│ └──┘ │ └─────────────────────────────────────┴──────────────────────────┘ │ │ ─ Kresba ─────────── │ │
│      └────────────────────────────────────────────────────────────────────┘ │ Pohled: Půdorys 1.NP │ │
│ Stav: tah kresby = posun · přichycení k okrajům, osám, projekční vazbě · Alt = bez │ Titulek ☑ [přepis] │ │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Výkres je **záložka okna** (jako výkres obkladu); otevře se dvojklikem v Organizátoru / Obsahu.
- **Kresba = živý odkaz** na uložený pohled – žádné „Aktualizovat“; když pohled zmizí, kresba je
  zvýrazněná „chybí pohled“. Měřítko, ořez a vzhled patří **pohledu** (jedno místo); změna měřítka v panelu
  kresby změní pohled a program upozorní, je-li pohled i na jiném výkresu.
- Nová kresba se položí do volného místa nad razítko. **Tah** = posun s přichycením k okrajům rámečku,
  okrajům a osám jiných kreseb a k **projekční vazbě** (pohled nad půdorysem, řez vedle); Shift = jen
  svisle / vodorovně; Alt = bez přichycení; šipky 1 mm (Shift 10 mm). Úchopy rámečku kresby = výřez pohledu.
- Kolečko a prostřední tlačítko posouvají a zoomují **papír**, nikdy obsah kresby. Dvojklik na kresbu
  otevře její pohled. **Titulek kresby** (① NÁZEV 1:50) se generuje, jde vypnout a jede s kresbou.
- **Údaje výkresu** (vypracoval, kontroloval, datum vydání, změna, status) se vyplňují u výkresu; výchozí
  hodnoty z informací o projektu.
- **Text** (nástroj T) a **výkaz / legenda** (tabulka v primitivech, vzor rozpiska obkladu) jdou na výkres
  také; legenda dílců skříně = výkaz dílců skříně; seznam výkresů = výkaz výkresů.

### 3.6 Razítko: výchozí české a vlastní kreslené v programu

- **Výchozí razítko „Razítko CZ“** (obvyklá česká rozpiska: logo a kancelář, stavba, místo, investor,
  stupeň, část, název výkresu, číslo výkresu, číslo zakázky, měřítko, formát, datum, změna, vypracoval,
  kontroloval, hlavní projektant + ČKA, místo pro podpis a autorizační razítko) a **„Razítko CZ – studie“**
  (úzký pruh dole). Hodnoty se doplní samy z informací o projektu a z výkresu.
- **Editor razítka** = okno jako výkres, jen bez papíru: 2D nástroje z jádra 2D kresby (čára, obdélník,
  výplň, text, obrázek loga) a nástroj **Pole**: klik → seznam *Vložit pole* s českými názvy po skupinách
  (Projekt, Stavba, Investor, Zpracovatel, Projektanti, Výkres, Kresba, Systém) → do textu se vloží
  `{Název stavby}`, `{Číslo výkresu}`, `{Měřítko}`, `{Výkres X z Y}`, `{Datum}`, `{Hlavní projektant}`…;
  jeden text může mít víc polí a pevný text („Měřítko: {Měřítko}“). Na plátně je vidět **vyplněná hodnota**
  z projektu (přepínač *ukázat názvy polí*); prázdné pole je zvýrazněné (jen na obrazovce).
- **Jedno razítko pro všechny formáty:** razítko je samostatná položka knihovny ukotvená do pravého dolního
  rohu rámečku (Archicad to řeší programováním GDL – my ne). Výkres si volí formát a razítko zvlášť.
- Razítko se ukládá do knihovny projektu a do šablony / kancelářského standardu; *Duplikovat* z výchozího
  je nejrychlejší cesta k vlastnímu.
- Vlastní pole z informací o projektu jsou v seznamu *Vložit pole* také.

### 3.7 Formát a rámeček

Formáty z tabulky (data): A4 na výšku i naležato, A3, A2, A1, A0, A4×3 / ×4 / ×5 / ×6, vlastní; okraje
20 mm vlevo a 10 mm ostatní; rámeček a razítko jsou nová skupina grafiky **Výkresový list** (pera
z nastavení zobrazení, žádné pevné tloušťky – základy 11, 32). *Nejmenší formát* zvolí nejmenší, do kterého
se kresby vejdou.

### 3.8 Výkres atypu skříně

Tlačítko *Výkres atypu* v editoru skříně vytvoří (nebo otevře) výkres ve složce **Atypy**: uložené pohledy
půdorys oříznutý kolem skříně, čelo a svislý řez (vzniknou samy, názvy podle atypu), legenda dílců, text
poznámek, razítko; měřítko 1:25; kresby v projekční vazbě. Kóty patří pohledům (automatické kóty skříně).
Rozšířeno na výkres interiéru místnosti: `docs/navrh-vykres-interieru.md` 4.7 (schváleno 2026-12-11).

### 3.9 AI a příkazy

Každá akce je příkaz s Undo: `project.setInfo`, `view.save`, `sheet.create / update / delete / move`,
`sheet.place` (pohled nebo místo, i „do nového výkresu“), `sheet.moveDrawing`, `sheet.removeDrawing`,
`sheet.setDrawingTitle`, `sheet.addText`, `sheetFolder.create / update`, `titleBlock.create / update /
duplicate`, `titleBlock.addField`, `cabinet.createSheet`; dotazy `project.info`, `sheet.list`,
`sheet.drawings`, `titleBlock.fields`; krok ve scénáři AI: „vytvoř výkres D.1.1 s půdorysem 1.NP a řezem A
vedle a vyplň vypracoval“.

### 3.10 Teď ne (vědomě)

Export (PDF, sady publikování, tisk) – pokyn uživatele; revize a mráčky (jen pole *Změna*); klonované složky
(nové podlaží samo dostane pohled); DXF; import PDF podkladu.

**3D na výkrese** (3D projektu, 3D skříně, jakékoli 3D) jen **vektorově** (čarami), spolu s exportem PDF;
obrázek (rastr) se nedělá – pokyn uživatele 2026-12-11: „není nutné momentálně řešit obrázek, když se
potom bude dělat vektor“, „stejně tak … 3D pohled na skříně, prostě všeobecně 3D“.

## 4. Rozhodl Code (k potvrzení)

1. **Kresba je vždy živá** – bez stavu „změněno“ a bez *Aktualizovat vše* (hlavní stížnost na Archicad).
2. **Pohled smí být na víc výkresech**; panel kresby ukáže „také na D.1.1.05“; značka řezu odkazuje na první.
3. **Měřítko a výřez jsou vlastnosti pohledu**, kresba je nemá podruhé (základ 26).
4. Poloha kresby = bod pohledu (střed výřezu) → bod na papíře v mm; změna výřezu obsah nepohne.
5. **Žádná „předloha předlohy“:** výkres = formát + razítko; razítko ukotvené vpravo dole platí pro všechny
   formáty. Předlohy výkresů (víc razítek, titulní list) až podle potřeby.
6. Pole razítka se zapisují `{Název pole}` česky; uloží se jako klíč pole, takže přejmenování pole v
   informacích o projektu razítko nerozbije.
7. Údaje výkresu (vypracoval, kontroloval, datum vydání, změna, status) patří výkresu s výchozí hodnotou
   z projektu; stupeň a část patří složce výkresů (může se lišit od projektu, např. DPS vedle DPZ).
8. Výkres patří sadě zobrazení; kresba kreslí pohled jeho vlastním stylem (přepisy „jen na výkrese“ se podle
   `navrh-sablony-pohledy.md` nezavádějí).
9. Formát dat: `projectInfo`, `sheets`, `sheetFolders`, `titleBlocks` → `SCHEMA_VERSION` +1 (vývojová fáze).

## 5. Etapy (přepínač `?flags=vykresy`, náhled `nahledy/vykresy` – mění formát dat)

| Etapa | Obsah | Výsledek |
|---|---|---|
| **V1 – informace o projektu** | Sekce ⌂ v pravém panelu, skupiny a pevná pole, vlastní pole, víceřádková pole, logo, uložit / načíst standard, součást šablony; `project.setInfo`, dotaz, krok AI. | Údaje projektu na jednom místě. |
| **V2 – Organizátor a výkresy** | Organizátor (3 sloupce + připravený Export), záložka Výkresy v Obsahu, složky s číslováním, výkres (formát, rámeček, výchozí Razítko CZ vyplněné z projektu), okno výkresu, kresby uložených pohledů (půdorys, řez, pohled, výkres obkladu) s přichycením a projekční vazbou, titulky, údaje výkresu, automatické názvy. | Výkresy s razítkem na obrazovce. |
| **V3 – vlastní razítko a obsah výkresu** | Editor razítka (2D nástroje, logo, Pole), Razítko CZ – studie, text, výkaz a legenda na výkrese, seznam výkresů, *Nejmenší formát*, výkres atypu skříně. | Vlastní razítko; truhlářský výkres skříně. |
| Později | Export (PDF, sady, tisk), revize, klonované složky, DXF. | – |

Souběh: výkresy jsou nová oblast (`project-info/`, `sheet/`, Organizátor). S nábytkem se potkají až ve V3
(*Výkres atypu*); session nábytku do té doby dělá editor a automatické kóty a legendu jako výkaz.
Každá etapa: příkazy + dotazy + krok AI, scéna `?ukazka=vykresy`, nápověda, `kontrola-rozdilu`.
