---
id: povrchove-srafy
nazev: Povrchové šrafy
oddil: Prvky stavby
poradi: 15
---

# Povrchové šrafy

**Povrchová šrafa** kreslí vzhled povrchu materiálu – prkna obkladu, cihelný obklad, dlažbu, tašky, falcovaný
plech – na plochách viditelných v pohledu, ve skutečných rozměrech (mm modelu). Je to jiná šrafa než
**šrafa řezu**: ta je kreslicí (mm na papíře, v každém měřítku stejně hustá) a říká, z čeho je řezaný
materiál; povrchová šrafa je **modelová** – prkno 140 mm je v 1 : 50 i 1 : 100 pořád 140 mm, jen hustší.
Povrchové šrafy dává **povrch** z **knihovny povrchů**. Povrch je jen grafika: barva (u omítek a plechů
odkaz RAL), povrchová šrafa s formátem (dílec, spára, vazba), natočení a případně odkaz na volnou texturu
(CC0). Šrafu řezu ani fyzikální vlastnosti nemá – ty patří materiálu. Zatím jen s přepínačem
`?flags=povrchove-srafy`.

## Jak na to

- **Knihovna povrchů:** asi 60 povrchů ve stromu kategorií – Dřevo (fasády; podlahy a terasy), Beton, Zdivo
  a obklady z cihel, Omítky, Dlažby, Obklady, Kámen, Střešní krytiny, Kov, Sklo, Terén a zeleň, Vlastní;
  navíc **Materiály a úpravy** (povrchy materiálů knihovny a úprav místností).
  Výběr povrchu má **hledání** (stačí „cihla“, „dub“, „RAL 7016“, bez diakritiky). Knihovnu má každý projekt;
  do souboru se ukládají jen použité povrchy a vlastní. AI: `appearance.list` (`q`, `category`).
- **Povrch materiálu:** Editor typů › záložka **Materiály** › vyber materiál › sekce **Povrch** – vyber povrch
  ze stromu (`material.update` › `appearanceId`). Pod výběrem jsou přímo **pole povrchu**: barva, odstín
  NCS / RAL, šrafa, **formát** (šířka, výška, spára, vazba) nebo **rozteč čar**, barva spár a **natočení**
  (`appearance.update`; povrch z knihovny se nejdřív zkopíruje do projektu). Každý materiál knihovny má svůj
  povrch; materiál bez povrchu nabídne **Vytvořit povrch z barvy materiálu** (`appearance.fromMaterial`).
  Šrafa řezu zůstává u materiálu.
- **Sdílený povrch:** pod vzorkem je, kdo povrch používá („Používá: 2 materiály, 1 úprava“). Změna platí
  u všech; **Vlastní kopie** (`appearance.own`) dá materiálu nebo typu úpravy vlastní kopii a změní se jen on.
- **Záložka Povrchy** (Editor typů) je přehled celé knihovny: strom s hledáním, vzorek, pole povrchu,
  přejmenování, **+ Nový povrch** a smazání. Panel **Povrchy** v pravé liště je jen výběr a tažení na
  plochu – tlačítko **Upravit v editoru typů** otevře vybraný povrch v této záložce. Úpravy povrchů
  místností (obklad, malba) mají povrch také, viz [Typy úprav](napoveda:typy-uprav).
- **Vlastní povrch:** `appearance.create` (název, barva, modelová šrafa, kategorie Vlastní). Smazat ho jde
  `appearance.delete`; když ho používá materiál nebo přetřená plocha, chce náhradu. Převzít nastavení má
  část **Povrchy** – vlastní povrchy jdou přenést z jiného projektu nebo šablony.
- **Kde se kreslí:** v pohledech a v řezu za rovinou, na **líci stěny** natočeném k divákovi (materiál krajní
  vrstvy skladby na té straně) a na **rovině střechy** (krytina = poslední vrstva skladby). Okna a bližší
  prvky vzor přeruší. Počátek vzoru je levý dolní roh líce, u střechy začátek okapu (řady tašek od okapu).
- **V půdorysu** se šrafuje, co je vidět shora pod rovinou řezu: horní líc **desky bez místnosti** (terasa,
  chodník – materiál horní vrstvy skladby desky, vzor podél nejdelší hrany obrysu od jejího začátku) a
  **rovina střechy** (řady tašek rovnoběžně s okapem, zhuštěné podle sklonu). Stěny, místnosti a střecha
  nad deskou vzor zakryjí. Střechu shora uvidíš v pohledu s rovinou řezu nad hřebenem.
