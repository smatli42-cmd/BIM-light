---
id: nabytek-deska-spoje
nazev: Pracovní deska – spoje v rohu, skupiny, výřezy dílců
oddil: Prvky stavby
poradi: 41
---
Doplněk stránky [Nábytek](napoveda:nabytek#pracovní-deska). Vyzkoušej ve scéně
[Pracovní deska E4f](ukazka:deska-spoje).

## Spoj v rohu a v T

**Spoj** je vztah konce řady skříněk k druhé řadě (jako napojení stěn), ne čára: když posuneš skříňky,
spára se spočítá znovu.

- **Pokos** – roh kuchyně do L se dělí šikmo od vnitřního rohu (průsečík předních hran) k vnějšímu (průsečík
  zadních hran). Oba kusy mají přířez v legendě dílců.
- **Na tupo** – řada, u které spoj nastavíš, končí na přední hraně druhé řady; druhá řada jde rohem celá.
- **T** (poloostrov od čela linky) – jen na tupo: kratší řada končí na hraně dlouhé. Pokos program odmítne.
- **Bez spoje** – roh je jeden kus (jako dosud); rovné spoje „mm od levého konce“ dělí jen řadu, po které
  se měří.

Jak na to: v editoru sestavy klikni na desku; v **Nastavit** je u každého konce řady, který naráží na jinou řadu,
oddíl *Spoj v rohu, řada od K5* (nebo *Spoj v T, …*) s volbami *Bez spoje*, *Na pokos* a *Na tupo*. Jeden roh má jeden spoj – nová volba ten starý nahradí. Smažeš-li
skříňku, jejíž konec spoj nesl, spoj zanikne a roh je jeden kus. Kopie skupiny přenese spoj na kopie skříněk.

## Deska ve skupině

Pracovní deska a Volná deska jdou do skupiny se skříňkami: skupina ze skříněk vezme i jejich pracovní
desku, posun, kopie a smazání skupiny ji vezmou s sebou.

## Výřez dílce v půdorysu

Výřez ve vodorovném dílci skříně (strop, dno, police) se v půdorysu kreslí jako otvor v dílci – obrys výřezu
perem dílce. Výřez u hrany je zářez v obrysu dílce. Platí v projektu i v editoru skříně.

Nastavení desky a značky spojů v půdorysu editoru: [Úprava skupiny a menu desky](napoveda:menu-skupiny).

AI: `worktop.setJunction`, dotaz `worktop.list` (`junctions`, `junctionEnds`), `group.create`.
