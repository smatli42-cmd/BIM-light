---
id: situace
nazev: Situace
oddil: Prvky stavby
poradi: 96
skupiny: [Situace]
---
**Situace** je pohled shora na stavbu a její okolí. Sever je nahoře a dům je otočený podle natočení projektu. Pod
stavbou leží podklady: parcely s čísly, katastrální mapa, letecký snímek, topografická mapa a inženýrské sítě od ČÚZK (státní
zeměměřický úřad).

Vyzkoušej ji na [ukázce situace](ukazka:situace) na [výkresech C.1 až C.3](ukazka:situace-vykresy), na
[sítích a přípojkách](ukazka:situace-site), nebo na [ochranách a omezeních](ukazka:situace-omezeni).

## Jak založit situaci

1. Obsah ▸ **Pohledy** ▸ **Nová situace**.
2. V info boxu ▸ **Podklady** ▸ **Přidat**. Okno ukáže výřez kolem stavby.
3. Vyber výkres: **C.1** širší vztahy, **C.2** katastrální situace, **C.3** koordinační situace. Podle něj se zvolí
   velikost výřezu, měřítko, jemnost snímku i podklady, které výkres potřebuje. Zaškrtnutí můžeš změnit.
4. Rámeček přetáhni, nebo ho za roh zvětši. **Ukázat mapu** stáhne do okna snímek okolí, ať víš, kde jsi.
5. **Stáhnout**. Podklady se uloží do projektu a dál fungují i bez internetu.

Nový pohled rovnou dostane předvolbu výkresu, viz níže.

Projekt bez polohy se nejdřív zeptá na adresu nebo parcelu. Stavbu pak posadí na nalezené místo.

**Co odejde z počítače:** jen výřez mapy (a hledaný text), a to až po Stáhnout, Ukázat mapu, Zkontrolovat nebo Enter.
Jména vlastníků se nestahují.

## Podklady

Seznam v info boxu patří tomuto pohledu, jiná situace se nezmění.

- **Zaškrtnutí** podklad ukáže nebo skryje.
- **Pořadí** změníš tažením za úchop vlevo, nebo šipkami na něm. Nahoře v seznamu = nahoře v kresbě.
- Klikem na název se otevře **Síla** (30, 60, 100 %) a u snímku **Čáry na něm**: bílý lem kolem hranic.
- **Odebrat z projektu** (u parcel, katastrální mapy a ulic je v tlačítku jejich název) smaže podklad ze všech situací.
  `Ctrl+Z` ho vrátí. Vrstevnice patří terénu a odebrat tu nejdou.
- **Zkontrolovat** se zeptá ČÚZK, jestli se něco změnilo. Program sám nic nemění, nahradíš to tlačítkem **Nahradit**.
  Posunutá čísla a označení pozemků zůstanou.

**Budovy a značky** jsou kresba katastrální mapy v ostrých čarách. **Vrstevnice** se počítají z terénu, který musí být
v projektu; po kolika metrech jsou, změníš po kliku na jejich název. **Barvy pozemků** vybarví řešený, dotčené
a sousední pozemky.

## Výkresy C.1, C.2 a C.3

**Předvolba** je hotové nastavení pohledu pro jeden výkres. Najdeš ji v info boxu ▸ **Pohled** ▸ **Předvolba**:

| Předvolba | Měřítko | Co ukáže |
| --- | --- | --- |
| C.1 Širší | 1 : 2000, A3 | topografickou mapu, zvýrazněný pozemek a stavbu |
| C.2 Katastrální | 1 : 500, A3 | katastrální mapu se značkami, barvy pozemků, názvy ulic |
| C.3 Koordinační | 1 : 200, A2 | parcely, vrstevnice po 0,5 m a odstupy stavby |

- **Vytvořit výkres** založí list ve složce *Situační výkresy*: pohled přes celý list, nad razítkem legenda a zdroj.
- Na výkrese jde v info boxu přepnout předvolba a zapnout nebo vypnout podklady. **Legenda** se změní s nimi.
- **Nahoře** ▸ *podle domu* otočí mapu tak, aby dům stál rovně. Severka se otočí také.
- Předvolba nic nestahuje. Když nějaký podklad v projektu chybí, program to řekne.

## Inženýrské sítě

Sítě jsou obrázek z **digitální technické mapy** kraje. V okně **Přidat** zaškrtni **Inženýrské sítě** (u C.3 už zaškrtnuté
jsou), po stažení mají v info boxu vlastní skupinu.

- Každý druh **vypneš zvlášť**. Barevný proužek vpravo otevře sílu a odebrání z projektu.
- **Klik na síť** ukáže správce, způsob zaměření a materiál. Je to dotaz do technické mapy, funguje jen s internetem.
- **Sítě jsou jen orientační.** Upozornění dole v okně i věta na výkrese jsou vidět, dokud je zapnutá aspoň jedna síť.
  Vypnout ani smazat nejdou. Nenahrazují vyjádření správců ani vytyčení v terénu.
- Druh, který mapa ve výřezu nemá, okno po stažení vyjmenuje. Neznamená to, že tam síť není.
- **Polohopis** jsou obrubníky, zdi a stromy ze stejné mapy.
- Službě, která do 20 s neodpoví, zůstane v projektu uložený obrázek s datem stažení.

## Přípojky a ochranná pásma

1. Info box ▸ **Moje přípojky** ▸ vyber druh ▸ **Nakreslit**. Před první přípojkou i sítěmi je skupina pod podklady.
2. Klikej od stavby k řadu, nebo piš délku a `Enter` (`Tab` = úhel). `Backspace` vrátí bod, `Shift` drží směr, `Alt`
   vypne přichycení. Chytá se k rohům stavby, hranicím parcel a hotovým přípojkám.
