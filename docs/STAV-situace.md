# STAV – situace

Návrh `docs/navrh-situace.md` (schváleno 23. 12. 2026), maketa v jeho kap. 10. Zapnuto natrvalo 23. 12. 2026, ukázka
`?ukazka=situace`, nápověda *Situace*.

## Hotovo – S1 situace s parcelami, čísly a snímkem (2026-12-23, SCHEMA 157, schváleno)

- **Jádro:** `site-plan/` (kresba, rozmístění čísel, podklady, sousední pozemky, porovnání změn), pohled `kind: 'site'`
  s nastavením `sitePlan` (podklady a posunutá čísla). Kresba nově umí obrázek (`drawing`), v PDF, SVG i na plátně.
- **Příkazy:** `situace.create`, `situace.setBackdrops`, `situace.setFrame`, `situace.moveNumber`, `site.setParcels`,
  `site.setParcelRole`, `site.addBackdrop`, `site.replaceBackdrop`, `site.removeBackdrop`. Dotazy `site.parcels`,
  `site.sources`. AI stahuje nástrojem mostu `site_fetchBackdrops`.
- **Okno:** `ui/site/` (plátno, info box, Přidat podklady `add.ts`, Zkontrolovat `check.ts`), výběr a tažení čísla
  `interaction/site/`. Události plátna jsou společné s řezem (`interaction/canvas-events.ts`).

## Hotovo – S2 výkresy C.1, C.2 a C.3 (2026-12-24, SCHEMA 161, schváleno, v `main`)

Ukázka `?ukazka=situace-vykresy`. Bez přepínače: měnil se formát dat. Schváleno 24. 12. 2026. Další etapa je S3.

- **Předvolby** jsou data (`site-plan/presets.ts`), nastaví podklady, vzhled, měřítko a výřez pohledu:
  `situace.applyPreset`, `situace.setUp` (sever / podle domu), `situace.createSheet` (list s legendou nad razítkem).
- **Nové podklady:** katastrální mapa z DXF katastrálního území (`terrain/cuzk/dxf-map.ts`), názvy ulic a adresy, topografická
  mapa, obrázek katastrální mapy, vrstevnice z terénu, barvy pozemků. Příkazy `site.setCadastre`, `site.setNames`.
- **Stažení** (`site-plan/download.ts`) mají společné okno *Přidat podklady* a nástroj mostu `site_fetchBackdrops`.
- **Odstupy** (`site-plan/setbacks.ts`) jsou kóty počítané z modelu, dotaz `site.setbacks`.
- **Tabulka pozemků** je výkaz se zdrojem `plots`, **legenda** výkaz `site-legend`. Ruční údaje ukládá `site.updateParcel`.

## Hotovo – S3 sítě, polohopis a přípojky (2026-12-25, SCHEMA 165, schváleno, v `main`)

Ukázka `?ukazka=situace-site`. Bez přepínače: měnil se formát dat. Schváleno 25. 12. 2026. Další etapa je S4.

- **Obrázky z technické mapy** (`terrain/cuzk/technical-map.ts`): `SiteImage.kind` `survey` a `network` s druhem `layer`.
  Každý druh je samostatný podklad. Upozornění a věta na výkrese: `site-plan/networks.ts`.
- **Údaje o síti:** v okně `ui/site/network-info.ts`, pro AI nástroj mostu `site_networkInfo`. Neukládají se.
- **Přípojky** `site.utilities` v modelu: příkazy `site.addUtility`, `site.updateUtility`, `site.deleteUtility`, dotaz
  `site.utilities` (délka, pásmo, pozemky). Pásma jsou data `site-plan/zones.ts`, kresba `draw-utilities.ts`.
- **Kreslení** `interaction/site/utility-tool.ts` (společný `DraftEngine`), úpravy `utility-edit.ts` (`PlaneDrag`),
  přichycení `plan-snap.ts`.
- **Přenos:** PDF má vrstvy *Inženýrské sítě*, *Polohopis* a *Přípojky*, IFC potrubí a kabel (`IfcPipeSegment`,
  `IfcCableSegment`).

## Hotovo – S4 ochrany a omezení v místě (2026-12-25, SCHEMA 168, schváleno, v `main`)

Ukázka `?ukazka=situace-omezeni`. Bez přepínače: měnil se formát dat. Schváleno 25. 12. 2026. Další etapa je S5.

