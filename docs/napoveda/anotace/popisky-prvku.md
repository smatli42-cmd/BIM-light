---
id: popisky-prvku
nazev: Popisky prvků
oddil: Anotace a pohledy
poradi: 24
nastroje: []
skupiny: [Popisky]
---
**Popiska prvku** je značka s údaji, které se berou živě z prvku: označení, rozměry, materiál, místnost. Mají
ji nábytek, okna, dveře a stěny. Co v popisce stojí a jak vypadá, určuje její **typ**; jedna
úprava typu změní všechny jeho popisky na všech výkresech. Zkus [ukázku nábytku](ukazka:popisky),
[ukázku oken a dveří](ukazka:popisky-okna), [ukázku stěn](ukazka:popisky-steny)
a [ukázku řezu a pohledu](ukazka:popisky-rezy).

## Editor popisek

**Editor typů › Popisky** (*Knihovna › Typy › Otevřít Editor typů*). Vlevo jsou typy, uprostřed náhled na skutečném kusu, vpravo sekce. Vše platí hned
a jde vrátit přes Zpět. Společné ovládání okna: [Editor typů – povrchy a popisky](napoveda:typy-povrchu).

- **Náhled na:** vyber kus z projektu. Popisku jde v náhledu odtáhnout, ať vidíš odkazovou čáru; výkres se tím
  nemění. *Na výkrese 1 : 50* ukáže skutečnou velikost na papíře.
- **Pod názvem** je napsáno, kolik popisek se změní; klik na počet ukáže seznam pohledů.
- **Obsah:** řádky ze štítků. **+ Pole** přidá údaj (jsou to pole výpisu nábytku, u oken, dveří a stěn
  jejich výkazu), mezi štítky piš pevný text,
  třeba „ × “. Klik na štítek nastaví text před a za hodnotou, jednotku, desetinná místa a mezeru v tisících
  (1 970). Pořadí změníš tažením
  za tečky vlevo. Řádek stojí v kolečku, nebo pod ním.
- **Prázdný údaj:** řádek bez hodnoty se vynechá i s pevným textem („mat.: “), nebo ukáže pomlčku.
- **Jen když…** kreslí řádek jen u prvků, které splní podmínku (šířka větší než 600). Pole Hodnota napoví hodnoty z projektu; u ano / ne
  piš *ano*, nebo *ne*.
- **Tvar a velikost:** kolečko, elipsa, rámeček, polička, nebo jen text; velikost v mm na papíře. S velikostí
  roste i písmo, dokud mu nedáš vlastní výšku. Dlouhé označení protáhne kolečko do oválu.
- **Písmo, čára a výplň:** šedé „podle sady“ se řídí sadou pohledu, vlastní hodnota ho přebije.
- **Odkazová čára:** *Automaticky* se nakreslí, jen když je **celá** popiska mimo prvek; *Nikdy* ji vypne.

**Nový ▾** založí typ, **Duplikovat** zkopíruje vybraný. **⋯** ho nastaví jako výchozí, vrátí původní podobu,
nebo smaže; popisky smazaného typu dostanou jiný, který vybereš.

## Vybraná popiska

Info box ukáže typ s obrázkem. Jiný typ dostane jen tenhle prvek, a to na všech výkresech – stejný kus má všude
stejnou popisku. **Upravit typ…** otevře editor, **Nový typ z tohoto…** udělá kopii jen pro tento prvek.
Níž je odkazová čára této popisky (podle typu / automaticky / nikdy), **Vrátit na střed prvku**, **Zamknout polohu**
a **Zrušit vazbu** – z popisky zůstane obyčejný text.

## Okna a dveře

Popisku okna a dveří nevkládáš: kreslí se v půdorysu sama a zapíná ji sada pohledu (**Nastavení zobrazení**,
položky *Popiska okna*, *Popiska dveří*, *Označení dveří*). Typ určuje, co v ní stojí.

- **Okno** má popisku před vnějším lícem, výchozí typ je *Kolečko* (O01) s čárou do okna.
- **Dveře** mají místa dvě a každé má svůj výchozí typ: **v ose dveří** (*Šířka / výška*, tedy průchod a výška
  otvoru) a **před dveřmi** (*Kolečko* D01, v sadách vypnuté). Popisku v ose nejde posunout a čáru nemá.
- **Výchozí typ** změníš v editoru: vyber typ a **⋯ › Nastavit jako výchozí**. Dostanou ho všechna okna
  (dveře), která nemají vlastní typ. Sada pohledu ani měřítko typ nemění.