3. `Enter` nebo dvojklik trasu dokončí, `Esc` rozkreslenou trasu zahodí a druhý `Esc` kreslení ukončí.

- **Vybraná přípojka** ukáže délku, pozemky pod sebou a pole pro průměr, hloubku a pásmo. Bod trasy přetáhni; tah za
  střed úseku přidá lom. `Delete` ji smaže.
- **Ochranné pásmo** je vybarvený pás po obou stranách podle zákona, předpis je pod polem. U elektřiny, plynu a sdělovacích
  vedení vyber, jaké vedení to je. Vlastní šířku napiš do pole, prázdné pole vrátí hodnotu podle zákona.
- Vodovodní a kanalizační přípojka zákonné pásmo nemá, program ukáže pásmo řadu (1,5 m). Závazné je vyjádření správce.
- **(neověřeno)** za předpisem: u přípojky elektřiny a tepla není ověřená platnost pásma, u plynu číslo odstavce.
- Pozemky pod přípojkami, které ještě nejsou označené, nabídne **Označit jako dotčené**.
- Přípojky drží místo v terénu: posun nebo natočení domu je nepohne.

## Odstupy od hranic

Označ svůj pozemek jako **řešený** (viz *Pozemky*). Situace pak ukáže kóty od stavby k jeho hranicím. Kóty se počítají
z modelu, po posunu stavby se samy přepíšou. Vypneš je v info boxu ▸ **Pohled** ▸ **Odstupy od hranic**.

## Čísla parcel

- Číslo má ve všech měřítkách stejnou velikost na papíře, výchozí 2 mm. Změníš ji v info boxu ▸ **Velikost**.
- Na obrazovce program čísla z dálky zvětší, aby šla přečíst. Tisk se tím nemění.
- Číslo **přetáhni** na jiné místo. Mimo svou parcelu dostane odkazovou čáru. **Místo** ▸ **původní** ho vrátí.
- Čísla, která by se kryla, se vynechají. Přednost má řešený pozemek a čísla posunutá rukou.

## Pozemky

Klikni na parcelu a zvol **Vztah**: řešený, dotčený, nebo sousední. Řešený má červenou hranici. Program pak sám
najde parcely se společnou hranicí a nabídne **Označit jako sousední**.

**Tabulka pozemků** ukáže pod mapou vztah, výměru, druh pozemku a čím je pozemek dotčený. Klik na řádek vybere parcelu
v mapě. Text ve sloupci *Čím* doplní program, vlastní napíšeš v info boxu. **Vlastníka** program nikdy nestahuje: zapni
jeho sloupec a jméno dopiš ručně, tlačítko **Otevřít v nahlížení do katastru** ukáže parcelu na stránce ČÚZK. Tabulka je
výkaz *Pozemky*, na výkres ji vložíš jako každý výkaz.

## Ochrany a omezení v místě

Přehled na začátek projektu: památky, archeologie, záplavy, vodní zdroje, chráněná příroda, radon, sesuvy, poddolování,
vrty, památné stromy a bonita půdy (BPEJ).

1. Info box ▸ **Ochrany a omezení** ▸ **Zjistit, co v místě platí**. Okno se jen otevře, nic zatím neodejde.
2. **Zjistit** se zeptá veřejných služeb. Odejde jen obrys řešeného pozemku; když žádný označený není, obrys stavby.
3. **Vložit do výkresu** přidá seznam na nový nebo zvolený výkres, i se zdroji, dnem a upozorněním.

- **Trojúhelník** = v místě platí. **Fajfka** = neplatí. **i** = údaj k zapsání, například radonový index.
- **Otazník** = nezjištěno: služba neodpověděla nebo to neumí. **Neznamená to, že omezení není.**
- Vpravo je zdroj a jak moc se na údaj dá spolehnout.
- **Zjistit znovu** údaje obnoví. Když některá služba mlčí, zůstane u ní starší údaj se svým dnem.
- Po přesunu stavby jinam okno i výkres napíšou, že seznam platí pro jiné místo.
- **Územní plán** žádná společná služba nedává, řádek má odkaz na národní geoportál.
- **Seznam nenahrazuje vyjádření úřadů.** Závazné je vyjádření příslušného úřadu.

## Tisk

Situaci umístíš na výkres jako každý jiný pohled. Severka a věta o zdroji („Podklad: ČÚZK, 2026, CC BY 4.0,
upraveno“) se doplní samy; věta zmizí, až když žádný podklad ČÚZK není vidět. Vyžaduje ji licence dat.

## Časté potíže

- **Klik na síť nic neukázal.** Klikni přesně na čáru, ne do mezery mezi čárkami; zmenšený pohled přiblíž.
- **Snímek nepřišel.** Parcely zůstanou stažené, u snímku stiskni **Zkusit znovu**.
- **Digitální katastrální mapa tu není.** V několika územích ji ČÚZK teprve dokončuje. Program řekne ve kterém a nabídne
  **Stáhnout obrázek mapy**; ten se dá tisknout, jen není z ostrých čar.
- **Snímek po stažení není vidět.** Předvolba výkresu ho má vypnutý, zapni ho v **Podklady** (má-li projekt sítě nebo přípojky, **Ostatní
  podklady**).
- **Odstupy se neukazují.** Žádný pozemek není označený jako řešený, nebo je předvolba C.1 či C.2 má skryté.
- **V 1 : 200 je snímek trochu neostrý.** Jemnější než 12,5 cm na bod ČÚZK nemá.
- **Parcely jsou jen informativní.** Hranici na povolení stavby ověř v katastrální mapě, vytyčení dělá geodet.

## Příkazy

<!-- generuje: prikazy Situace -->
