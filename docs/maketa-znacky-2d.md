# BIM-light – Maketa: menu 2D značek a okno importu

**Stav: schváleno 2026-12-20, varianta A (velké okno).** Maketa:
[artifact](https://claude.ai/artifact/MP7wuBsQM3eGatVE87bB4J) – obrázky „A – velké okno“, „A – úprava čar hotové
značky“, „A – výkresové značky 1920“ a oba obrázky Import. Varianta B (široký panel) se nedělá.

Systém značek je v `navrh-znacky-2d.md`, díly rozhraní v `prirucka-vzhledu.md`. Kód dělej přesně podle makety;
tenhle dokument jen říká, co na ní je. Rozměry bez jednotky jsou v rem (1 rem = 12 px při velikosti Střední).
Značky a názvy kategorií v maketě jsou ukázka; seznam kategorií platí z návrhu, kap. 7.

## 1. Rozhodnutí (schválil uživatel 2026-12-20)

1. **Klik na značku okno zavře** a značka visí na kurzoru, další klik ji vloží. Přetažení dlaždice do výkresu dělá
   totéž. Okno znovu otevře Shift+S nebo tlačítko se vzorkem v info boxu nástroje Značka. Okno nemá tlačítko Vložit.
2. **Úpravy hotové značky jsou pod tlačítkem ⋯** na dlaždici, protože klik vkládá.
3. **Čáry hotové značky se upravují po skupinách se stejným perem** („3 čáry“). Při importu po hladinách souboru.
4. **Směr kresby (shora / pohled) v okně není** – ani filtr, ani údaj na dlaždici.

Kde se maketa liší od náčrtu v návrhu (kap. 7), platí maketa: oddíly jsou v levém sloupci pod sebou a Výkresové
jsou první; dole není řádek „vybráno“; velikost náhledů má dva stupně místo posuvníku.

## 2. Odkud se okno otevírá

Info box nástroje Značka (Shift+S) má nahoře **tlačítko se vzorkem ▾** (náhled 4,3 × 3,2, název, rozměr), pod ním
pole Poměr, Natočení a Skupina, řádek **Naposledy použité** (4 náhledy vedle sebe, klik = výběr značky) a tlačítko
**Všechny značky…**. Okno otevírá tlačítko se vzorkem, Všechny značky… a dlaždice Značky 2D v Knihovně.

## 3. Okno Značky 2D

`Dialog` velikosti `lg` (94 % šířky, 92 % výšky okna programu). Zavře ho Esc, × i klik vedle.

| Část | Co v ní je |
|---|---|
| Hlavička 4,3 | název „Značky 2D“ (`--fs-xl`, `--heading`), věta „Klikni na značku a pak do výkresu, nebo ji do výkresu přetáhni.“ (`--muted`), × |
| Levý sloupec 21,5 | hledání (`--h`), řádek Naposledy použité, oddíl Výkresové, oddíl Modelové, řádek Nová kategorie |
| Hlavní část | řádek s nadpisem, pod ním mřížka dlaždic (posouvá se jen mřížka) |
| Patička 4,8 | vlevo Importovat DXF… a Nová značka…, věta „Úpravy čar a barev: tlačítko ⋯ na značce.“, vpravo Zavřít |

**Oddíl v levém sloupci** – rámeček `--line-strong`, zaoblení `--r`. Hlavička oddílu je tlačítko na podkladu
`--surface-2`: ikona 2,8 na `--accent-soft`, název tučně (`--heading`), pod ním popis („pevná velikost na papíře“,
„skutečná velikost“), vpravo počet značek. Pod hlavičkou řádky kategorií výšky 2,5: název a počet.

- Klik na kategorii ukáže její značky. Vybraná kategorie: `--accent-soft`, text `--accent`, tučně.
- Klik na hlavičku oddílu ukáže celý oddíl po kategoriích (nadpis kategorie s počtem, pod ním její mřížka).
  Vybraná hlavička má podklad `--accent-soft`.
- Hledání hledá ve všech značkách obou oddílů.

**Řádek nad mřížkou** – nadpis (název kategorie nebo „Výkresové značky“ / „Modelové značky“), vedle něj oddíl a
počet v `--muted`. Vpravo segment zdroje **Vše · Vestavěné · Projekt · Kancelář** a přepínač velikosti náhledů
(dvě ikony: menší, větší). Když je otevřený panel úprav, vedlejší text se skryje.

**Mřížka** – mezera 1, okraj 1,3.

| Velikost náhledů | 1366 px | 1920 px |
|---|---|---|
| menší (výchozí) | 5 v řadě, s panelem úprav 3 | 7 v řadě |
| větší | 3 v řadě | 5 v řadě |

**Dlaždice** – rámeček `--btn-line`, zaoblení `--r`, podklad `--btn`.

- Náhled 4 : 3 na `--preview-bg` (bílý papír i v tmavém motivu), kresba značky svými pery a barvami.
- Pod náhledem název (tučně, jeden řádek, delší se zkrátí třemi tečkami) a řádek `--fs-xs`: vlevo rozměr
  („430 × 240 mm“, u výkresových velikost na papíře „12 × 20 mm“), vpravo zdroj textem – Vestavěná `--muted`,
  Projekt `--accent` tučně, Kancelář `--warn` tučně.
- Tlačítko **⋯** 2,3 × 2,3 v pravém horním rohu náhledu, vidět pořád. Levý klik otevře nabídku: Upravit čáry a
  barvy…, Upravit kresbu v Editoru 2D…, Duplikovat, Přesunout do kategorie ›, Smazat. Nabídka sama v maketě není.
- Dlaždice, jejíž panel úprav je otevřený: rám `--accent` 2 px.

## 4. Panel Úprava značky

Otevře se vpravo v okně z nabídky ⋯ (šířka 30), mřížka se zúží. Zavře ho ×.

1. Hlavička „Úprava značky“ a ×.
2. Náhled značky, výška 9,3, bílý papír.
3. Pole **Název**, **Kategorie** (výběr) a **Velikost**: šířka × výška v mm a tlačítko „zachovat poměr stran“
   (zapnuté = `--accent`).
4. Řádek stavu v `--muted`: „Modelová značka projektu, použita 14×.“
5. **Čáry a barvy** – tabulka z kap. 6, řádky po skupinách čar se stejným perem.
6. Patička panelu: Upravit kresbu… , Duplikovat, vpravo Smazat (`danger`, jen ikona).

Změna platí hned a pro všechny výskyty, panel nemá Hotovo. U vestavěné značky úprava nejdřív založí kopii
v projektu (návrh, kap. 7).

## 5. Okno Import značek

`Dialog` `lg`, `modal`. Hlavička: „Import značek“, vedle `--muted` název souboru a počet bloků.

| Sloupec | Šířka | Co v něm je |
|---|---|---|
| Bloky | 22,3 (na 1920 px 26,7) | zaškrtnutí „Bloky v souboru“ = vybrat vše, vpravo „vybráno 5 z 6“; pod tím řádky bloků |
| Náhled | zbytek, podklad `--surface-2` | řádek voleb, velký náhled, řádek „Načteno: 5 čar, 1 oblouk, 3 hladiny…“ |
| Nastavení | 34,3 (na 1920 px 39,2) | tři skupiny pod sebou: Značka, Velikost, Čáry a barvy |

**Řádek bloku** – zaškrtnutí, náhled 5 × 3,75, název bloku, pod ním „rozměr · počet hladin“ a navržený druh.
Vybraný blok (ten, který je v náhledu a v nastavení): `--accent-soft` s rámem `--accent`. Nezaškrtnutý blok
je na 50 % a neimportuje se.

**Náhled** – nahoře segment **Ze souboru · Po úpravě**, vpravo výběr **Bod vložení**. Kresba na bílém papíře,
kóta šířky a výšky barvou `--accent`, bod vložení křížek `--danger`. Kóty ukazují výslednou velikost.

**Značka** – Název; Druh = segment **Výkresová · Modelová** a pod ním věta s čísly, co druh udělá („Ve výkresu
1 : 20 bude 21,5 mm široká, v 1 : 50 jen 8,6 mm.“ / „V každém měřítku výkresu bude vysoká 20 mm.“); Kategorie =
výběr, poslední položka Nová kategorie….

**Velikost** – Zadat = segment **Měřítkem · Cílovým rozměrem**.

- Měřítkem: pole Jednotky (výběr) a Zvětšení, pod nimi věta „Na papíře vyjde 12 × 20 mm.“
- Cílovým rozměrem: Šířka × výška v mm s tlačítkem „zachovat poměr stran“, pod tím věta o odhadu jednotek
  („V souboru 43 × 24 (bez jednotek). Vychází zvětšení 10×, tedy soubor v cm.“).

**Čáry a barvy** – tabulka z kap. 6, řádky po hladinách souboru, před každou zaškrtnutí „načíst hladinu“.
Nezaškrtnutá hladina je na 45 % a nenačte se.

**Patička** – vlevo zaškrtnutí „Čáry a barvy stejně pro všechny vybrané bloky“, vpravo Zrušit a hlavní tlačítko
**Importovat 5 značek** (počet zaškrtnutých bloků).

SVG použije stejné okno; jeho podoba v maketě není (jedna kresba místo bloků, velikost jen cílovým rozměrem).

## 6. Tabulka čar a barev (společný díl)

Stejná v panelu Úprava značky i v importu. Nad tabulkou tři rychlé akce (štítky): **Vše černě**,
**Jedno pero ▾**, **Podle vložení**.

| Sloupec | Podoba |
|---|---|
| Čáry / Hladina | v úpravě vzorek čáry a počet („3 čáry“); v importu tečka barvy hladiny v souboru a její název |
| Pero (7,8) | tlačítko ▾: vzorek tloušťky a „4 · 0,35“ (číslo pera 1–7 · mm z tabulky per) |
| Typ čáry (9,3) | tlačítko ▾: Plná, Čárkovaná, Čerchovaná, Tečkovaná |
| Barva (2,6) | čtvercové tlačítko se vzorkem barvy |

Řádek má výšku `--h-sm`, mezera mezi řádky 0,4. **Nabídka barvy** (šířka 21,8, v maketě na obrázku
Import 1920): nadpis „Barva čar – hladina TEXT“, osm vzorků v řadě (černá, tři šedé, červená, modrá, zelená,
hnědá; vybraný má obrys `--accent`), pod nimi řádky **Podle vložení** („barvu určí výkres“), **Barva ze souboru**
(jen v importu, vpravo její název) a **Vlastní barva…**.

## 7. Nové díly proti příručce vzhledu

Dlaždice značky, oddíl v levém sloupci okna, tabulka čar, nabídka barvy a řádek bloku v importu. Po kódu je
připiš do `prirucka-vzhledu.md`.
