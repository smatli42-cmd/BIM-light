# Návrh: rovný podhled pod šikminou

Stav: **návrh ke schválení** (30. 12. 2026). Vychází z nálezu z praxe: rovný podhled má pokračovat za místo, kde protne
šikmý, a šikmina má začít až za kaslíkem. Krytina zůstává celá. Míry v příkladu jsou vymyšlené.

![Dnes a návrh](navrh-rovny-podhled.svg)

## Jak je to dnes

- Otvor ve střeše řeže vždy celou skladbu, i s krytinou.
- Obejití: otvor, do něj náhradní střecha jen s krytinou a pod ni rovná deska. Na fasádě pak zůstane obrys, vata nenavazuje
  a každý pruh jsou tři prvky navíc.

V Revitu a Archicadu se to řeší odečtením pomocného tělesa od střechy. Tady stačí obrys a výška, těleso se kreslit nemusí.

## Co bude nové

**Výřez zespodu:** otvor ve střeše dostane volbu *Vyříznout*:

| Volba | Co se stane |
| --- | --- |
| celou skladbu | jako dnes (vikýř, komín, prostup); u dosavadních otvorů se nic nezmění |
| **zespodu do výšky** | pod zadanou výškou střecha zmizí, nad ní zůstane izolace i krytina; spodní deska (SDK) se uzavře vodorovně |

**Postup:** *Střecha › Otvor › Rovný podhled*, obdélník v půdorysu a hotovo. Výška se předvyplní podle rovného podhledu,
kterého se obdélník dotýká; jinak se zadá světlá výška. Obrys jde tahat jako u jiných otvorů.

## Příklady, co má vyjít

1. Střecha 22°, světlá výška 3 000, pruh široký 500: na konci pruhu je spodek šikminy o **202 mm** níž než rovný podhled.
2. Řez: SDK rovného podhledu i pruhu je jedna souvislá čára, izolace nad nimi také. Krytina je beze změny.
3. Fasáda a 3D zvenku: po pruhu není žádná stopa. Plocha krytiny ve výkazu je stejná.
4. Půdorys: žádný přeškrtnutý obdélník, jen tenká čárkovaná hrana jako u změny výšky podhledu.
5. Místnost: v pruhu platí výška 3 000. Objem místnosti vzroste, podlahová plocha se nezmění.
6. Výkaz: v pruhu se počítá vodorovná plocha SDK místo šikmé a objem izolace se zmenší o odebraný klín.
7. Změna výšky podhledu z 3 000 na 2 950: pruh, který výšku převzal, se posune s ním.
8. Pruh přes příčku mezi dvěma místnostmi: řez je bez silných čar ve vatě, i když konec leží přesně v líci příčky.
9. AI: totéž jedním příkazem se stejným výsledkem. Zpět je vždy jeden krok.

## Na co program upozorní

- **Krokve.** Klín 202 mm je vyšší než SDK s tenkou izolací pod krokvemi, takže krokev by v pruhu vyčnívala pod rovný
  podhled. Je-li krov v modelu, kontrola napíše o kolik. Krokve program sám neřeže.
- Výška nad krytinou nebo pod celou střechou: výřez se nezaloží a program řekne proč.

## Rozhodl Code (změnitelné)

- Kaslík se zatím kreslí jako dosud. Samostatný prvek *Kaslík* podle trámu je další krok, tenhle výřez pro něj připraví místo.
- Výřez jen některých vrstev bez výšky (třeba jen SDK pro revizní dvířka) není součástí návrhu.
- Dosavadní pruhy v projektu se samy nepřevedou; nahradí se ručně nebo přes AI.

## Dopad

- **Formát souborů se zvýší o 1.** Starší soubory se otevřou beze ztráty. Soubor uložený novou verzí vydání 3 neotevře, proto
  se výřez do pracovní verze dostane až s vydáním 4.
- **Rozsah:** odhadem 600 řádků ve třech dávkách: 1. výřez a řez, 2. místnosti, výkazy, fasáda a IFC, 3. ovládání, AI a nápověda.
- **Pořadí:** až po opravách napojení stropu na střechu, protože sahá do stejných míst programu.
- **Riziko:** dnešní řezání střechy umí roviny svislé a kolmé ke střeše, vodorovná je nová. Ověří se hned v první dávce.

## K rozhodnutí

Souhlasíš s výřezem zespodu do výšky podle obrázku?
