---
id: ulozene-pohledy
nazev: Uložené pohledy
oddil: Anotace a pohledy
poradi: 14
skupiny: []
---
**Uložený pohled** je pohled, který vypadá přesně tak, jak bude na výkresu: podlaží, výřez, měřítko, **styl**
a tvoje úpravy (skrytá vrstva, pravidlo, podrobnost). Jako pohled v prohlížeči projektu Revitu – každý výkresový
pohled si připravíš zvlášť. Vedle něj má každé podlaží **pracovní okno**: tam kreslíš a jeho vzhled přepíná sada
nahoře (Studie / Projekt / Elektro…). Uložené pohledy se sadou nemění.

## Krok za krokem

1. **Nový pohled:** nastav okno, jak chceš (sada, měřítko), a v **Obsah ▸ Pohledy** klikni na **+** a *Nový
   pohled z okna* (nebo ikonu **Nový pohled z okna** vpravo v pruhu záložek). Pohled vznikne jako kopie toho, co vidíš, hned se
   **otevře** a jeho název je připravený k přepsání – napiš ho a dej Enter. Je-li v okně otevřený řez, pohled
   (fasáda) nebo výkres místnosti, vznikne jeho kopie („Jižní (2)“) se stejným nastavením, ne půdorys. Kopie
   řezu, pohledu a výkresu místnosti se ukáže také v **Obsah ▸ Pohledy**.
2. **Uprav zobrazení:** info box má nahoře *uložený pohled „…“*. Skryj vrstvu v panelu Vrstvy, změň měřítko, podrobnost nebo sloupec *Tento pohled* v Nastavení
   zobrazení – vše se ukládá **rovnou do pohledu**, nic dalšího se neukládá. V seznamu má otevřený pohled modrý podklad,
   štítek **otevřený** a značku **● N** (počet úprav oproti stylu).
   Okno s pohledem z **Obsah ▸ Pohledy** (i kopie řezu, fasády, výkresu místnosti a 3D) má dokola **světlý
   rámeček** a štítek *Uložený pohled „…“ – zobrazení se mění jen tady*; pracovní okno nic. U půdorysu klik na štítek
   vrátí pracovní okno. Rámeček je jen na obrazovce, do PDF ani na výkres nejde. Vyzkoušej ve scéně
   [Rámeček uloženého pohledu](ukazka:ramecek-pohledu).
3. **Zpět ke kreslení:** v info boxu klikni na **← Pracovní okno 1.NP**, nebo na podlaží v Obsah ▸ Projekt, nebo na
   sadu nahoře (vždy otevře pracovní okno). Záložka pracovního okna má jen název podlaží.
4. **Otevřít pohled znovu:** v Obsah ▸ Pohledy na něj **jednou klikni**.
5. **Duplikovat, přejmenovat, smazat:** **⋯** na konci řádku, nebo pravé tlačítko na pohledu (stejně u všech
   řádků v Obsahu › Projekt): *Otevřít*, *Duplikovat* (kopie „Název (2)“, hned otevřená), *Přejmenovat* (F2), *Smazat* (Delete). Smazání se zeptá jen
   u pohledu umístěného na výkresu (zůstalo by tam prázdné místo); jinak vrátí **Zpět**.

<!-- generuje: klavesy Seznam v Obsahu -->

## Sada nahoře podle okna (zatím s `?flags=sada-okna`)

Vyzkoušej ve scéně [Sada v liště podle okna](ukazka:sada-okna).

- **Sada ▾** nahoře ukazuje sadu okna, na které se díváš: pracovního okna, uloženého pohledu, řezu, fasády, výkresu
  obkladu i 3D. Při dvou oknech platí to aktivní. Výkaz a výkres sadu nemají, je tam „–“.
- **Jiná sada** se vybere jen tomuto oknu; Zpět ji vrátí. Úpravy pohledu zůstanou u původní sady a s ní se vrátí, jen
  vlastní kombinace vrstev se zruší (program to napíše); 3D pohledu zůstane.
- **Hvězdička** u sady: okno je upravené. Patří sem i jiné **Vrstvy** než v sadě – řádek *Kombinace vrstev …* v Úpravách
  pohledu, ↺ je vrátí, ↥ uloží do sady.
- **Odkrýt ručně skryté (N)**: prvky skryl příkaz *Skrýt v pohledu*, ne sada, proto je jiná sada nevrátí.
- **Pracovní okno v sadě…** dole v nabídce otevře pracovní okno podlaží; pohled zůstane, jak je.

## Seznamy Projekt a Pohledy

Dlouhý projekt si vyzkoušej ve scéně [Dlouhý Obsah](ukazka:obsah-dlouhy).

- **Sbalit:** klik na hlavičku skupiny, složky nebo kusu nábytku; **Sbalit** nahoře sbalí všechno. U sbalené skupiny je
  počet, a když je v ní otevřený pohled, i jeho jméno. Prohlížeč si sbalení pamatuje.
- **Hledat** jde bez háčků, i podle kusu, místnosti a čísla výkresu. Dole je, kolik výsledků má druhá záložka.
- **Patička** ukazuje otevřený pohled; klik ho v seznamu najde.
- **Pohledy:** pod názvem je měřítko a číslo výkresu, nebo *bez výkresu*, a značka **● N** nebo **🔒** (zamčený). *Dělit
  a filtrovat* skládá seznam podle složky, druhu, kusu nebo výkresu a umí nechat *Jen bez výkresu* a jednu sadu.
- **⋯** u řádku, kusu a složky: otevřít, zařadit do Pohledů, umístit na výkres, přesunout do složky, duplikovat,
  přejmenovat (F2), smazat (Delete).
