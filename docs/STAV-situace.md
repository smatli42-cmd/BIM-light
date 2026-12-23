# STAV – situace

Návrh `docs/navrh-situace.md` (schváleno 23. 12. 2026), maketa v jeho kap. 10. Přepínač `?flags=situace`, ukázka
`?ukazka=situace`, nápověda *Situace*.

## Hotovo – S1 situace s parcelami, čísly a snímkem (2026-12-23, SCHEMA 156, čeká na schválení)

- **Jádro:** `site-plan/` (kresba, rozmístění čísel, podklady, sousední pozemky, porovnání změn), pohled `kind: 'site'`
  s nastavením `sitePlan` (podklady a posunutá čísla). Kresba nově umí obrázek (`drawing`), v PDF, SVG i na plátně.
- **Příkazy:** `situace.create`, `situace.setBackdrops`, `situace.setFrame`, `situace.moveNumber`, `site.setParcels`,
  `site.setParcelRole`, `site.addBackdrop`, `site.replaceBackdrop`, `site.removeBackdrop`. Dotazy `site.parcels`,
  `site.sources`. AI stahuje nástrojem mostu `site_fetchBackdrops`.
- **Okno:** `ui/site/` (plátno, info box, Přidat podklady `add.ts`, Zkontrolovat `check.ts`), výběr a tažení čísla
  `interaction/site/`. Události plátna jsou společné s řezem (`interaction/canvas-events.ts`).

## Naměřeno

Praha, Riegrovy sady, okno 1600 × 950 bez grafické karty, 23. 12. 2026:

| Výkres | Výřez | Přibude do projektu | Stažení | Posun pohledu |
| --- | --- | --- | --- | --- |
| C.1 1 : 2000 | 780 × 554 m, 549 parcel | 1,0 MB | asi 1 s | 33 ms na snímek (30 za sekundu) |
| C.2 1 : 500 | 195 × 138 m | 0,45 MB | asi 1 s (poprvé 4 s) | 17 ms (60 za sekundu) |
| C.3 1 : 200 | 113 × 80 m | 0,15 MB | asi 1 s | 17 ms (60 za sekundu) |

Ukázka má 0,26 MB. Větší výřez si vyžádá až uživatel tažením za roh; kolik přibude, okno ukáže předem (nejvýš 4096 px
na stranu, asi 6 MB).

## Rozhodl Code (k potvrzení)

1. **Rozsah S1 podle kap. 8**, ne podle tabulky „hned“: topografická mapa, názvy ulic, DXF katastru, vrstevnice, odstupy
   a tabulka pozemků jsou S2 a v oknech se neukazují.
2. **Čísla se na obrazovce z dálky zvětší**, aby šla přečíst (jako na maketě). Na papíře platí 2 mm. Co by se při tom
   krylo, se na obrazovce vynechá a po přiblížení se ukáže.
3. **Posunuté číslo** se pamatuje v S-JTSK u pohledu, na centimetry. Posun domu ani projektu ho nepohne.
4. **Sousední pozemek** = společná hranice aspoň 0,3 m; dotyk rohem nestačí. Program ho jen nabídne.
5. **Nový snímek** se zapne jen v situaci, ze které jsi ho přidal, v ostatních je v seznamu vypnutý.
6. **Stáhnout nastaví pohledu výřez i měřítko** podle zvoleného výkresu. Všechno je jeden krok Zpět.
7. **Severka a zdroj** jsou na obrazovce v rohu okna a ve spodní liště, na papíře v kresbě.
8. **Mapa v okně Přidat** ukáže snímky a parcely, které projekt má. Širší okolí až po stisku *Ukázat mapu*, protože
   bez něj nesmí odejít žádný dotaz.
9. **Zkontrolovat** se ptá ČÚZK hned po stisku. Rozdíl řekne slovy, v kresbě ho neukazuje.
10. **Situace má vlastní záložku.** Kreslicí nástroje v ní nepracují, stavba se kreslí v půdorysu.
11. **Tisk bez internetu:** část programu pro PDF se načte předem, jakmile se otevře situace. Bez toho by první export
    po odpojení selhal.
12. **Vlastní parcela** (ne z ČÚZK) při novém stažení zůstane, i když ji katastr nezná.
13. **Velikost čísla a lem** jsou místní úprava pohledu, výchozí hodnotu má styl Situace.
14. **Zamčená situace** úpravy odmítne stejně jako jiné zamčené pohledy; *Přidat* to řekne dřív, než se něco odešle.
15. **Delete a šipky v situaci nic nedělají**, i když je ve vedlejším okně něco vybrané.
16. **Vzdálený druhý výřez parcel** se s prvním neslučuje; *Zkontrolovat* pak hlídá ten novější.

## Zatím nejde

- Etapy S2 až S5: DXF katastru, topografická mapa, ulice, vrstevnice, odstupy, sítě, ochrany v místě, okolní domy.
- Vlastní obrázek jako podklad a otočení situace podle domu.
