---
id: materialy
nazev: Materiály
oddil: Prvky stavby
poradi: 14
skupiny: [Materiál]
---

# Materiály

**Materiál** říká, z čeho je vrstva skladby, trám, schodiště, úprava povrchu nebo podbití: má **název**
(v projektu jedinečný), **kategorii**, **barvu** (3D, z ní se odvodí 2D barvy), **šrafu** (odkaz do knihovny
šraf – šrafa je jen tvar, barvu má materiál), **prioritu spojování** a nepovinné fyzikální vlastnosti pro
budoucí výpočet skladby (U, kondenzace podle ČSN 73 0540):

- **λ** – tepelná vodivost [W/(m·K)], jak dobře materiál vede teplo (čím menší, tím lépe izoluje),
- **ρ** – objemová hmotnost [kg/m³],
- **c** – měrná tepelná kapacita [J/(kg·K)], kolik tepla materiál pojme,
- **μ** – faktor difuzního odporu [–], kolikrát hůř než vzduch propouští vodní páru.

**Kategorie Povrchové úpravy** má materiály úprav povrchů (malby, štuková omítka, obklady, dlažby, vinyl,
kazety podhledu) – úprava nemá tloušťku a v řezu se nešrafuje (výchozí „bez šrafy“), v prioritách spojování
je nejníž s omítkami. Jádrová omítka do skladby zůstává v kategorii **Omítky**.

Prázdné pole = neurčeno. Materiály z knihovny mají **orientační tabulkové hodnoty** obecných druhů
(ČSN 73 0540-3); pro výpočet konkrétní skladby je přepiš hodnotami výrobce.

## Záložka Materiály

Otevře ji panel vpravo › **Knihovna › Materiály** › **Editor materiálů…**, záložka **Materiály** v Editoru typů, nebo
výběr materiálu u prvku (níže). Seznam, náhled a sekce popisuje [Editor typů – povrchy a materiály](napoveda:typy-povrchu).

- **Nový ▾** založí prázdný materiál (`material.create`), nebo načte víc materiálů z knihovny najednou
  (`material.load`, jeden krok Zpět). Načtený materiál je kopie s odkazem na původ.
- Každá změna pole je jeden příkaz `material.update` a hned se projeví ve všech skladbách s materiálem.
- **⋯** materiál smaže; používaný chce **náhradu** a všechna místa ji dostanou (`material.delete`).

## Z výběru materiálu

V Editoru typů (vrstvy, trámy, úpravy povrchů, podbití, schodiště a zábradlí) je poslední volba seznamu
**Materiály… (nový, z knihovny)**. U vrstev vybrané stěny, schodiště v info boxu, překladu okna a obložení střešního okna
je vedle seznamu tlačítko **„…“**. Obojí otevře záložku Materiály
s tím materiálem a nahoře lištu **Použít „…“ / Zpět bez změny**. Materiál můžeš založit, načíst z knihovny
nebo upravit a pak dát **Použít**: zapíše se stejným příkazem, jako bys ho vybral ze seznamu, a okno se vrátí,
odkud jsi přišel. **Esc** = zpět bez změny.

## Typické postupy

- **Další malba jiné barvy:** v záložce Materiály vyber Malba bílá › **Duplikovat** › přejmenuj a změň barvu;
  pak v typu úpravy (záložka Úpravy povrchů) v seznamu materiálů **Materiály… (nový, z knihovny)** › vyber novou malbu › Použít.
- **Materiál pro novou skladbu:** v záložce Stěny u vrstvy v seznamu materiálů **Materiály… (nový, z knihovny)** › **Nový ▾** › zaškrtni v knihovně (např.
  Tepelná izolace XPS) › Načíst vybrané › Použít.

## Přidat materiál do knihovny programu

Knihovna je data v `packages/core/src/material/library/` po skupinách (zdivo, beton, izolace,
dřevo, omítky, kovy a sklo, zeminy, sanita – každá svůj soubor). Nový materiál = jeden řádek
`lib(klíč, název, kategorie, šrafa, barva, [λ, ρ, c, μ])` ve skupině; klíč i název musí být v knihovně
jedinečné, šrafa z knihovny šraf, barva `#rrggbb`. Test `material/library.test.ts` hlídá chyby. Do nového
projektu se kopíruje jen základní sada (`NEW_PROJECT_KEYS`), ostatní se načítá z knihovny.

## Hromadně přes AI

Víc materiálů najednou (např. přepsaných ze snímků jiného programu) přidá AI jedním příkazem
`material.createMany`: seznam položek se stejnými poli jako `material.create` (povinné název, kategorie,
barva, šrafa z `hatch.list`; volitelně λ, ρ, c, μ, poznámka). Názvy musí být jedinečné; když jedna položka
neprojde, nevytvoří se nic a chyba řekne kterou. Celé přidání je jeden krok Zpět. Co je v knihovnách,
ukáže dotaz `material.library`, materiály projektu `material.list`. Vyzkoušej [ukázku](ukazka:materialy).

## Příkazy

<!-- generuje: prikazy Materiál -->