- **+** v Pohledech založí pohled z okna, situaci, *Novou složku*, i prázdnou, nebo **Nový prázdný půdorys…**
  z vybraného podlaží, stylu a měřítka (pole Podlaží, Styl, Měřítko).
- **Složky** drží půdorysy, řezy, fasády, kusy, obklady i 3D dohromady. Pohled přetáhni na složku, nebo mezi řádky na
  místo, kam patří; složku přetáhni za hlavičku. Vybrané pohledy jdou táhnout najednou. Totéž je v **⋯**: *Přesunout do
  složky…*, *Posunout výš* a *níž*. *Zrušit složku, pohledy nechat* pohledy nesmaže, najdeš je dole v *Bez složky*.
- Nově zařazený řez, fasáda, kus, obklad a 3D jde sám do složky, kde už jsou pohledy téhož kusu nebo druhu.
- **Nastavení pohledu** (název, složka, styl) a **Úpravy pohledu** jsou v info boxu vlevo.

**Hromadně:** **Vybrat** (v úzkém panelu v nabídce *Dělit a filtrovat*), nebo Ctrl a Shift + klik, zaškrtni řádky,
celou skupinu nebo kus. Dole se u *Vybráno N* ukáže, co s nimi jde:

- **Projekt:** *Zařadit do Pohledů*, *Na výkres* (nový nebo stávající), pod *Další* rovnou do složky a *Smazat*.
- **Pohledy:** *Na výkres*, *Do složky*, *Měřítko*, pod *Další* sada, **Vrátit ke stylu**, **Zamknout / Odemknout**,
  **Přenést úpravy z „…“** otevřeného pohledu a *Odebrat z Pohledů*.

Měřítko a sada platí i pro řezy a výkresy místností, úpravy a zámek jen pro uložené půdorysy. Každá hromadná změna je
jeden krok Zpět.

## Upraveno oproti stylu

V info boxu je v části **Úpravy pohledu** výčet úprav otevřeného pohledu, každá jedním řádkem (*Vrstvy: Nábytek skryto* …):
**↺** vrátí jednu úpravu k stylu, **Vrátit vše k stylu** všechny; **↥** uloží úpravu do stylu, **Uložit do
stylu…** všechny (změní se i ostatní pohledy stylu – program řekne kolik); **Uložit jako nový styl…** založí
styl z pohledu. Vše, co pohled nemá upravené, sleduje styl. Skryté prvky (Skrýt v pohledu) mezi úpravy nepatří.

Řez a pohled na fasádu mají **Uložit jako nový styl…** v info boxu pod výběrem *Sada*, když se liší od stylu. Měřítko,
skryté prvky a skryté čáry se do stylu neukládají, zůstanou u výkresu. Jak styl použít jinde:
[Nastavení zobrazení](napoveda:nastaveni-zobrazeni).

## Pravidla jen pro tento pohled

*Pravidla pohledu* pod výčtem: zaškrtni pravidlo projektu, nebo vyber vrstvu a barvu a **+ Pravidlo jen zde**
(např. trámy červeně jen v pohledu stropů). Mají přednost před pravidly stylu; info box (*proč*) u prvku napíše
*pravidlo pohledu …*. **✕** smaže pravidlo z celého projektu, i z ostatních pohledů. V řezu, pohledu na fasádu a 3D pravidla
nastaví AI.

Místní úpravy si pohled, řez, 3D pohled i pohled místnosti **pamatuje u každého stylu zvlášť**: přepnutím stylu zmizí,
návratem na původní styl se vrátí a program pokaždé vypíše, které to jsou. **Vrátit vše k stylu** smaže jen úpravy
u právě nastaveného stylu.

## Zámek „Přesně podle stylu“

**🔒 Přesně podle stylu** zamkne pohled na styl: místní úpravy nejdou, změny stylu se propisují vždy. Má-li
pohled úpravy, program se zeptá: **vrátit k stylu**, nebo **uložit do stylu**. Nový pohled je odemčený.

Vyzkoušej [Uložené pohledy – ovládání jako v Revitu](ukazka:pohledy-ovladani) a [Uložené pohledy – úpravy
a zámek](ukazka:pohledy-upravy). Související: [Styly a sady](napoveda:styly-sady),
[Nastavení zobrazení](napoveda:nastaveni-zobrazeni).

## AI

AI dělá totéž příkazy: nový pohled z okna `organizer.addView` s `copy: true` (půdorys, řez / pohled i výkres
místnosti, stejný druh jako zdroj), Duplikovat `view.save`, `view.rename`, `view.delete`, otevřít
pohled nástrojem `app_view`; úpravy `view.setRules`, `rule.create`, `view.resetOverrides`, `view.copyOverrides`,
`style.applyViewOverrides`, `style.saveFromView` (i řez a fasáda), `view.setLock` (s `onConflict`), `view.setFolder`, `view.setMany`. Složky pro všechny druhy pohledů: přehled
`viewFolder.list`, založit, přejmenovat, posunout a zrušit `viewFolder.create`, `viewFolder.update`,
`viewFolder.delete`; pohledy do složky na dané místo `viewFolder.place`. Hromadně: `organizer.addViews`,
`organizer.placeViews`, `organizer.updateViews`, `organizer.removeViews`, `organizer.deleteViews`. Seznam pohledů
(i výkresy, na kterých jsou) vrátí dotaz `view.list`, výčet úprav jednoho pohledu `view.diff`. Které pohledy ještě
nejsou na výkresu, řekne `sheet.list` (prázdné `sheets` u pohledu).
