# Stav – Skrýt čáru ve výkresu

**Schváleno a zapnuto natrvalo 31. 12. 2026** („Schvaluji“, předal koordinátor), přepínač je smazaný; platí pro vývojovou
verzi. Ukázka `?ukazka=skryt-caru`. Zadání schválil uživatel týž den („Ano, udělej“):
klik na čáru ve výkresu ji skryje jen v tom jednom výkresu (půdorys, řez, pohled), model, výkazy, plochy, IFC ani
ostatní výkresy se nezmění a skryté čáry jde kdykoli zobrazit a vrátit. Vzor je nástroj Linework v Revitu.

## Průzkum praxe (31. 12. 2026)

| Otázka | Revit – Linework | Archicad | Bereme |
|---|---|---|---|
| Co se vybírá | hrana prvku pod kurzorem, zvýrazní se; ne samostatné čáry a kóty | nástroj na jednu čáru nemá, čára se zakrývá bílou šrafou nebo patchem | hrana prvku pod kurzorem se zvýrazněním |
| Část čáry | po kliku se táhnou modré body na koncích | šrafa přes část čáry | celá, mezi průsečíky, nebo mezi dvěma body |
| Kde platí | jen v tom pohledu | jen tam, kde šrafa leží | jen v tom výkresu |
| Po posunu prvku | úprava drží na hraně prvku a jde s ním | záplata zůstane na starém místě | posunutý prvek vezme skrytou čáru s sebou; jinak se zase ukáže |
| Jak ji najít a vrátit | Odhalit skryté prvky, pak Linework se stylem „Podle kategorie“ | smazat záplatu | nástroj a Odhalit ukážou skryté čáry purpurově čárkovaně, klik je vrátí; v okně štítek s počtem a Vrátit všechny |

Zdroje: nápověda Autodesk („Override Individual Lines in an Element“, „Linework tool“), fórum Autodesk (neviditelné
čáry, tažení bodů), Arkance („Making Lines Invisible“), fórum Graphisoft („covering up lines on elevations“). Chování
Revitu po změně tvaru prvku zdroje přesně nepopisují, je to naše rozhodnutí níže.

## Akceptační list – co má vyjít

Místnost 4000 × 3000 mm uvnitř, zdi 300 mm (vnější roh −300, −300), příčka 125 mm od x = 1875 do 2000.

1. **Celá čára v půdorysu.** Klik na vnitřní líc spodní zdi vpravo od příčky (3000, 0) skryje úsečku od (2000, 0) do
   (4000, 0), tedy 2000 mm. Líc vlevo od příčky, vnější líc i šrafa zdi zůstanou.
2. **Jen tento výkres.** Stejná čára je dál vidět v uloženém pohledu téhož podlaží. Plocha místnosti, výkaz stěn
   a IFC jsou před skrytím i po něm stejné.
3. **Společná čára.** V řezu má svislý okraj dvou zdí na x = 5300 jednu čáru nakreslenou dvakrát (boční a zadní zeď).
   Jeden klik skryje obě.
4. **Jen část.** Vnější líc 4600 mm: „mezi dvěma body“ od x = 1000 do x = 2500 skryje 1500 mm, zbude 1300 a 1800 mm.
   „Mezi průsečíky“ v řezu skryje jen kus mezi nejbližšími dvěma čarami.
5. **Posun prvku.** Volně stojící zeď se skrytým lícem se posune o 500 mm: čára zůstane skrytá na novém místě.
6. **Změna tvaru.** Zeď se skrytým lícem se přepne z 300 na 125 mm: líc leží jinde, čára se zase kreslí a výkres hlásí
   „1 skrytá čára se po změně zase kreslí“. Nic jiného nezmizí. Zpět vrátí i skrytí.
7. **Návrat.** Vrátit jednu ze tří skrytých čar nechá dvě, Vrátit všechny nenechá žádnou. Každý krok vrátí i Zpět.
8. **Výstup.** List výkresu a PDF čáru nemají stejně jako obrazovka a kresba na listu se neposune ani nezmenší.

## Rozhodl Code

