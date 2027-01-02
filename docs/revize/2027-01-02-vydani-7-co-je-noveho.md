# Co je nového ve vydání 7

> Zkoušeno na souborech z vydání 1 až 6 a na vymyšleném podkroví ([zkouška](2027-01-02-zkouska-novinek.md)).

**Než začneš:** ulož si kopii rozdělaného souboru `.bim`. Co jednou uložíš ve vydání 7, starší vydání 6 už neotevře.
Soubory z vydání 1 až 6 se otevřou samy, nic se v nich neztratí.

**Používáš most k AI?** Nové chování začne platit, až ho aktualizuješ: ve složce BIM-light spusť `git pull --ff-only`
a `npm install`, potom spusť Claude Code znovu. Se starým mostem AI soubor z vydání 7 neotevře.

## Zkontroluj v rozdělaném projektu

Půdorysy, pohledy, výkazy a řezy v sadě *Projekt* zůstávají, až na obklad v bodě 2. Po otevření se samo změní tohle:

1. **Řezy v sadě *Studie*** jsou čistší. Zeď, střecha a strop, které na sebe navazují, tvoří jednu šedou plochu bez čar uvnitř.
   Podlaha má uzavřený obrys a ten končí u líce zdi.
2. **Volný konec zdi u pozednice** zakryje omítka nebo obklad až pod střechu.
3. **Kóta a popisek skrytého prvku** se nekreslí. Když prvek odkryješ, vrátí se.

## Nové

- **Organizátor výkresů.** Klikni na *+ Nový výkres*, napiš název a potvrď klávesou **Enter**. Pak na výkres přetáhni pohledy.
  Pod tučným názvem vidíš všechny, které na něm jsou. Seznam jde sbalit, pohled jde přetáhnout na jiný výkres a dvojklik ho
  otevře.
- **Otočení pohledu na výkresu.** Vyber kresbu a stiskni **R**, nebo použij *Otočit* či šipky u pole *Otočení*. Otáčí se
  po 90°, texty a kóty zůstanou čitelné.
- **Čára vrstvy v šedém řezu.** Ve *Studii* si necháš vykreslit jen vrstvu, kterou chceš, třeba fólii. V *Editoru typů*
  otevři skladbu, klikni na číslo vrstvy a zapni *Čára v řezu*. Platí pro všechny prvky s touto skladbou a ve všech sadách.
- **Kóty v řezu na vrstvy a šikmou střechu.** *Kóta* chytí hranice vrstev stěny, desky a střechy i líc šikmé střechy.
  Tloušťku měří kolmo na šikminu, klávesa **Tab** přepne na svislou a vodorovnou. Když se vrstva nenabízí, řez přibliž.
- **Skrýt kategorii.** Vyber třeba jeden trám a klikni na *Skrýt kategorii*. Skryješ jen ten prvek, všechny stejného typu,
  nebo všechny trámy, a to v jednom pohledu, nebo v celé sadě. Vrátíš je přes *Skryté kategorie*.
- **Složit zpět na vikýř** napíše, která stěna a která míra nesedí a o kolik, když vikýř složit nejde.

## Opravené

- **Rychlé psaní kóty** už neztratí první číslici (ze 450 bývalo 50).
- **Otočený směr řezu** překlopí i kóty a kresbu. Čára, kterou jsi skryl, zůstane skrytá.
- **Plochá střecha ve spádu** jde v řezu kótovat.
- **Řezy a pohledy** se kreslí rychleji: u domu s podkrovím asi o pětinu, venkovní pohledy ještě o něco víc.

## Na co si dát pozor

- **Otočená kresba může přesáhnout okraj listu.** Program na to zatím neupozorní, po otočení ji zkontroluj.
- **Čára vrstvy platí pro typ skladby.** Má-li vikýř vlastní skladbu střechy, zapni ji i tam.
- **Výkresy do DXF** program neumí uložit, jen do PDF.