- Okno *Ochrany a omezení v místě* podle makety `OM1`, otevírá se z info boxu situace. 13 řádků, 34 dotazů na 5 serverů.
- Příkazy `site.setLimits` a `situace.placeLimits`, dotaz `site.limits`, nástroj mostu `site_fetchLimits`.
- Výkaz *Ochrany a omezení v místě* na výkrese: zdroj a den u řádku, pod ním upozornění.
- V okně širokém pod 1280 px jde údaj pod název druhu, aby se nepřekrýval se zdrojem.

## Ověřeno před S3 (25. 12. 2026)

**Ochranná pásma** v úplném znění na zakonyprolidi.cz. V programu jsou jako data (`site-plan/zones.ts`).

| Vedení | Na každou stranu | Předpis |
| --- | --- | --- |
| Vodovod, kanalizace do DN 500 včetně / nad | 1,5 m / 2,5 m od líce potrubí | 274/2001 Sb. § 23 odst. 3 |
| totéž nad DN 200 a dno hlouběji než 2,5 m | o 1,0 m víc | 274/2001 Sb. § 23 odst. 3 |
| Elektřina v zemi do 110 kV včetně / nad | 1 m / 3 m od krajního kabelu | 458/2000 Sb. § 46 odst. 5 |
| Elektřina nadzemní do 1 kV | pásmo nemá | 458/2000 Sb. § 46 odst. 3 |
| Nadzemní 1–35 kV: holé / izolované / závěsný kabel | 7 / 2 / 1 m od krajního vodiče | 458/2000 Sb. § 46 odst. 3 |
| Nadzemní 35–110 kV: holé / izolované | 12 m / 5 m | 458/2000 Sb. § 46 odst. 3 |
| Plynovod i přípojka do 4 bar: v zastavěném území / mimo | 1 m / 2 m | 458/2000 Sb. § 68 odst. 2 |
| Plyn 4–40 bar / nad 40 bar | 2 m / 4 m | 458/2000 Sb. § 68 odst. 2 |
| Teplo | 2,5 m od zařízení | 458/2000 Sb. § 87 odst. 2 |
| Sdělovací vedení v zemi | 0,5 m od krajního vedení | 127/2005 Sb. § 102 odst. 2 |
| Sdělovací vedení nadzemní | pevná hodnota není, určí stavební úřad | 127/2005 Sb. § 102 odst. 5 |

- **Vodovodní a kanalizační přípojka zákonné pásmo nemá:** § 23 mluví jen o řadech a stokách, přípojka je podle § 3
  samostatná stavba. Pásmo 1,5 m u přípojky je podle řadu a jako takové ho program označuje.
- **Neověřeno:** číslo odstavce § 68 a to, že § 46 a § 87 platí i pro přípojku, plyne z definic v § 2, ne z výslovné věty. Info box přípojky to u předpisu píše jako „neověřeno“ (`unverified` v datech pásem).

**Služba technické mapy** `dmvs.cuzk.gov.cz/api/wms/` odpovídá: `dtm_ti_ver` (sítě) a `dtm_zps_linie_body` (polohopis),
jen PNG, 0,5 až 1,1 s na druh, 9 až 71 kB, nejvýš 8192 px na stranu, z webové stránky přístupná. Údaj o síti vrací jako
JSON za 0,3 až 0,8 s. Samotná základní adresa bez názvu mapy vrací 404.

**Licence je otevřená.** Popis služby ji neuvádí. Obecné podmínky síťových služeb ČÚZK (2016) dovolují bezplatné užití
s uvedením „ČÚZK – on-line“; jestli platí i pro krajská data a jejich uložení v projektu, výslovně řečeno není. Program
proto u sítí a polohopisu neuvádí CC BY 4.0.

## Ověřeno před S4 (25. 12. 2026)

Dotazy z webové stránky (hlavička `Origin`), bez přihlášení. Všechny služby z kap. 5 návrhu odpovídají za 0,1 až 0,7 s a
prohlížeč na ně smí. Místa: Riegrovy sady a parcela 780/3 na Kampě.

