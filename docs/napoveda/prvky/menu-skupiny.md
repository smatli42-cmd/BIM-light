---
id: menu-skupiny
nazev: Úprava skupiny a menu pracovní desky
oddil: Prvky stavby
poradi: 42
---
Vyzkoušej ve scéně
[Menu skupiny a pracovní desky](ukazka:menu-skupiny) (kuchyně do L a poloostrov z [Spojů desky](napoveda:nabytek-deska-spoje)).

## Prvky skupiny

Vybraná skupina ukáže v info boxu seznam **Prvky skupiny**: první čtyři prvky s rozměrem (u desky druh spoje)
a „další N“. Klik na řádek vybere ten prvek – bez otevírání úprav. Nad jeho vlastnostmi je řádek
**‹ Skupina <název>**; ten nebo **Esc** vrátí výběr na celou skupinu.

## Úprava skupiny

*Upravit skupinu* otevře v liště příkazů kartu **Úprava skupiny** s názvem a tlačítky **Přidat**, **Odebrat**,
**Zrušit** a **Hotovo** (místo plovoucí lišty). Okolí skupiny je šedé a plné – v půdorysu, řezu i ve 3D – a
okno nese štítek *Úprava skupiny: název*. Bez výběru info box ukazuje celý seznam prvků skupiny; Esc s vybraným
prvkem vrátí info box na seznam. Šedé prvky do skupiny nepatří: vyber je a dej *Přidat*.

## Menu pracovní desky

V projektu má info box desky jen souhrn a tlačítko **Upravit v editoru** (u desky mimo sestavu
**Seskupit a upravit v editoru**). V editoru sestavy jsou v záložce **Nastavit**
přesahy, spoje a materiál a řádky **Rohy desky**, **Spoje desky** a **Výřezy desky**. V půdorysu editoru jsou
u vybrané desky u rohů a T **značky spojů** (kroužek s číslem); klik
nabídne *Bez spoje – jeden kus*, *Na pokos*, *Na tupo – končí tahle řada*, *Na tupo – končí druhá řada* (u T jen dvě
volby). Každá volba je jeden krok Zpět.

AI: `group.members` (seznam prvků skupiny s popisky), `worktop.list` (`junctionMarks`), `worktop.setJunction`.
