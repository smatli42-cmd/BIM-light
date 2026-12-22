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

- **Otevřít:** pravá lišta › Editor typů › záložka **Materiály**, nebo panel Materiály › **Editor materiálů…**,
  nebo **„…“** vedle kteréhokoli výběru materiálu.
- **Vlevo** jsou materiály projektu po kategoriích s náhledem šrafy a λ („bez λ“ = neurčeno); nahoře hledání.
  **+ Nový** založí „Nový materiál“ v kategorii vybraného materiálu (`material.create`).
  **Načíst z knihovny…** ukáže uprostřed materiály knihoven, které projekt nemá (základní knihovna, úpravy
  povrchů, střechy, trámy); zaškrtni a dej **Načíst vybrané** – jeden příkaz `material.load`, jeden krok Zpět.
  Načtený materiál je kopie s odkazem na původ v knihovně.
- **Uprostřed** je náhled šrafy v barvách materiálu, barva ve 3D a fyzikální vlastnosti.
- **Vpravo** jsou vlastnosti; každá změna pole je jeden příkaz `material.update` a jeden krok Zpět. Změna šrafy
  nebo barvy se hned projeví ve všech skladbách s materiálem. **Použití** říká, kolik prvků a skladeb materiál
  má. **Duplikovat** založí „… (kopie)“ (šrafa zůstane sdílená). **Smazat**: nepoužitý zmizí hned, používaný
  chce **náhradu** – všechna místa dostanou náhradní materiál (`material.delete`).

## Tlačítko „…“ u výběru materiálu

U materiálu vrstvy (stěny, desky, střechy), trámu, úpravy povrchu, podbití přesahu střechy, schodiště
a jeho dílů, překladu okna i ve vrstvách vybrané stěny je vedle seznamu **„…“**. Otevře záložku Materiály
s tím materiálem a nahoře lištu **Použít „…“ / Zpět bez změny**. Materiál můžeš založit, načíst z knihovny
nebo upravit a pak dát **Použít**: zapíše se stejným příkazem, jako bys ho vybral ze seznamu, a okno se vrátí,
odkud jsi přišel. **Esc** = zpět bez změny.

## Typické postupy

- **Další malba jiné barvy:** v záložce Materiály vyber Malba bílá › **Duplikovat** › přejmenuj a změň barvu;
  pak v typu úpravy (záložka Povrchy) u materiálu „…“ › vyber novou malbu › Použít.
- **Materiál pro novou skladbu:** v záložce Stěny u vrstvy ve výběru materiálu **Materiály…** › **Načíst z knihovny…** (např. Tepelná izolace
  XPS) › Použít.

## Přidat materiál do knihovny programu

Knihovna je data v `packages/core/src/material/library/` po skupinách (zdivo, beton, izolace,
dřevo, omítky, kovy a sklo, zeminy – každá svůj soubor). Nový materiál = jeden řádek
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
