# BIM-light – Maketa: editor popisek (záložka Popisky v Editoru typů)

**Stav: návrh ke schválení (2026-12-22).** Maketa:
[artifact](https://claude.ai/artifact/YHwRyg2ADEwsTBLZkQ9jgq) – plátno s 20 obrázky: záložka Popisky v Editoru
typů (17 stavů), informační panel vybrané popisky (2) a list dílů. Uživatel schvaluje návrh
(`navrh-editor-popisek.md`) i maketu najednou; kód se pak dělá přesně podle makety.

Zadání je v `navrh-editor-popisek.md`, kap. 5; díly rozhraní v `prirucka-vzhledu.md`, barvy a míry z
`apps/web/src/styles/theme.css`. Příklad je vymyšlená ložnice 1.04 (4200 × 3600 mm) v měřítku 1 : 50: šatní skříň
A01 1800 × 600, dva noční stolky A02, komoda A03, okno O01 a dveře D01 800 × 1970. Rozměry okna jsou změřené
z Editoru typů při 1366 × 768 (1 rem = 12 px).

## 1. Varianta

**Jedna doporučená: seznam řádků ze štítků a předvolby tvaru** (návrh 5.1). Vlevo seznam typů po druzích prvků,
uprostřed náhled na skutečném kusu z projektu, vpravo čtyři sekce. Druhá varianta v maketě není: kreslení
popisky v Editoru 2D by vyžadovalo jiné okno i jiná data a návrh ho odkládá jako tvar „Vlastní“ po etapě ED7.
Jiné rozvržení téhož (seznam nahoře, vlastnosti dole) by na 1366 px vzalo náhledu výšku a lišilo by se od
ostatních záložek Editoru typů.

## 2. Obrázky na plátně

| Obrázek | Stav | Velikost, motiv |
|---|---|---|
| 1 | výchozí typ nábytku Kolečko na skříni A01; sekce Obsah a Tvar a velikost otevřené | 1366, světlý |
| 2 | typ Kolečko a rozměr: označení v kolečku, pod ním šířka × hloubka; otevřená karta pole Šířka | 1366, světlý |
| 3 | nabídka + Pole s hledáním, skupinami a hodnotami vybraného kusu | 1366, světlý |
| 4 | velikost na výkrese 8 mm, náhled Na výkrese 1 : 50 (celá ložnice ve skutečné velikosti papíru) | 1366, světlý |
| 5 | velikost 12 mm: kolečka i písmo větší u všech kusů | 1366, tmavý |
| 6 | odkazová čára Automaticky: popiska odtažená mimo skříň, čára se nakreslila sama | 1366, tmavý |
| 7 | odkazová čára Nikdy: stejné místo, bez čáry | 1366, světlý |
| 8 | typ popisky okna: kolečko O01 před lícem stěny, čára bez zakončení | 1366, světlý |
| 9 | typ popisky dveří Šířka / výška: polička s dělicí čarou, stojí v ose dveří | 1366, světlý |
| 10 | nabídka Nový typ (Nábytek, Okno, Dveře, Stěnu, Duplikovat) | 1366, světlý |
| 11 | duplikovaný typ „Kolečko (2)“: nový řádek v seznamu, název vybraný k přepsání | 1366, světlý |
| 12 | prázdné pole: kus bez materiálu (řádek se nekreslí) a řádek bez pole s upozorněním | 1366, tmavý |
| 13 | hromadný dopad: karta „14 popisek typu Kolečko“ s počty po pohledech | 1366, světlý |
| 14 | smazání používaného typu: malé okno s výběrem náhradního typu | 1366, světlý |
| 15 | velikost rozhraní Velké (1,15) | 1366, tmavý |
| 16 | všechny sekce otevřené | 1920, světlý |
| 17 | dva řádky a popiska odtažená mimo skříň | 1920, tmavý |
| I1 | informační panel vybrané popisky v půdorysu: Typ, Upravit typ…, Poloha a čára | 1366, světlý |
| I2 | tentýž panel s otevřenou nabídkou typů (levý klik) | 1366, tmavý |
| S1 | list: pět tvarů, víc řádků, dlouhé označení, velikosti 6 až 12 mm v 1 : 50, tři nabídky | – |

Klikací jsou: štítek Označení (→ 2), + Pole (→ 3), + a − u velikosti (→ 4, 5), sekce Odkazová čára (→ 6),
Automaticky / Nikdy (→ 6, 7), věta „Změna se projeví…“ (→ 13), Nový typ (→ 10) a typy oken a dveří v seznamu
(→ 8, 9). Klik přepne na sousední obrázek.

## 3. Co maketa určila (k potvrzení)

1. **Názvy typů jsou bez druhu prvku:** „Kolečko“, „Kolečko a rozměr“, „Text s čarou“, „Šířka / výška“, „Značka
   typu“. Druh je nadpis skupiny v seznamu (Nábytek, Okna, Dveře, Stěny) a šedý text vedle názvu („popiska
   nábytku · výchozí“). Návrh 3.7 má názvy s předponou „Nábytek – “.
2. **Seznam typů:** řádek s obrázkem popisky, názvem a stavem („výchozí · 14 popisek“, „nepoužitý“, „výchozí ·
   teď skryté“). Pole *Hledat typ…* se ukáže až od 12 typů (příručka), v maketě proto není. Dole **Nový typ ▾**
   a **Další ▾** (Duplikovat, Nastavit jako výchozí, Vrátit výchozí podobu, Smazat…).
3. **Náhled:** nahoře výběr **Náhled na ▾** (kus z projektu), pod papírem segment **Zvětšeně / Na výkrese
   1 : 50**. Zvětšeně ukáže jeden kus u stěny, Na výkrese celou místnost ve skutečné velikosti papíru, takže je
   vidět, jestli se kolečko vejde do nočního stolku. V rohu papíru šedě zvětšení a nápověda; popisku jde
   odtáhnout myší.
4. **Hromadný dopad:** pod náhledem odkaz „Změna se projeví u 14 popisek v 6 pohledech ▾“; levý klik otevře
   kartu s počty po pohledech a větou o popiskách s jiným typem („Ty se nezmění.“). U nepoužitého typu je místo
   něj „Typ zatím nepoužívá žádná popiska.“ a odkaz *Nastavit jako výchozí*.
5. **Obsah:** řádek = rámeček se štítky polí, na konci **+ Pole ▾**, vedle malá nabídka polohy **v kolečku /
   pod kolečkem** (u každého řádku, ne až po výběru) a ×. Vybraný řádek ukáže pod sebou *Písmo řádku*, *Tučně* a
   *+ Jen když…*. Pod řádky **+ Řádek** a segment *Prázdný údaj: Vynechat / Pomlčka*.
6. **Karta pole** (klik na štítek): Před hodnotou, Za hodnotou, Jednotka (podle projektu), Desetinná místa,
   Písmena (Aa / AA / aa), Odebrat pole z řádku. V hlavě karty hodnota vybraného kusu („u A01: 1800“).
7. **Tvar a velikost:** pět tlačítek s obrázkem – Kolečko, Elipsa, Rámeček, Polička, **Jen text** (návrh: Nic).
   *Velikost na výkrese* = průměr kolečka v mm papíru s − a +, vedle šedě „= 400 mm při 1 : 50“. U poličky
   a textu je místo ní *Výška písma*. *Dlouhý text: Protáhnout do oválu / Zmenšit písmo*. *Dělicí čára* je
   vidět jen při dvou a více řádcích.
8. **Písmo, čára a výplň** je jedna sekce (výplň se přesunula z Tvaru): Písmo, Výška písma („podle velikosti“),
   Tučně, Kurzíva, Barva textu, Pero čáry, Výplň (Bez výplně / Barva papíru / Vlastní…). Hodnoty ze stylu mají
   text „podle stylu“.
9. **Odkazová čára:** segment **Automaticky / Nikdy** a věta „Kreslí se, jen když je celá popiska mimo prvek.“;
   *Tvar čáry: Rovná / Lomená*, *Zakončení: Tečka / Šipka / Nic*. Typ dveří Šířka / výška sekci nemá. Návrh
   říkal „Vypnuto“, sjednoceno na „Nikdy“.
10. **Sekce** se otevírají nezávisle, sbalená ukazuje souhrn („kolečko 8 mm“, „automaticky · rovná · tečka“). Po
    startu jsou otevřené Obsah a Tvar a velikost; když se nevejdou, sloupec se posouvá.
11. **Prázdné pole:** u kusu bez údaje se řádek nekreslí ani s pevným textem a pod řádkem je to šedě napsané.
    Řádek bez pole má rám a větu v barvě upozornění: „Prázdný řádek se nekreslí. Přidej do něj pole, nebo ho
    smaž.“
12. **Smazání používaného typu:** okno „Smazat typ Text s čarou?“ – „Typ používají 2 popisky nábytku ve
    2 pohledech. Dostanou jiný typ:“ a výběr typu; tlačítka Zrušit a Smazat typ. Popisky zůstanou na místě.
13. **Informační panel popisky:** hlava „Popiska · A01 Šatní skříň“. Sekce *Typ*: výběr s obrázkem a velikostí
    („výchozí typ · 8 mm na výkrese“), *Upravit typ…* a věta, že úprava změní všech 14 popisek. Nabídka výběru:
    typy druhu, *Upravit typ Kolečko…*, *Nový typ z tohoto…*. Sekce *Poloha a čára*: **Odkazová čára této
    popisky** jako výběr (Podle typu / Automaticky / Nikdy – tři segmenty se do 281 px nevejdou), *Vrátit na
    střed prvku*, *Zamknout polohu*. Dál sbalené *Prvek* a *Vazba na prvek*.
14. **Velikosti okna:** při 1366 px a velikosti Střední se 12 záložek vejde do jednoho řádku, při Velké se
    zalomí do dvou a sloupce se zúží (seznam 20 rem, vlastnosti 37 rem). Při 1920 má okno šířku 124 rem jako
    dnes a všechny čtyři sekce jsou vidět otevřené najednou.

## 4. Co maketa neřeší

- Typ popisky stěny (v seznamu je, vlastní obrázek nemá) a pozdější druhy z etapy P6.
- Řádek *Popiska* v informačním panelu skříně, okna a dveří a odkaz *Upravit typ…* v Nastavení zobrazení
  (návrh 5.2, 5.5) – jeden řádek s názvem typu, podobu určí kód podle sousedních řádků.
- Hromadné popsání bez výběru (*Popsat najednou*) a nástroj Popiska – nemění se.
- Kartu podmínky *Jen když…*, výběr vlastní barvy a tvar „Vlastní“ z Editoru 2D.
- Velikosti rozhraní Malé a Největší a okno užší než 1366 px.

## 5. Zdroj makety

Maketu skládá skript mimo repo (složka poznámek sessions, `popisky-maketa/`): `build.mjs` (20 obrázků),
`pui.mjs` (okno a panely), `pdraw.mjs` (kresba popisek a půdorysu), `pcss.mjs` (styly podle `theme.css`). Snímky
všech obrázků byly prohlédnuty v obou motivech a šířkách 1366 a 1920; nic nepřetéká, oříznuté jsou jen
posuvné oblasti (nabídka polí, sloupce při velikosti Velké).