- **Ve 3D** jsou šrafy na všech plochách těles s materiálem s povrchem (2 mm před lícem, jako spáry
  obkladů) v režimech Materiály, Bílý model a Skryté hrany; ořezový kvádr a řez je oříznou. Tlačítko
  **Povrchové šrafy** ve 3D liště je vypne nebo zapne (`view3d.setSurfacePatterns`), jinak platí styl.
- **Barva ve 3D:** plochu barví povrch – přetřený, jinak výchozí povrch materiálu, jinak barva materiálu.
- **Přetřít jednu plochu:** vyber stěnu, desku nebo střechu › info box › sekce **Povrchy**. Každá vnější
  plocha (líc u reference a protější líc stěny, horní líc desky, roviny střechy) má **Povrch** – „Z materiálu“
  (výchozí povrch materiálu krajní vrstvy), nebo jiný povrch ze stromu (přetření, `surface.paint`; skladba,
  materiál ani tloušťka se nemění) – a **Natočení vzoru** navíc k natočení povrchu (`surface.setPattern`). **Automaticky** přepis smaže (`surface.reset`).
  Přepis drží i po změně prvku (je vztažený k automatickému počátku plochy). Posun počátku a natočení
  podle hrany zatím jen příkazem (`surface.setPattern` › `origin`, `alignEdge`; body dá `surface.originPoints`).
- **Přetáhnout povrch myší:** panel **Povrchy** (vpravo, ikona vzoru) › najdi povrch › chyť ho a táhni do 3D
  okna. Plocha pod kurzorem se podbarví a štítek řekne, co se přetře (např. „Bobrovka → Rovina střechy 1“);
  puštěním se přetře (`surface.paint`, Ctrl+Z vrátí) a ve 3D (režim Materiály) dostane barvu povrchu. Se **Shiftem** se přetřou i ostatní plochy prvku se
  stejným povrchem (obě roviny střechy). Táhnout jde i řádek v panelu **Materiály** – přetře výchozím povrchem
  materiálu. Esc nebo puštění mimo nic nezmění. Půdorys a pohled zatím jen přes info box.
- **Vlastní vzor:** `hatch.create` založí modelovou šrafu (např. prkna 120 mm), `hatch.update` ji upraví;
  vlastní povrch ji pak použije. Modelová šrafa nemůže být šrafou řezu.
- Materiály z knihovny materiálů s výchozím povrchem: Obklad dřevěný fasádní, Terasová prkna, Dlažba
  betonová 600 × 600, Cihelný obklad; krytiny střech (pálená, plechová) ho mají také.

## Zobrazení

Položky kresby **Povrchová šrafa líce** (Stěny), **Povrchová šrafa horního líce** (Desky) a **Povrchová šrafa
krytiny** (Střechy) v nastavení zobrazení – vypnutím šrafy zmizí. Styly Studie a Projekt je kreslí, Elektro ne. Když by čáry na papíře byly
hustší než 0,5 mm (cihelný obklad v 1 : 500), vzor se nekreslí – výkres by zčernal.

## Typické postupy

- **Dřevěná fasáda:** materiál vnější vrstvy stěny = Obklad dřevěný fasádní (načti z knihovny) – v pohledech
  se objeví svislá prkna po 140 mm; natočení 90° je položí vodorovně.
- **Štít jiným obkladem:** vyber štítovou stěnu › Povrchy › Protější líc (nebo líc u reference – ten, který je
  venku) › Povrch › hledej „cihla“ › Lícová cihla červená. AI: `surface.faces` (plocha s normálou ven),
  `appearance.list` a `surface.paint`.
- **Plechová střecha:** panel Povrchy › hledej „plech“ › Plech na stojatou drážku antracit › táhni se Shiftem
  na střechu ve 3D (obě roviny najednou). Nebo vyber střechu › Povrchy › každá rovina › Povrch.
- **Terasa kolmo k domu:** vyber desku terasy › Povrchy › Horní líc › Natočení vzoru 90.
- Vyzkoušej [ukázku](ukazka:povrchove-srafy) a [knihovnu povrchů](ukazka:knihovna-materialu).

## Související

[Materiály](napoveda:materialy)
