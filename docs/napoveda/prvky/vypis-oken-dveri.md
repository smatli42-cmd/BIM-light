---
id: vypis-oken-dveri
nazev: Výpis oken a výpis dveří
oddil: Prvky stavby
poradi: 41
skupiny: [Výkazy]
---
Každý projekt má dva výpisy: **Výpis oken** (i se střešními okny, balkonovými dveřmi a HS portálem – vyrábí je
výrobce oken) a **Výpis dveří**. Obsah se počítá z modelu, takže po každé změně sedí. Najdeš je v *Obsah › Výkazy*.
Stejné kusy jsou na jednom řádku s počtem; jiný rozměr, parapet nebo levé / pravé = další řádek.

## Obrázek a podoba

**Ozubené kolo** vpravo v záhlaví okna výkazu otevře nastavení vedle tabulky a zase ho zavře:

- **Podoba** – klikni na obrázek: *Tabulka* má obrázek v řádku, *Karty* dají na každý řádek jedno pole s velkým
  obrázkem nahoře a údaji pod ním.
- **Obrázek prvku** – jeden přepínač. Schéma ukazuje členění, tvar a značku otevírání, u dveří i kliku.
- **Měřítko** – jedno pro celý výpis, výchozí 1 : 50. Větší obrázek dostane větší řádek nebo kartu, nikdy se neořízne.
- **Kóty šířky a výšky** – *bez*, *otvor* (stavební otvor), *rám* (výrobní rozměr, u dveří *zárubeň*), nebo *obojí*.
- **Pohled** – okna *zvenku* (výchozí) nebo *zevnitř*; dveře *ze strany otevírání*, odkud platí levé a pravé.
- **Sloupce** – u dveří třeba průchod, zárubeň, práh, požární odolnost a kování; u oken parapet, zasklení, Uw
  a otevírání. Zasklení, Uw a odolnost vyplníš v Editoru typů.

Písmo, čáry, šířky sloupců a uložené styly: [Vzhled výkazu](napoveda:vzhled-vykazu).

## Bourané prvky při přestavbě

Nový výkaz počítá **stávající a nové** prvky, bourané ne. Platí to pro každý výkaz, jehož prvky mají stav: stěny,
místnosti, okna, dveře, nábytek a další.

- **Stav** v nastavení výkazu určuje, co se počítá. Zaškrtni *bourání*, když ho chceš přičíst; nic zaškrtnuté = vše.
- **Výkaz bourání:** založ další výkaz a nech zaškrtnuté jen *bourání*.
- **„včetně bouraných“** za názvem výkazu, v okně i na výkresu, znamená, že jsou v součtu i bourané prvky. Uvidíš to
  hlavně u výkazů založených dřív: jejich čísla se nemění, dokud Stav nenastavíš.

Pro AI `schedule.create` a `schedule.update` (ve `filter` pole `statuses`); `schedule.table` vrací poznámku v `nameNote`.

## Jen některé prvky (filtr)

Každý výkaz kromě legendy situace a podhledů jde omezit podmínkou. Zkus [ukázku filtrů](ukazka:filtry-vykazu).

1. V okně výkazu otevři **ozubené kolo** a v části *Jen prvky, kde…* vyber v **+ Přidat podmínku…** údaj, třeba
   *Místnost*, *Požární odolnost* nebo *Tloušťka*. Nemusí to být sloupec výkazu.
2. Vyber hodnotu; nabízejí se ty, které v projektu jsou. U čísel je připravené *je větší než*, stačí číslo napsat.
   Jde zvolit i *je*, *není*, *je menší než*, *obsahuje*, *je prázdné* a *není prázdné*.
3. Další podmínka platí zároveň s první, nejvýš jich je šest. Koš podmínku odebere.

- Počty, mezisoučty i *Celkem* sečtou jen to, co filtrem prošlo – v okně, na výkresu, v PDF i v CSV.
- Za názvem výkazu je **filtrováno**. V okně na něj najeď a uvidíš podmínky, klik otevře nastavení. V CSV jsou podmínky dole.
- Když nic nevyhoví, výkaz napíše které podmínce. Stane se to i po přejmenování nebo smazání místnosti; vyber pak jinou hodnotu.
- *Podlaží*, *Stav* a u nábytku *Místnost* fungují dál jako dřív a platí spolu s podmínkami. Poznámku „filtrováno“ nedělají.

### Dva výkazy s různým filtrem

Třeba tabulka místností zvlášť pro přízemí a zvlášť pro podkroví, každá na jiném výkresu:

1. V *Obsah › Projekt › Výkazy* klikni na **⋯** u výkazu (nebo pravým tlačítkem) a zvol **Duplikovat**. Vznikne kopie
   „Název (2)“ se všemi sloupci, řazením, filtrem i podobou, otevře se a její název jde hned přepsat.
2. V kopii otevři **ozubené kolo** a změň podmínku. Původní výkaz zůstane, jak byl.
3. Každý výkaz dej na svůj výkres tlačítkem **Umístit na výkresy**. Kopie se na výkres sama nevloží.

Když vybereš výkaz na výkresu, panel vlevo ukáže jeho filtr a **Upravit filtr** otevře nastavení podmínek.

Pro AI: kopie `schedule.duplicate`, pole `conditions` ve `filter` (`schedule.create`, `schedule.update`); hodnoty k výběru dá dotaz `schedule.values`.

## Na výkres a do PDF

- **Umístit na výkresy** založí výkres s výpisem a otevře ho. Dlouhý výpis se zlomí do sloupců nebo řad karet a co se
  nevejde, pokračuje na dalším listu („Výpis dveří – pokračování“). Formát se zvolí tak, aby stačily nejvýš dva listy.
- Když výpis později naroste, na posledním listu stojí *Výkaz pokračuje*: klikni na něj a vlevo dej *Doplnit další
  listy*. Po změně měřítka nebo podoby se výpis na listech přeskládá sám.
- Na výkres, který už máš, přetáhni výkaz v Organizátoru. Vybraný výkaz má vlevo *Lámat po (mm)* nebo *Karet v řadě*.
- PDF má obrázky jako čáry (jdou zvětšit bez ztráty). **CSV** je bez obrázků.

**Typický postup:** *Obsah › Výkazy › Výpis dveří* → *Karty* → měřítko 1 : 25 → *Umístit na výkresy* → *Exportovat
PDF…*. Vyzkoušej na [ukázce výpisů](ukazka:vypis-oken). Pro AI `schedule.update` (`picture`, `form`),
`sheet.placeSchedule`, `sheet.continueSchedule` a `sheet.scheduleLayout`; co jde zvolit, vrátí `schedule.fields`.

## Příkazy

<!-- generuje: prikazy Výkazy -->
