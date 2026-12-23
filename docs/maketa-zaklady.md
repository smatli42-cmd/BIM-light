# BIM-light – Maketa: základy

**Stav: schváleno uživatelem 2026-12-23** (ztracené bednění je součást pasu). Maketa:
[artifact](https://claude.ai/artifact/9G9B1XyiPdE4V8BK2SwvWG) – plátno se 13 obrazovkami. Popis chování, etapy
a otázka jsou v `navrh-zaklady.md`. Jen maketa, žádný kód programu.

**Co je skutečné a co vymyšlené.** Okno programu je složené z dnešního rozhraní, půdorys 1.NP je snímek ukázkového domu
z programu. Základy, prostupy, patky pergoly a svah jsou vymyšlené, na všech obrazovkách stejné. Objemy a délky jsou
z těch rozměrů spočítané. Rozměry základů jsou příklad, ne návrh statika.

**Oprava čísla.** Obrazovka T1 ukazuje pasy 14,74 m³, okno zakládání 14,78 m³. Platí **14,78 m³** ze sloučeného obrysu;
14,74 vzniklo odečtem prostupu PR1 (0,04 m³), který přijde až v Z3 a pak se odečte všude stejně.

## 1. Obrazovky

Rozměr 1366 × 768 px, výkres A2. „Živě“ = najetí na pole zvýrazní díl v kresbě a naopak, v režimu Prototyp.

| Soubor | Co ukazuje | Živě |
| --- | --- | --- |
| `Main` | nástroj Základy: nabídka v paletě, info box před založením, náhled pasu pod stěnou | ano |
| `N2` | dialog Založit pod stěnami: seznam stěn, spára, deska, kolik betonu vznikne | řádek ↔ stěna |
| `N3` | vybraný pas v půdorysu základů, úchyty, vazba na stěnu, výšky | ano |
| `N4` | vybraná patka pergoly, vazba na sloupek | ano |
| `N5` | varianta ve svahu: dva odskoky, vedle rozvinutý pas | řádek ↔ odskok |
| `V1` | výkres základů A2: půdorys 1 : 50, detail paty 1 : 20, výkaz, legenda, poznámky | – |
| `R1` | řez patou obvodové stěny s celou skladbou | řádek ↔ vrstva |
| `T1` | základy ve 3D, část desky odkrytá | ano |
| `K1` | kontrola: stěna bez základu, mělká patka, pas mimo stěnu | ano |
| `E1` | Editor typů › Základy: pas, části a tvar | ano, přepíná i Řez / Roh a T / 3D |
| `E2` | pas: osa, rohy a konce | ano |
| `E3` | pas: výšky a odskoky, tmavý motiv | ano |
| `E4` | patka | ano |

## 2. Míry domu a základů

| Věc | Hodnota |
| --- | --- |
| Zdivo | vnější líce 11 430 × 8 530, tloušťka 300 |
| Pas Z1 | 600 × 500, nad ním ztracené bednění 300, 2 × 250; vnější obrys 11 730 × 8 830 |
| Výšky | podlaha ±0,000; deska −0,150 až −0,300; vrch pasu −0,800; základová spára −1,300; upravený terén −0,300 |
| Základová deska ZD1 | železobeton 150, štěrk 150 mezi pasy |
| Patka P1 | 500 × 500 × 800, dvě, pod sloupky pergoly 140 × 140, spára −1,100 |
| Prostupy | PR1 kanalizace 250 × 250, dno −1,150; PR2 voda a elektro 300 × 150, dno −0,700 |
| Svah (N5) | spára −1,300 / −1,800 / −2,300, odskoky 1 600 a 5 200 od začátku |

Na `K1` je střední pas schválně vynechaný, východní posunutý o 180 mm a jedna patka mělká.

## 3. Vzhled

Okno, písmo a prvky jsou z dnešního programu, kostra editoru z `maketa-editor-typu.md`. Nové je jen tohle:

| Věc | Hodnota |
| --- | --- |
| Ikony | pas, patka, prostup, založit pod stěnami; tah 1,8 jako ostatní v paletě |
| Dialog Založit | 500 px vpravo, půdorys zůstává vidět; sloupce zaškrtnutí, stěna, poloha, typ, délka |
| Náhled před založením | modrá výplň 20 % a čárkovaný obrys |
| Vybraný pas | modrá výplň a úchyty: konce, hrany, osa čerchovaně |
| Výškový rámeček | dvě čísla pod sebou, nahoře vrch, dole spára, písmo kresby |
| Chyba v kontrole | červená `#d32f2f`, číslo v kroužku odpovídá pořadí v seznamu |
| Editor typů | náhledy Řez, Roh a T (u patky Půdorys), 3D; části shora dolů jako vrstvy |

Barvy a pera v kresbě jsou výchozí hodnoty stylu, v kódu nesmí být napevno (základy 11 a 32).

**Sekce Editoru typů:** pas – Části a tvar · Osa, rohy a konce · Výšky a odskoky · Zemnicí pásek · Beton a výkaz;
patka – Tvar a rozměry · Poloha pod sloupkem · Podkladní vrstvy · Beton a výkaz.

## 4. Co maketa zjednodušuje

- Zadávání čísel, tažení a tlačítka nefungují, živé je jen zvýraznění a přepínání náhledu v editoru.
- Izolace základu na vnější straně bednění je v řezu, ale její pole v Editoru typů ještě nakreslené není (etapa Z4).
- Základová deska má typ v záložce Desky, ta se nemění, proto obrazovku nemá.

## 5. Zdroj a kontrola

Zdroje a snímky jsou ve složce poznámek koordinátora `zaklady-maketa/` (mimo repo). `node build.mjs` sestaví
obrazovky a snímky, `node zkouska.cjs` vyzkouší najetí a přepnutí náhledu. Všech 13 snímků jsem prošel očima:
opravené překryvy kót, uříznuté názvy a chybějící náhled v dialogu.