| Služba | Co z ní bereme | Licence podle služby |
|---|---|---|
| NPÚ `Tematicke/CP_UAP` | památkové zóny, rezervace, ochranná pásma, kulturní památky | **neuvádí**, jen „NPÚ“ |
| NPÚ `ISAD/Uzemi_archeologickeho_nalezu_public` | archeologie (ÚAN I, II, IV) | **neuvádí** |
| VÚV `isvs_voda` | Q100, Q20, Q5, aktivní zóna, ochranná pásma vodních zdrojů, CHOPAV | CC BY 4.0 (kap. 5) |
| AOPK `ChranUzemi`, `Natura2000` | chráněná území, Natura 2000 | CC BY 4.0 |
| ČGS `radon50`, `svahove_deformace`, `poddolovana_uzemi`, `Vrtna_prozkoumanost` | radon, sesuvy, poddolování, vrty | CC BY 4.0 |
| ČÚZK RÚIAN | BPEJ, památné stromy a jejich pásma | CC BY 4.0 |

- **Licence NPÚ zůstává otevřená.** V programu i na výkrese je u NPÚ jen zdroj, bez licence.
- **Riegrovy sady:** památková zóna Vinohrady, Žižkov, Vršovice; radon střední; Q100 ne. **Kampa:** Q100 Vltavy ano,
  aktivní zóna ne, Pražská památková rezervace ano.
- **Chyba přichází i se stavem 200** jako `{"error": …}`. Program ji čte jako „nezjištěno“.
- **ČGS odmítá dlouhé adresy** (nad asi 2 000 znaků vrátí 404). Obrys pozemku se proto do dotazu zjednoduší.
- **NPÚ 25. 12. 2026 odpoledne zavíral spojení** i u jediného dotazu, proto ho program ukázal jako „nezjištěno“.
  Při sloučení týž den už zase odpovídal a všechny čtyři památkové řádky pro Riegrovy sady vyšly jako v ukázce.
- **ČGS jednou neodpověděla vůbec.** Výpadek jedné služby je běžný stav, ne výjimka.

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

### S2

17. **Budovy a značky z DXF, hranice vždy z parcel RÚIAN.** Tak sedí s čísly a dají se vybrat. Texty z DXF se neberou.
18. **Značky a písmo mají stálou velikost na papíře**, v každém měřítku stejnou.
19. **Odstupy ukazuje předvolba C.3**, v C.1 a C.2 jsou skryté; zapneš je v info boxu ▸ *Pohled*.
20. **Předvolba nic nestahuje.** Chybí-li podklad, program to jen řekne.
21. **Předvolba přepíše vzhled situace v pohledu**, vlastní pojmenování a podklady v projektu nechá.
22. **Letecký snímek je ve všech třech předvolbách vypnutý**, i když se s nimi stáhne; hláška po stažení to řekne.
23. **Dům stojí na výkrese vlevo od středu**, aby ho nezakryla legenda a razítko.
24. **Výkres** se zařadí do složky *Situační výkresy*, číslo C.1 až C.3 dostane, když je volné. Formát A3, A3 a A2.
25. **Změna předvolby na výkrese** přestaví i list, který z předvolby vznikl: formát, číslo i název.
26. **Uvedení zdroje** stojí v legendě nad razítkem. Když legenda na výkrese není celá vidět (smazaná, oříznutá,
    překrytá, mimo papír), nese ho mapa sama. Zmizí, jen když není vidět žádný podklad ČÚZK.
27. **Území bez digitální mapy:** parcely se stáhnou jako dřív, místo DXF se nabídne obrázek mapy. Zasahuje-li
    výřez do obou, ukáže se obrázek pod ostrými čarami.
28. **Tabulka pozemků** ukáže řešený, dotčené a sousední pozemky a neoznačené do 20 m jako *okolí*. Sloupec *Čím* doplní
    program (stavba, společná hranice, přes ulici), ruční text má přednost.
29. **Vlastník** je sloupec vypnutý a prázdný. Odkaz do nahlížení otevře stránku ČÚZK až po kliku.
30. **Název ulice** se vyhne stavbě a číslům parcel, jinak se vynechá.
31. **Snímek leží nad topografickou mapou**, i když se stáhnou spolu.
32. **Cizí parcela uvnitř řešeného pozemku** má také svůj odstup a stavba přes ni hlásí přesah.
33. **Smazaný pohled** s sebou vezme svou legendu.
34. **Severka na výkrese** má průměr 16 mm, podle maketových výkresů.

