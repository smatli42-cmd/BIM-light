---
id: sparorez
nazev: Spárořez obkladů a dlažeb (půdorys, výkres obkladu, 3D)
oddil: Prvky stavby
poradi: 31
---

# Spárořez obkladů a dlažeb

**Spárořez** je rozvržení dlaždic a spár na ploše – podlaha, stěna, ostění. Počítá se z typu úpravy povrchu
(formát dlaždice, šířka a barva spáry, zarovnání) a z tvaru místnosti; nic se nekreslí ručně. Posuneš příčku
nebo okno a spáry se přepočítají v půdorysu, rozvinutém pohledu i ve 3D.

## Výkres obkladu (rozvinutý pohled)

**Výkres obkladu** (rozvinutý pohled místnosti) ukazuje každou stěnu místnosti zevnitř, jak ji vidí obkladač:
zóny (sokl, obklad, malba), spárořez, okna a dveře, kóty výšek zón, otvorů a délek stěn a pod tím legendu
úprav (formát, spára, m², celé + řezané kusy). Stěny jsou označené A, B, C… – A je stěna, na kterou se díváš
k severu (nahoru v půdorysu), další jsou vpravo po směru hodin. U celé místnosti je ve druhé řadě i dlažba
a obklad stropu (pohled nahoru zrcadlově = v orientaci půdorysu), mají-li formát dlaždic. Nic se neukládá
jako kresba: posuneš okno a výkres se přepočítá.

- **Založit:** info box místnosti › Povrchy › **Výkres obkladu** (celá místnost), u vybraného líce stěny
  **Pohled na stěnu**; příkaz `roomElevation.create`. Výchozí měřítko 1:25.
- **Otevřít:** Obsah › Projekt › Výkresy obkladu; výkres se otevře v okně jako řez (záložka okna).
- **Počátek spárořezu:** táhni křížek s kroužkem – řezy se přepočítají už během tažení, po puštění je to
  jeden příkaz `covering.setOrigin` (stejný jako tažení v půdorysu) a jeden krok Zpět. Alt = bez zaokrouhlení.
- **Úzké řezy** (užší než třetina dlaždice, aspoň 50 mm) jsou vyplněné světle červeně; barvu přepíše pravidlo
  grafiky nebo styl.
- **Podrobnost** v záhlaví okna: hrubá = zóny, otvory a kóty; střední = + spárořez, úzké řezy, počátek;
  jemná = + rozměry řezaných kusů. Styl, měřítko a název mění `roomElevation.update`.
- **Smazaná stěna:** výkres jedné stěny se smazáním stěny nesmaže (jako Revit). Nad kresbou se ukáže lišta
  „Stěna tohoto výkresu už místnost neohraničuje“ s volbami **Přesměrovat na stěnu…** (např. na stěnu nakreslenou
  znovu), **Celá místnost** a **Smazat výkres**. Pro AI: `roomElevation.list` → `faceMissing`,
  `roomElevation.update` s `wallId` + `side` (null = celá místnost).

Vyzkoušej na ukázce [výkres obkladu](ukazka:vykres-obkladu).

## Ostění a spáry přes roh

- **Ostění** okna, dveří a niky má stejný obklad jako zóna stěny a jeho spárořez **navazuje na stěnu**:
  řady boků pokračují ze stěny, sloupce nadpraží a parapetu pokračují ze řady nad / pod otvorem a u hrany
  ostění je vždy celá hrana dlaždice (řez jde k rámu). Ostění se kladou na střih a rovně (bez natočení).
  Posuneš počátek stěny a ostění se posune s ní.
- **Navázat spáry přes roh** (info box místnosti › Povrchy › Spárořez, příkaz `covering.setTileWrap`): spáry
  pokračují ze stěny na stěnu, jako by se stěny rozvinuly do pásu. Pás začíná na nejdelší stěně a postupuje
  oběma směry po obvodu; nenavazující roh vyjde naproti ní. Posun počátku kterékoli stěny posune celý pás.
  Bez volby má každá stěna vlastní zarovnání (symetrické řezy u rohů).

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
2. Otevři Výkres obkladu a tažením počátku odstraň úzké řezy (nebo v info boxu › Spárořez posun X / Y).
3. Otevři 3D (Shift+F4) a zkontroluj, jak spáry navazují na okna a dveře; tlačítkem Spáry je vypneš pro
   čistý obraz.

Vyzkoušej na ukázce [spárořez ve 3D](ukazka:sparorez-3d) (otevři s `&3d`).
