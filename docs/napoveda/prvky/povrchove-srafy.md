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
Zatím jen s přepínačem `?flags=povrchove-srafy`.

## Jak na to

- **Materiálu přiřaď povrchovou šrafu:** Editor typů › záložka **Materiály** › vyber materiál › sekce
  **Povrchová šrafa** – šrafa ze skupiny **Povrchy** (prkna, palubky, dlažba, cihelný obklad, fasádní desky,
  tašky, plech), **natočení** (0° nebo 90°, prkna vodorovně / svisle), pero a barva čar (prázdné = podle
  položky kresby a barvy materiálu). Každá změna je jeden příkaz `material.update`.
- **Kde se kreslí:** v pohledech a v řezu za rovinou, na **líci stěny** natočeném k divákovi (materiál krajní
  vrstvy skladby na té straně) a na **rovině střechy** (krytina = poslední vrstva skladby). Okna a bližší
  prvky vzor přeruší. Počátek vzoru je levý dolní roh líce, u střechy začátek okapu (řady tašek od okapu).
- **V půdorysu** se šrafuje, co je vidět shora pod rovinou řezu: horní líc **desky bez místnosti** (terasa,
  chodník – materiál horní vrstvy skladby desky, vzor podél nejdelší hrany obrysu od jejího začátku) a
  **rovina střechy** (řady tašek rovnoběžně s okapem, zhuštěné podle sklonu). Stěny, místnosti a střecha
  nad deskou vzor zakryjí. Střechu shora uvidíš v pohledu s rovinou řezu nad hřebenem.
- **Ve 3D** jsou šrafy na všech plochách těles s materiálem s povrchovou šrafou (2 mm před lícem, jako spáry
  obkladů) v režimech Materiály, Bílý model a Skryté hrany; ořezový kvádr a řez je oříznou. Tlačítko
  **Povrchové šrafy** ve 3D liště je vypne nebo zapne (`view3d.setSurfacePatterns`), jinak platí styl.
- **Přetřít jednu plochu:** vyber stěnu, desku nebo střechu › info box › sekce **Povrchy**. Každá vnější
  plocha (líc u reference a protější líc stěny, horní líc desky, roviny střechy) má **Materiál** – „Z vrstvy“,
  nebo jiný materiál (přetření, `surface.paint`; skladba ani tloušťka se nemění) – a **Natočení vzoru**
  navíc k natočení materiálu (`surface.setPattern`). **Automaticky** přepis smaže (`surface.reset`).
  Přepis drží i po změně prvku (je vztažený k automatickému počátku plochy). Posun počátku a natočení
  podle hrany zatím jen příkazem (`surface.setPattern` › `origin`, `alignEdge`; body dá `surface.originPoints`).
- **Vlastní vzor:** `hatch.create` založí modelovou šrafu (např. prkna 120 mm), `hatch.update` ji upraví.
  Modelová šrafa nemůže být šrafou řezu.
- Materiály z knihovny s povrchovou šrafou: Obklad dřevěný fasádní, Terasová prkna, Dlažba betonová
  600 × 600, Cihelný obklad; krytiny střech (pálená, plechová) ji mají také.

## Zobrazení

Položky kresby **Povrchová šrafa líce** (Stěny), **Povrchová šrafa horního líce** (Desky) a **Povrchová šrafa
krytiny** (Střechy) v nastavení zobrazení – vypnutím šrafy zmizí. Styly Studie a Projekt je kreslí, Elektro ne. Když by čáry na papíře byly
hustší než 0,5 mm (cihelný obklad v 1 : 500), vzor se nekreslí – výkres by zčernal.

## Typické postupy

- **Dřevěná fasáda:** materiál vnější vrstvy stěny = Obklad dřevěný fasádní (načti z knihovny) – v pohledech
  se objeví svislá prkna po 140 mm; natočení 90° je položí vodorovně.
- **Štít jiným obkladem:** vyber štítovou stěnu › Povrchy › Protější líc (nebo líc u reference – ten, který je
  venku) › Materiál = Obklad dřevěný fasádní. AI: `surface.faces` (plocha s normálou ven) a `surface.paint`.
- **Terasa kolmo k domu:** vyber desku terasy › Povrchy › Horní líc › Natočení vzoru 90.
- Vyzkoušej [ukázku](ukazka:povrchove-srafy).

## Související

[Materiály](napoveda:materialy)
