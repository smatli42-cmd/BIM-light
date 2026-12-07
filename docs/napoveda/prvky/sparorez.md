---
id: sparorez
nazev: Spárořez obkladů a dlažeb (půdorys a 3D)
oddil: Prvky stavby
poradi: 31
---

# Spárořez obkladů a dlažeb

**Spárořez** je rozvržení dlaždic a spár na ploše – podlaha, stěna, ostění. Počítá se z typu úpravy povrchu
(formát dlaždice, šířka a barva spáry, zarovnání) a z tvaru místnosti; nic se nekreslí ručně. Posuneš příčku
nebo okno a spáry se přepočítají v půdorysu, rozvinutém pohledu i ve 3D.

## Spáry ve 3D

Ve 3D okně jsou spáry čarami přímo na povrchu obkladu a dlažby (kousek před plochou, aby neblikaly).
Barva a viditelnost jdou přes grafiku pohledu – barva spáry je u typu úpravy, pravidlo nebo skrytá vrstva
povrchů ji přepíše stejně jako v půdorysu.

- **Zapnout / vypnout:** lišta 3D okna › tlačítko **Spáry** (dlaždice na vazbu), příkaz `view3d.setTileJoints`.
  Volba patří 3D pohledu; bez ní se řídí stylem pohledu jako půdorys (Projekt ano, Studie ne).
- **Režimy:** spáry jsou v režimu Materiály, Bílý model a Skryté hrany. V Čárovém by prosvítaly stěnami
  a Skica má vlastní kreslené hrany, proto tam nejsou.
- **Ořez a Řez** ve 3D ořízne spáry stejně jako povrchy.

## Typický postup

1. Místnosti přiřaď obklad a dlažbu (info box místnosti › Povrchy).
2. V info boxu › Spárořez uprav počátek (posun X / Y), aby u stěn nevznikly úzké řezy.
3. Otevři 3D (Shift+F4) a zkontroluj, jak spáry navazují na okna a dveře; tlačítkem Spáry je vypneš pro
   čistý obraz.

Vyzkoušej na ukázce [spárořez ve 3D](ukazka:sparorez-3d) (otevři s `&3d`).