1. **Jak se čára pozná:** záznam v pohledu = prvek + úsek v rovině výkresu; role („obrys“, „pohledová hrana“) slouží jen
   k názvu a hlášení. Role se s podrobností stylu mění, čára přitom leží na stejném místě.
2. **Komu patří společný obrys zdí:** půdorys kreslí obrys napojených zdí jednou čarou přes všechny. Kresba proto nese
   i to, který úsek je které zdi. Bez toho by se skrytá čára přiřadila cizí zdi.
3. **Čára společná více prvkům** má v záznamu všechny své prvky. Když jeden zmizí nebo odejde, u druhého zůstane skrytá.
4. **Posun prvku** (i se zdí, podlažím nebo celým domem) čáru vezme s sebou, posun čáry řezu taky. Obrácený
   směr řezu ji překlopí s výkresem (koordinátor 2. 1. 2027, dvojí otočení vrátí původní stav);
   kreslí-li totéž místo z druhé strany jiný prvek, ten vidět je. Po natočení nebo změně
   tvaru se čára zase ukáže a výkres to řekne. Smazaný prvek si svůj záznam vezme s sebou.
5. **Prodloužená čára:** skrytý zůstane jen původní úsek, přírůstek se kreslí. Program nehádá, že patří ke skrytému.
6. **Oblouk a kružnice** se berou jako jedna čára, i když je kresba skládá z krátkých úseček.
7. **Kóty, popisky, značky a 2D kresba** se takhle neskrývají (Revit taky ne), mají vlastní Skrýt v pohledu nebo Smazat.
8. **Průsečíky** tvoří jen čáry prvků, ne povrchová šrafa, spárořez a rastr podhledu – jinak by zbyly kousky.
9. **Kopie pohledu nebo řezu** si skryté čáry vezme s sebou, dál jsou nezávislé. Do šablony a jiného projektu nejdou.
10. **Zámek pohledu „přesně podle stylu“** skrytí nebrání, stejně jako u skrytí prvku.
11. **Rozvinutý pohled místnosti, situace a 3D pohled** nástroj zatím nemají (zadání: půdorys, řez, pohled). Export DXF program
    nemá, umí jen import; až vznikne, vezme stejnou kresbu.
12. **Spára dvou prvků** zmizí, jen když je skrytá u obou. Ke skryté hraně později přistavěná zeď svou čáru kreslí dál
    a štítek to hlásí: jiná čára než ta, na kterou se kliklo, nikdy nezmizí.
13. **Záznam, který po změně nesedí,** zůstane v seznamu, dokud ho uživatel nevrátí (*Zapomenout*). Vrátí-li se čára na své
    místo, je zase skrytá. Smazání prvku a natočení řezu jinam záznam zruší a program to napíše.
14. **Ovládání:** nástroj je v liště úprav vedle Měřit (na užším okně pod ⋯) a běží, dokud ho neukončí Esc nebo pravé tlačítko. Výchozí je celá čára,
    Shift = mezi průsečíky, úsek mezi dvěma body se volí v info boxu. Klik na skrytou čáru ji vrátí; leží-li blíž
    viditelná, skryje se ta.
15. **Štítek „Skryté čáry: N“** je v okně vždy, když výkres skryté čáry má: projekt nesmí nic tajit.
    Zobrazení skrytých je volba okna, do projektu se neukládá a na list ani do PDF nejde.
16. **Ukázkový dům** skrytou čáru nemá, stačí vlastní ukázka (dům se teď nevylepšuje).
17. **Posun podél čáry:** posune-li se zeď podél své osy a příčka, která její líc dělí, zůstane stát, je skrytý jen nejdelší souvislý
    kus. Zbytek za příčkou se kreslí a štítek to hlásí, protože na něj uživatel neklikl.
18. **Rozdělená a sloučená stěna:** úsek zůstane skrytý, jak byl. Záznam přejde na tu část stěny, která v jeho místě čáru
    kreslí, třeba na obě.

## Formát dat

Číslo 202: nové nepovinné pole `hiddenLines` u pohledu a řezu. Starší soubor ho nemá a kreslí všechny čáry, převod nic nemění
(201 je výpis stínění).
