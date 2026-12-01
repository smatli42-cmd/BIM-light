# Návrh BIM ikon – co má který symbol znázorňovat (potvrzeno uživatelem 2026-12-01)

Po přepnutí v programu uživatel 2026-12-01: „Ikony jsou v pořádku.“

Podle pravidel stylu (`docs/koncepce-rozhrani.md`, část 6a): BIM ikona ukazuje prvek tak, jak ho architekt
kreslí ve výkresu (půdorys nebo řez), 2D, bez výplní, 3–5 tahů. Galerie: `…/BIM-light/#ikony`
(Nastavení ▸ Galerie ikon); nahoře v rámečku se varianta vybere klikem, jde přidat vlastní SVG a volbu zkopírovat
(Kopírovat volbu) do chatu.

## Krok 1 (2026-11-30) – hotovo

- Obecné akce převzaté z Lucide (38 ikon): výběr, přesun, kopie, otočit, zrcadlit, měřítko, hledat, zpět,
  znovu, soubor (nový, otevřít, uložit, export), motiv, nápověda, přiblížení, oko, mřížka, vrstvy, magnet,
  žárovka, ruka, okna, obsah, tabulka, tužka, zavřít, šipky sekcí, info, zámek, nastavení.
- BIM ikony beze změny; níže návrh. Po výběru směru se překreslí všechny BIM ikony najednou (krok 2).

## Krok 2 (2026-12-01) – návrh k odsouhlasení

Volba uživatele: Deska dnes, Trám C, Vikýř A (zvětšit vikýř), Místnost C, Dveře / Kóta / Úhel / Popis skladby /
Elektro dnes; poznámky: Stěna = obdélník s šikmou šrafou, Okno = pohled zepředu dělený na 4, Otvor = dva
šrafované kusy stěny a prázdný otvor, Střecha = dvojitá čára, Řez = šipky a tečky mezi nimi, Pohled = domek bez
oken a šipka z boku, Výšková kóta bez čárky nahoře. Nakresleno v `apps/sandbox/src/ui/icons/drafts.ts`
(N1 + obměny N2, N3), v galerii nahoře; po souhlasu se přenese do `paths.ts`.

## Krok 3 (2026-12-01) – potvrzeno a přepnuto v programu

Uživatel schválil (Kopírovat volbu): Stěna N3, Okno N2, Otvor N3, Střecha N1, Řez N1, Pohled N1, Výšková kóta N2,
Trám N3, Vikýř N2, Místnost N2; Deska, Dveře, Kóta, Úhel, Popis skladby, Elektro beze změny. Poznámka k vikýři:
„střechy vikýře směrem dolů, ne nahoru“ – stříška vikýře má spád od hlavní střechy dolů k čelu, s přesahem
(hlavní střecha strmější, aby se vikýř vešel velký). Tvary jsou v `apps/sandbox/src/ui/icons/paths.ts`
(komentáře „podle volby uživatele 2026-12-01“). Návrh k odsouhlasení a výběr variant z galerie odstraněny;
galerie `#ikony` ukazuje jen platné ikony.

## Historie: první kolo variant (2026-11-30)

| Ikona | Problém dnes | A | B | C |
| --- | --- | --- | --- | --- |
| Deska | jediná šikmá (3D) ikona | řez: deska na dvou stěnách | půdorys: obrys se šrafou v rohu | řez: deska se skladbou |
| Trám | stejný trojúhelník jako Vikýř a Střecha | průřez s křížkem (ČSN) | krokev v pohledu | vazba bez kleštiny |
| Vikýř | trojúhelník přebije vikýř | řez: střecha + pultový vikýř | pohled: střecha s vikýřem a oknem | půdorys: hřeben a vikýř |
| Místnost | čáry uvnitř nic neříkají | obrys s křížem | obrys s popisem | tvar L s popisem |

Doporučení Code: **Deska A, Trám A, Vikýř A, Místnost B** – řezová logika je v paletě nejčitelnější
a odliší prvky, které se v půdorysu kreslí podobně.

## Seznam BIM ikon – co má znázorňovat (návrh pro krok 2)

**Nástroje prvků (paleta C)**

- **Stěna** – úsek stěny v půdorysu: dvě rovnoběžky a čela (dnes dobře; zrušit prostřední osu).
- **Okno** – stěna (dvě rovnoběžky) přerušená oknem: rám v líci a tenká čára skla (ČSN půdorys okna),
  místo dnešního obdélníku se šipkou.
- **Dveře** – stěna s otvorem, křídlo a čtvrtkruh otevírání (ČSN), místo dnešní „skříně“ s klikou.
- **Otvor** – stěna s otvorem a úhlopříčkou přes otvor (výklenek / prostup, ČSN 01 3420).
- **Deska, Trám, Vikýř, Místnost** – podle výběru výše.
- **Střecha** – řez sedlovou střechou (dvě šikmé čáry s přesahem přes zdi), bez domečku s dveřmi.
- **Řez** – čára řezu s tlustými konci a šipkami pohledu (ČSN značka řezu), bez obdélníku vedle.
- **Pohled** – šipka pohledu s kroužkem (značka pohledu), odlišit od Řezu.
- **Kóta** – kótovací čára s šikmými čárkami (ČSN), ne šipkami; odkazové čáry svisle.
- **Úhel** – dvě ramena a oblouk s čárkami na koncích.
- **Výšková kóta** – rovnostranný trojúhelník na vodorovné čáře (ČSN značka výšky), číslo jen čárou.
- **Popis skladby** – odkazová čára se šikmým zalomením a 3 vodorovné řádky popisu.
- **Elektro** – zásuvka v půdorysu (půlkruh s čárou, ČSN) pro nástroj Elektro; dnes žárovka z Lucide.

**Metody a tvary (info box D)** – jednotně: obrys tvaru tenkou čarou, body kroužky r 1,2, aktivní hrana
nebo směr jedinou šipkou. Stěna obdélník / oblouk / z čáry, deska mnohoúhelník / obdélník / natočená /
podle stěn / podle místnosti, tvary střech (valbová, sedlová, polovalbová, pultová) v půdorysu
s hřebeny a úžlabími jako dnes – jen sjednotit okraj 2 a rozměr obrysu (3–21).

**Úpravy BIM (lišta B)** – Do rohu, Prodloužit, Oříznout, Rozdělit, Spojit prvky, Bourat: vždy „prvek =
čára, hranice = svislá čára“, výsledek šipkou nebo křížkem; Bourat = stěna s čárkovanou výplní (ČSN bourání).

**Zobrazení a panely (BIM pojmy)** – Podlaží (tři vodorovné čáry s výškovou značkou místo vrstev
v perspektivě), Fáze, Šrafy, Typy stěn (skladba = pruhy), Materiály, Pera, Tloušťka čar, Průchozí materiál,
Izolovat, Odhalit, Konstrukční zobrazení: zkontrolovat v galerii, aby se nepletly s Lucide ikonami.

**Nepoužité ikony (rezerva)** – výběr rámečkem, přiblížit výběr / oknem, ořezový kvádr, oko, rovina řezu,
šrafa, detail, tužka, soubor (nový / otevřít / uložit / export), nastavení, zámek: ponechat pro připravené
funkce, nebo smazat (rozhodne uživatel).
