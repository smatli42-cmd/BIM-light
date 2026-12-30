# Nezávislá zkouška náhledů P10, P11 a zakrývání (2026-12-30)

Zkoušelo se na webech náhledů, chyby P11 místně s náhradní odpovědí AI (žádný skutečný klíč). Zdi, střechy a nábytek
jsou založené příkazy, podhled a jeho míry myší. Kde se podhled měnil příkazem, je to napsané. Vymyšlená data.

**Souhrn:** výpočty P10 sedí všechny, k opravě jsou v něm čtyři věci v kresbě a hláškách. P11 má jednu chybu. Náhled
zakrývání dělá, co slibuje, jeden případ neřeší. Nálezy dostaly sessions, kterým náhledy patří.

## Podhledy v podkroví (`podhledy-p10`)

Vlastní pokoje se střechou 40° a kolínkem 900: 5,2 × 6 m (míry z listu), valba a vikýř 5,2 × 8 m, střecha až k podlaze.

| Příklad | Ručně | Program | |
|---|---|---|---|
| 1 Šikminy / strop / kolínka | 29,87 / 8,32 / 10,80 m² | stejně | sedí |
| 2 Zlomy | 24,00 m | 24,00 | sedí |
| 3 Předstěna 600: výška líce / šikminy | 1 403 mm / 20,47 m² | 1 404 / 20,47 | sedí |
| 4 Pod krokvemi: hřeben | 3 082 mm | 3 082 | sedí |
| 5 Započítaná plocha / objem | 25,48 m² / 59,69 m³ | 25,48 / 59,70 | sedí |
| 6 Sklon 40° → 45° po založení, s předstěnou: líc / šikminy | 1 544 mm / 16,22 m² | stejně | sedí |
| Valba: šikminy / strop / zlomy | 46,73 / 5,80 m² / 50,09 m | 46,73 / 5,81 / 50,09 | sedí |
| Vikýř: vodorovná část i ve vikýři | 12,34 m² | 12,34 | sedí |
| Střecha k podlaze, bez kolínka: šikminy | 40,73 m² | 40,73 | sedí |
| Zpět: sklon, předstěna, mezera | jeden krok | jeden krok | sedí |
| Výkres na list, výpis podhledů | součet pokojů | stejně | sedí |
| Uložit a otevřít | beze změny | beze změny | sedí |
| 7 Řez | | čáry a kóty, viz níž | **nesedí** |
| 8 Soubory vydání 1 a 2, IFC, podhled ve 3D | | | nezkoušeno |

K opravě:

1. Řez valbou s předstěnou má nad střechou volnou čáru ve výšce +2,500.
2. Pole drží odmítnutou hodnotu: po zadání 5000 přijde hláška, ale 5000 v poli zůstane, model má dál 2 150.
3. V řezu 1 : 100 leží kóta kolínka přes první číslo vodorovného řetězu. Text „hranice 1 300 mm“ jde v úzkém pokoji přes
   šikminy.
4. Předstěna u střechy bez nízké stěny nevznikne a hláška uvede jiný důvod.

K rozhodnutí: předstěna jde odsadit nejvýš o 600 mm. U kolínka do 400 mm je pak vysoká jen 500–900 mm.

## Popsat slovy (`podhledy-p11`)

| Příklad | Výsledek | |
|---|---|---|
| Bez klíče: nabídne klíč nebo zkopírovat zadání | zadání je ve schránce, prázdné odmítne | sedí |
| Neplatný klíč, limit, přetížená služba, výpadek sítě | česká hláška, podhled beze změny | sedí |
| Otázka AI místo návrhu | ukáže se na stránce, beze změny | sedí |
| Přerušit | „Přerušeno, podhled se nezměnil.“ | sedí |
| Podhled upravený během běhu | návrh se nepoužije a řekne proč | sedí |
| AI neskončí | po 12 kolech ukáže poslední stav a upozorní | sedí |
| Ostrůvek mimo pokoj nebo větší než pokoj | zapíše se s upozorněním, jde Vrátit | sedí |
| Výška 1 500, pás 4 m, cizí podhled nebo nástroj | program odmítne, model beze změny | sedí |
| Totéž, když AI pak napíše jen „Hotovo.“ | **stránka neřekne nic** | **nesedí** |
| Věta z makety, Vrátit a Nechat | hlídá vlastní test náhledu, znovu nezkoušeno | nezkoušeno |

Jak dobře navrhuje skutečná AI, tahle zkouška neříká.

## Zakrývání nábytku (`zakryvani`)

| Příklad | Vývojový web | Náhled | |
|---|---|---|---|
| Vlastní linka 3,6 m: dřez, varná deska, horní skříňky | – | stejně jako web | sedí |
| Vlastní ostrůvek, židle, závěsná skříňka | – | stejně jako web | sedí |
| Obojí otočené o 90° a 37°, zrcadlené i šikmo | beze změny | beze změny | sedí |
| Ukázky editor-sestavy, nozky, predmet po otočení a zrcadlení | zakrytí se mění | beze změny | sedí |
| Výška řezu 600, 1 000, 2 200 | – | stejně jako web | sedí |
| Čalouněný panel otočený o 90° a 180° | 15 → 24 % | 15 → 24 % | **nesedí** |