34a. **Odstup je nejkratší vzdálenost ke straně pozemku.** Když kolmice z bližšího rohu domu šikmou stranu mine, měří se
    k rohu pozemku. Strana, kterou dům překračuje, odstup nemá (zkušební stavby 6-6, k potvrzení).

### S3

35. **Pásmo vodovodní a kanalizační přípojky** je podle řadu, i když ho zákon pro přípojku nestanoví. Program to u hodnoty
    píše, šířku jde přepsat.
36. **Technická mapa je ve zdroji bez CC BY 4.0**, protože ji služba neuvádí: „sítě: digitální technická mapa, ČÚZK –
    on-line, 2026“.
37. **Nový výřez téže sítě nahradí starý**, když ho zakryje aspoň z poloviny; pořadí a síla zůstanou. Jinak zůstanou oba.
38. **Druh, který mapa ve výřezu nemá, se neuloží**, okno ho po stažení vyjmenuje a nezavře se samo.
39. **Když jeden druh nepřijde, neuloží se žádný.** Neúplné sítě by vypadaly jako úplné.
40. **Dotaz na síť odejde jen po kliku na nakreslenou čáru** (do 8 px), jinak klik vybírá parcelu.
41. **Sítě a polohopis stahuje předvolba C.3**, v C.1 a C.2 zaškrtnuté nejsou.
42. **Legenda má navíc řádek „ochranné pásmo přípojky“**, na maketě C3 není; bez něj by pás na výkrese nebyl vysvětlený.
43. **Přípojka se kreslí tlačítkem v info boxu.** Na maketě tlačítko není, kreslicí lišta v situaci nepracuje.
44. **Přípojka má jen rovné úseky** a drží místo v terénu; posun domu ji nechá stát.
45. **K sítím z obrázku se nepřichytává**, přesný bod nemají.
46. **V projektu bez sítí a přípojek** zůstává pořadí skupin z S1, přípojky jsou až za podklady.
47. **Sítě v ukázce jsou vymyšlené** v barvách technické mapy, protože licence skutečných není doložená.

### S4

48. **„Ne“ jen když odpověděly všechny služby řádku.** Chybová odpověď, prázdná odpověď bez seznamu i chybějící údaj jsou
    „nezjištěno“. Najde-li něco jen část služeb, text řekne, co zjištěno není.
49. **Archeologie:** ÚAN I a II je „ano“, ÚAN III a IV jen informace, protože nález nejde nikdy vyloučit.
50. **Ptá se na řešené pozemky**, bez nich na stavbu. Obrys je o 0,5 m menší, aby se nepočítal soused za hranicí.
51. **Výpadek na stejném místě nechá starší údaj** s jeho dnem; na jiném místě se seznam nahradí celý. Ruční zápis přes
    příkaz služba nepřepíše.
52. **Okno se otevře bez dotazu.** Dokud seznam není, je hlavní tlačítko *Zjistit* místo *Hotovo*. Zavření během
    zjišťování nic neuloží.
53. **Vložit do výkresu** je nabídka: nový výkres, nebo některý z projektu. Kde seznam už je, výkres se jen otevře.
54. **Názvy řádků** „Památková zóna nebo rezervace“ a „Památkové ochranné pásmo“ jsou širší než na maketě, protože
    služba vrací obojí. Navíc je řádek BPEJ (je v zadání, na maketě chybí).
55. **Spolehlivost** stojí u zdroje („NPÚ · nezávazné“), sloupec je proto širší než na maketě.
56. **Licence NPÚ zůstává otevřená**, služba ji neuvádí; v okně i na výkrese je jen zdroj.
57. **Zásah do `terrain/`** je jen připojení: pole v datech místa, kontrola souboru a povolené adresy.

## Zatím nejde

- Etapa S5: okolní domy, zpevněné plochy.
- Územní plán (jen odkaz), památky UNESCO; ruční úprava řádku ochran v okně (jde příkazem `site.setLimits`).
- **Odebrat terén smaže i seznam ochran a přípojky**, když projekt nemá stažené parcely ani podklad situace
  (`commands/terrain/all.ts`, `terrain.delete`). Oprava čeká na sloučení T1c, které tentýž soubor mění.
- Šachty, sklon a výškový průběh přípojky; pásmo stávajících sítí z obrázku (jejich osa není v datech).
- Vlastní obrázek jako podklad.
