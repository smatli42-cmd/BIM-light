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

1. **Nový pohled:** nastav okno, jak chceš (sada, měřítko), a v **Obsah ▸ Pohledy** klikni na **+ Nový pohled
   z okna** (nebo ikonu nového pohledu v hlavičce okna). Pohled vznikne jako kopie toho, co vidíš, hned se
   **otevře** a jeho název je připravený k přepsání – napiš ho a dej Enter. Je-li v okně otevřený řez, pohled
   (fasáda) nebo výkres místnosti, vznikne jeho kopie („Jižní (2)“) se stejným nastavením, ne půdorys. Kopie
   řezu, pohledu a výkresu místnosti se ukáže v **Obsah ▸ Pohledy** pod půdorysy (× ji z Pohledů odebere).
2. **Uprav zobrazení:** pod hlavičkou okna je pruh *„Uložený pohled … · úpravy zobrazení se ukládají do tohoto
   pohledu“*. Skryj vrstvu v panelu Vrstvy, změň měřítko, podrobnost nebo sloupec *Tento pohled* v Nastavení
   zobrazení – vše se ukládá **rovnou do pohledu**, nic dalšího se neukládá. V seznamu je otevřený pohled tučně
   se štítkem **otevřený** a značkou **● N** (počet úprav oproti stylu).
3. **Zpět ke kreslení:** v pruhu klikni na **← Pracovní okno 1.NP**, nebo na podlaží v Obsah ▸ Projekt, nebo na
   sadu nahoře (vždy otevře pracovní okno). Záložka pracovního okna má text **· pracovní**.
4. **Otevřít pohled znovu:** v Obsah ▸ Pohledy na něj **jednou klikni**.
5. **Duplikovat, přejmenovat, smazat:** **⋯** na konci řádku, nebo pravé tlačítko na pohledu (stejně u řezů,
   pohledů na dům a výkresů obkladu v Obsahu › Projekt): *Otevřít*,
   *Duplikovat* (kopie „Název (2)“, hned otevřená), *Přejmenovat* (F2), *Smazat* (Delete). Smazání se zeptá jen
   u pohledu umístěného na výkresu (zůstalo by tam prázdné místo); jinak vrátí **Zpět**.

<!-- generuje: klavesy Seznam v Obsahu -->

## Seznam pohledů

Pohledy jsou po **složkách** (např. *Půdorysy DSP*, *Pro statika*; složku nastavíš v *Nastavení pohledu ▸
Složka*), u každého měřítko, styl a značka **● N** nebo **🔒** (zamčený). Nahoře filtr *Všechny sady* / *Sada:*
(jen pohledy jednoho stylu) a hledání. **Nový prázdný půdorys…** založí uložený půdorys z vybraného podlaží, stylu a měřítka (pole Podlaží, Styl, Měřítko).

**Hromadně:** zaškrtni pohledy a v liště *Vybráno N* změň styl, měřítko nebo složku, **Vrátit k stylu**,
**Zamknout / Odemknout**. **Přenést úpravy z „…“** zkopíruje úpravy otevřeného pohledu na zaškrtnuté. Každá
hromadná změna je jeden krok Zpět.

## Přehledný seznam (na vyzkoušení)

Nový vzhled *Projektu* a *Pohledů* pro dlouhé projekty zapneš odkazem na scénu [Dlouhý Obsah](ukazka:obsah-dlouhy)
s přepínačem `obsah-seznam`.

- **Sbalit:** klik na hlavičku skupiny, složky nebo kusu nábytku; **Sbalit** nahoře sbalí všechno. U sbalené skupiny je
  počet, a když je v ní otevřený pohled, i jeho jméno. Prohlížeč si sbalení pamatuje.
- **Hledat** jde bez háčků, i podle kusu, místnosti a čísla výkresu. Dole je, kolik výsledků má druhá záložka.
- **Patička** ukazuje otevřený pohled; klik ho v seznamu najde.
- **Pohledy:** pod názvem je měřítko a číslo výkresu, nebo *bez výkresu*. *Dělit a filtrovat* skládá seznam podle složky,
  druhu, kusu nebo výkresu a umí nechat *Jen bez výkresu* a jednu sadu.
- **⋯** u řádku, kusu a složky: otevřít, zařadit do Pohledů, umístit na výkres, přesunout do složky, duplikovat,
  přejmenovat (F2), smazat (Delete). **+** založí nový pohled.
- **Nastavení pohledu** a **Úpravy pohledu** jsou v info boxu vlevo, ne pod seznamem.

## Upraveno oproti stylu

Pod seznamem je výčet úprav otevřeného pohledu, každá jedním řádkem (*Vrstvy: Nábytek skryto* …):
**↺** vrátí jednu úpravu k stylu, **Vrátit vše k stylu** všechny; **↥** uloží úpravu do stylu, **Uložit do
stylu…** všechny (změní se i ostatní pohledy stylu – program řekne kolik); **Uložit jako nový styl…** založí
styl z pohledu. Vše, co pohled nemá upravené, sleduje styl. Skryté prvky (Skrýt v pohledu) mezi úpravy nepatří.

## Pravidla jen pro tento pohled

*Pravidla pohledu* pod výčtem: zaškrtni pravidlo projektu, nebo vyber vrstvu a barvu a **+ Pravidlo jen zde**
(např. trámy červeně jen v pohledu stropů). Mají přednost před pravidly stylu; info box (*proč*) u prvku napíše
*pravidlo pohledu …*.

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
`style.applyViewOverrides`, `view.setLock` (s `onConflict`), `view.setFolder`, `view.setMany`. Seznam pohledů
(i výkresy, na kterých jsou) vrátí dotaz `view.list`, výčet úprav jednoho pohledu `view.diff`. Které pohledy ještě
nejsou na výkresu, řekne `sheet.list` (prázdné `sheets` u pohledu).