Poslední řádek není zhoršení, náhled ho jen neřeší. Horní skříňky čárkovaně (styl Projekt) jsem nezkoušel.

## Náhled `kresba-stavby`

Jiná session v něm našla, že v ukázkovém domě celkové kóty 9 930 a 12 930 kryjí značky řezů B a G. Opraveno v náhledu
commitem `75779836b`: řada kót bere ohled na značky řezů, které už ve výkresu jsou. Řez přidaný až potom ji neposune.

## Druhé kolo: opravy a zbylé příklady

P10 na `c377208c5` a potom `d2255fbfd`, P11 na `484dbd31c`, zakrývání na `e26987ae0`.

| Nález | Stav |
|---|---|
| P10-1 volná čára nad valbou | opraveno |
| P10-2 pole drží odmítnutou hodnotu | opraveno; mez „3103,388930414112“ v hlášce session podhledy-p9 zaokrouhlila v `d2255fbfd`, znovu nezkoušeno |
| P10-3 kóty a texty v řezu 1 : 100 | opraveno napodruhé (`d2255fbfd`); zbývá řez vikýřem, viz níž |
| P10-4 hláška u předstěny bez nízké stěny | opraveno: „střecha sahá až k podlaze, nízká stěna tu není“ |
| P11 stránka mlčí po „Hotovo.“ | opraveno: „Návrh se nepovedl, podhled se nezměnil.“ (test s náhradní odpovědí AI) |
| Čalouněný panel po otočení | opraveno v `21f90444c`: stejné v 7 natočeních a 2 zrcadleních |

Nová drobnost: v řezu vikýřem 1 : 100 leží svislý řetěz 2 500 a 500 přes stěnu a stříšku vikýře. Ostatní tři řezy
jsou čitelné.

| Doplněný příklad | Výsledek | |
|---|---|---|
| Podhled ve 3D, střechy skryté | šikminy, valba, vikýř i předstěny na místě | sedí |
| IFC, pokoj 1.01 | šikminy 29,87, strop 8,32, kolínka 10,80 m²; objem 59,698 m³; zlom ve výšce 900 | sedí |
| Zakrývání, sada Projekt | horní skříňky čárkovaně, zakrytí stejné jako na webu | sedí |

Sokl pod skříní závisí na stěnách kolem: u stěny je jen vpředu, u volné řady obíhá dokola. Když se otočí jen nábytek
a stěny zůstanou, změní se i jeho zakrytí a je to správně. Se stěnami otočenými zároveň je zakrytí stejné.

IFC jsem četl jako text, v jiném programu otevřené nebylo. Soubory vydání 1 a 2 s podhledem jsem nezkoušel.

## Všechny čtyři náhledy dohromady: stavby 1 až 11

Místní větev `claude/ctyri-nahledy` (`40391c15a`) proti `main` (`46fe94c2d`), ze kterého vychází. Otevřely se uložené
soubory staveb v konečném stavu, stavby se znovu nestavěly. Porovnaly se místnosti, všechny výkazy, kontrola modelu,
všechny půdorysy, řezy a pohledy a PDF u staveb, které mají výkres (bez 3 a 11).

| Co se liší | Kde | Proč |
|---|---|---|
| Obvod kuchyně 15,82 → 15,80 m, součet 47,62 → 47,60 | stavba 2, výpis i PDF | oprava 2-8 v `kresba-stavby`, ručně 15,80 |
| Čísla krátkých kót ustoupila | stavby 1, 8, 9 | `kresba-stavby`; čísla se kryjí méně často |
| Zmizela čára v úrovni podlahy na fasádě a v řezu | stavby 1, 3, 4, 6, 7, 10 | `kresba-stavby`, zdi nad sebou jsou jedna plocha |
| **Útržky té čáry na fasádě** | nejvíc stavba 10 | **chyba**, opraveno v `kresba-stavby` commitem `1cf8831d8` |

Všechny ostatní plochy, objemy a výkazy jsou stejné a konečné míry místností odpovídají zprávám (například 58,78 m²
ve stavbě 4, 57,332 m³ stěn ve stavbě 6, 1 678,34 m² ve stavbě 10). Stavby 5 a 11 se neliší v ničem.

Útržky vznikly tak, že místo zrušené čáry prosvítaly hrany příček a desek uvnitř domu ve stejné výšce. S opravou nad
stejnou větví zmizely a nic jiného se nezměnilo. **Konečný commit větve `996db9464`** (se všemi opravami včetně čalouněného
panelu) dává u všech jedenácti staveb tentýž výsledek.

Číslo 300 ve stavbě 9 leželo na písmenu řezu D. Opraveno v `kresba-stavby` commitem `ebe0c90aa`: číslo, které ustupuje,
uhne i písmenu a šipce řezu. Číslo na svém místě uprostřed kóty zůstává a značka ho krýt může (stavba 1, číslo 575
a řez B; stejná věc jako otevřený nález 4-13).
