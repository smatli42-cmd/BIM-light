# BIM-light – Maketa: terén v modelu

**Stav: návrh ke schválení (2026-12-23).** Maketa:
[artifact](https://claude.ai/artifact/6emxR8UvnJGXARZ9ReMJbY) – plátno se 14 obrazovkami. Popis chování, etapy
a otázka jsou v `navrh-teren.md`. Jen maketa, žádný kód programu.

**Co je skutečné a co vymyšlené.** Výšky, letecký snímek a hranice parcel v průvodci jsou z veřejného místa: Riegrovy
sady v Praze (© ČÚZK, 2026, CC BY 4.0, upraveno). Dům, řešený pozemek, body geodeta a parcely na výkrese situace jsou
vymyšlené. Vrstevnice, řez, svahy a objemy jsou z těch výšek opravdu spočítané, ne namalované.

## 1. Obrazovky

Rozměr 1366 × 768 px. „Živě“ = přepínače fungují v režimu Prototyp.

| Soubor | Co ukazuje | Živě |
| --- | --- | --- |
| `Main` | Vložit terén, krok 1: adresa, čtverec okolí na mapě, co stáhnout, náhled, zdroj a přesnost | velikost 100 / 200 / 300 m |
| `PR2` | krok 2: seznam bodů, sloupce v hlavičce tabulky, co program přečetl, věta pro geodeta | – |
| `PR3` | krok 3: body nad snímkem, rozdíl výšek, poloha domu, profil napojení na okolí | osy Y, X / X, Y; plynule / bez úprav |
| `PR4` | ČÚZK neodpovídá (tmavý motiv) | – |
| `PU1` | půdorys s vrstevnicemi, vybraný terén, info box, kóty RT a UT u rohů | rostlý / upravený / oba; interval 0,25 / 0,5 / 1 m |
| `PU2` | plošina: obrys, svahy, výkop a násyp barevně, objemy | výška −0,150 / −0,600 / −1,050 |
| `RE1` | řez domem ve svahu | rostlý, upravený, šrafa, výkop a násyp, jáma |
| `RE2` | pohled od zahrady, čára terénu u paty fasády | – |
| `RE3` | stavební jáma a výkaz zemních prací | – |
| `D1`, `D2` | 3D s domem, světlý a tmavý motiv | upravený / rostlý / snímek / výkop a násyp |
| `SI1`, `SI2` | koordinační situace na výkrese A2, 1 : 200, bez snímku a se snímkem | parcely, vrstevnice, snímek |
| `ZN1` | list čar a značek | – |

## 2. Míry a vzhled

Okno programu, písmo, barvy a prvky jsou z `maketa-editor-typu.md` a `prirucka-vzhledu.md`, nové jsou jen tyto:

| Věc | Hodnota |
| --- | --- |
| Okno průvodce | 94 % šířky, výška okna − 60 px; vlevo 352 px, vpravo 334 px, mapa zbytek; hlava 52 px, pata 58 px |
| Rámeček okolí | modrá 2,2 px s bílým lemem, zbytek mapy ztmavený na 42 % |
| Body geodeta | žlutý kroužek 6,6 px s tmavým obrysem, vyřazený červený |
| Vrstevnice | hnědá `#8a5a2b`, pero 0,13; každá pátá pero 0,35 a popis v přerušení |
| Původní vrstevnice pod úpravou | šedá, čárkovaně |
| Svah | šedé čárky od horní hrany, dlouhá a krátká střídavě; konec svahu čárkovaně |
| Násyp / výkop | modrá `#5b9bf0` na 34 % / oranžová `#f0913a` na 42 % |
| Terén v řezu | upravený plně, pero 0,50; rostlý čárkovaně, pero 0,25; šrafa zeminy v pruhu 5 mm |
| Hranice pozemku | červená `#c62828`, v situaci plně, v půdorysu čerchovaně |

Barvy a pera jsou výchozí hodnoty stylu, v kódu nesmí být napevno (základy 11 a 32).

**Info box terénu** (zleva 281 px): Podklad · Vrstevnice · Úpravy terénu · Objemy · Poloha · Vzhled. Otevřené jsou první
dvě sekce, ostatní mají souhrn v řádku. Ve 3D přibude sekce „Ve 3D“. V řezu a pohledu, když není nic vybráno, je sekce
„Terén v řezu“ nebo „Terén v pohledu“.

**Nástroje v paletě:** Terén a Výkop v oddílu Modelovat.

## 3. Co maketa zjednodušuje

- Přepínače ve 3D vyměňují hotové obrázky. V programu se budou kombinovat.
- Hranici zaměření a rohy plošiny nejde v maketě táhnout, mapu nejde posouvat.
- Výkaz `RE3` odečítá ornici, dům a základy, proto se násyp (199 m³) liší od prostého porovnání terénů u plošiny
  (186 m³).
- Profil napojení v `PR3` má zvětšené výšky a vymyšlený rozdíl 0,45 m, aby byl přechod vidět.
- Tmavý motiv je ukázaný u `PR4` a `D2`; zkontrolovaný je i u ostatních oken.

## 4. Zdroj makety

Skripty, stažená data a snímky jsou ve společné složce poznámek koordinátora, podsložka `teren-maketa/`:
`stahni.mjs` (data ČÚZK), `teren.mjs` (výpočty), `r3d.mjs` (3D), `kresby.mjs`, `okna.mjs`, `build.mjs` (sestavení),
`shot.cjs` a `klik.cjs` (snímky a kontrola přetečení), `pruzkum.md` (plné znění obou průzkumů).
