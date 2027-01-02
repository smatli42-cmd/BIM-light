---
id: vzhled-vykazu
nazev: Vzhled výkazu a styly tabulek
oddil: Prvky stavby
poradi: 42
---
Každý výkaz může mít vlastní písmo, čáry, šířky sloupců a výšky řádků. Vzhled jde uložit jako **styl** a dát ho dalším
výkazům. Otevři výkaz a klikni nahoře na **Vzhled…**. Zkus [ukázku stylů](ukazka:styly-tabulek).

Výkaz, kterému styl nedáš, má styl *Výchozí* a vypadá stejně jako dosud.

## Styl

- **Galerie vlevo:** najeď na náhled a celá tabulka se v něm ukáže, klikni a použiješ ho. Program má styly *Technický*,
  *Jen linky*, *Tmavé záhlaví* a *Knižní*.
- Co v tabulce změníš, platí nejdřív jen pro ni. Modrý pruh napíše *Tabulka se liší od stylu…*
- **Uložit do stylu** dá změny všem výkazům, které ten styl mají. Šířky sloupců se pamatují pro každý druh výkazu zvlášť.
- **Jako nový…** založí tvůj styl. **Vrátit** změny tabulky zahodí.
- Vlastní styl jde *Přejmenovat…* a *Smazat*. Tabulky po smazání vypadají stejně, jen už na stylu nezávisí.
- *Výchozí* se měnit nedá; ulož tabulku jako nový styl.

## Náhled tabulky

- Okno ukáže **celou tabulku** tak, jak bude na výkrese, nejvýš ve skutečné velikosti (100 %). U velmi dlouhého výkazu se
  řádky posouvají, aby šly přečíst.
- **Kolečko** přibližuje ke kurzoru, prostřední tlačítko posouvá. Totéž umí **−** a **+** vpravo dole, klik na procenta
  ukáže skutečnou velikost a **Celá tabulka** vrátí celý pohled.
- **Klik na část** ji vybere a modře označí. **Klik vedle tabulky** nebo **Esc** výběr zruší a vidíš čistý vzhled. Druhý
  Esc okno zavře.

## Písmo a barvy

1. Klikni do tabulky na část, kterou chceš změnit: název, záhlaví, boční sloupec, řádky, skupiny nebo součet.
2. V liště nad tabulkou nastav písmo, výšku v mm, tučné, kurzívu, zarovnání, barvu textu a podklad.
3. **Přenést vzhled** zkopíruje vzhled části na další, na kterou klikneš.

Zarovnání záhlaví, řádků a součtu patří vybranému sloupci. Velká písmena, prostrkání (mezery mezi písmeny), svislé
zarovnání a podbarvení každého druhého řádku jsou vlevo dole.

Při exportu do PDF se prohlížeč zeptá na přístup k písmům v počítači, povol ho. Jinak bude v PDF písmo výkresu.

## Čáry

Na obrázku vlevo klikni na čáru a vyber její tloušťku, druh a barvu. Najednou je změníš tlačítky *Všechny*, *Vodorovné*,
*Jen obrys* a *Žádné*.

## Šířky a výšky

- **Sloupec** zúžíš nebo rozšíříš tažením jeho hrany, třeba za modrý trojúhelník, který se ukáže pod myší. Dvojklik na hranu ho přizpůsobí textu. Tah se
  přichytí na šířku nejdelšího slova, aby se slova nedělila; užší sloupec jde udělat dál. **Alt** přichycení vypne.
- **Řádek** se táhne za spodní hranu a změní se všechny řádky stejného druhu.
- Dlouhý text se zalomí a jeho řádek naroste, nic se neořízne. Předložky a spojky (*k, s, v, z, o, u, a, i*) zůstanou
  se slovem za sebou.
- Přesné míry v mm jsou vlevo: celková šířka, výška záhlaví a řádku, okraj v buňce. **Jako razítko** dá tabulce 180 mm.
- U sloupce změníš i nadpis, počet desetinných míst a pořadí. Nadpis a místa zůstanou, i když vybereš jiný styl.

## Název tabulky

Se stylem píše název tabulka jeho písmem. *Zobrazit název tabulky* ho vypne, i na výkresu. Titulek, který jsi na výkresu
přepsal, zůstane.

## Karty a legendy

Legendy skladeb, dílců a elektra jsou tabulky a umí všechno. Výpis v podobě karet, legenda situace a legenda podhledů
berou ze stylu písmo a barvu řádků, obrys, čáry a název.

## Pro AI

`schedule.setLook` změní vzhled výkazu, `schedule.setStyle` mu dá styl, `schedule.resetLook` změny vrátí.
`tableStyle.save`, `tableStyle.create`, `tableStyle.update` a `tableStyle.delete` pracují se styly.

Související: [výpis oken a dveří](napoveda:vypis-oken-dveri), [výkresy](napoveda:vykresy).