- **Jiný typ jen u jednoho kusu:** vyber okno nebo dveře a v info boxu klikni na *Popiska*. Je tam i odkaz
  **Upravit typ popisky…**, **Nový typ z tohoto…** a odkazová čára tohoto kusu.
- **D01 a pod ním 800 / 1 970:** typ *Šířka / výška*, první řádek *Označení*, druhý *Průchod* „ / “ *Výška otvoru*.
- „**teď skryté**“ u typu znamená, že jeho popisky sada pohledu právě nekreslí.

## Stěny

Značku stěny vložíš v info boxu stěny (*Popis › Značka typu v půdorysu*), nebo všem stěnám podlaží najednou. Výchozí typ
*Značka typu* je kroužek S1; stojí u líce stěny a odkazovou čáru nemá.

- **S1 a pod ním 300:** v editoru vyber *Značka typu*, **+ Řádek**, **+ Pole › Tloušťka**. Změní se všechny kroužky.
- **Další pole:** název, výška, délka, plocha, materiál jádra (vrstvy s funkcí jádro) a **U**, součinitel prostupu
  tepla. U je orientační výpočet ze skladby; je prázdné, když některému materiálu chybí λ, když má typ víc výškových
  pásů, nebo proměnnou tloušťku.
- **Jiný typ jen u jedné stěny:** klikni na značku (vybere se její stěna) a v info boxu na *Popiska*. Je tam i odkaz
  **Upravit typ popisky…** a **Nový typ z tohoto…**.

## Řez a pohled

Popiska v řezu a pohledu má stejný typ, a tedy stejný obsah, tvar a velikost jako v půdorysu.

- **Zapnutí:** otevři řez nebo pohled a bez výběru v info boxu otevři **Popsat najednou**. Štítky **Okna**, **Dveře**
  a v řezu **Stěny** zapnou popisky jen v tomto výkrese. Pro celou sadu jsou v **Nastavení zobrazení**
  (*Popiska okna v řezu a pohledu* a další). Nové výkresy je mají vypnuté.
- **Kde stojí:** u okna a dveří viděných zepředu na jejich středu, u okna v rovině řezu vedle vnějšího líce s čarou,
  u řezané stěny vedle líce. Když je místo obsazené kótou nebo textem, popiska uhne.
  Kolečko a rámeček na okně mají bílý podklad, aby se text četl.
- **Co je zakryté**, popisku nemá – okno na odvrácené straně domu ani skříň za příčkou.
- **Posun:** popisku chyť a táhni. Platí jen v tomto výkrese a popiska jde dál s prvkem. Zpátky ji dá *Popsat
  najednou › Vrátit posunuté popisky*.

## Popsat jen některý nábytek

*Popsat najednou › **Popsat jen některý nábytek…*** popíše jen kusy, které splní podmínku, třeba *Výška – je větší než –
2000*. **+ A zároveň…** přidá další, například *Druh – je – atyp* (jen skříně). Popsaný kus další popisku nedostane, takže
to můžeš spustit znovu po každé změně. **Jen jednou za stejné označení v místnosti** popíše z řady stejných skříní jednu.

## Přepsat označení

**Dvojklik na označení v popisce** (O01, A12, S1) otevře pole; Enter přepíše označení prvku ve všech výkresech
a výkazech. Obsazené označení program odmítne, prázdné pole vrátí číslo podle pořadí. U stěny se mění značka jejího typu, tedy
u všech stěn toho typu, a prázdná být nesmí. Vypočtený údaj (rozměr, plocha) se přepsat nedá.

## Vrstvy a jiný projekt

- Vrstva **Anotace › Popisky › Popisky nábytku** skryje jen popisky nábytku; volné texty zůstanou vidět.
- **Skryješ-li prvek** (samotný, kategorii, v sadě nebo dočasně), jeho popisek se nekreslí a po odkrytí se vrátí. Platí i pro
  popis skladby v řezu. Popisek společný skupině stejných základů zůstane, dokud je vidět aspoň jeden z nich.
- **Prvek vložený z jiného projektu** (skříň, okno, dveře, stěna) si vlastní typ popisky vezme s sebou. Stejný typ se
  nezdvojí, jiný typ stejného názvu přibude jako „(2)“. Prvek bez vlastního typu dostane výchozí typ projektu.
- **Převzít nastavení** má část *Typy popisek*; typy jdou i v balíčku nastavení zobrazení.

Označení a posun popisky: [Okna a dveře](napoveda:okna-dvere).

Jak popisky nábytku vložit: [Nábytek](napoveda:nabytek) a [Výkres interiéru](napoveda:vykres-interieru).

## Příkazy

<!-- generuje: prikazy Popisky -->
