---
id: nastaveni-zobrazeni
nazev: Nastavení zobrazení
oddil: Anotace a pohledy
poradi: 12
skupiny: []
---
**Nastavení zobrazení** je jedno okno, kde se určuje, **co se z prvku kreslí a jakou čarou**. Obdoba v Revitu
je *Visibility / Graphics* a *Object Styles*, v Archicadu *Model View Options* a *Graphic Overrides*.

## Tři pojmy

- **Položka kresby** – jedna pojmenovaná část kresby prvku, například *Stěna nad rovinou řezu*, *Osa trámu*
  nebo *Kování v půdorysu*. U každé jde nastavit, jestli se kreslí, a u čar také pero, typ čáry a barva.
- **Význam čáry** – co čára znamená: *nad rovinou řezu*, *zakrytá hrana*, *osa*, *stopa řezu*, *hranice*.
  Význam má jedno pero a jeden typ čáry. Položky se na význam odkazují, takže změna významu změní všechny
  prvky najednou (například všechny čáry nad rovinou řezu ve Studii tenčeji).
- **Sada** – Studie, Projekt, Elektro nebo vlastní. Sada ukládá jen to, co má **jinak než výchozí**.
  Výchozí hodnoty dává podrobnost sady (hrubá, střední, jemná): osa trámu se kreslí až v jemné.

## Jak na to

1. V horní liště otevři **Sada ▾ › Nastavení sady…**, nebo **Zobrazení ⋯ ▸
   Nastavení zobrazení…** ve spodní liště. Stejné okno otevře **Nastavení ▾ › Zobrazení…** a
   nabídka vedle výběru kombinace v panelu **Vrstvy**.
2. Vlevo vyber skupinu: **Významy čar**, Stěny, Desky, Okna, Dveře a další.
3. Uprostřed je tabulka se **sadami vedle sebe**. Buňka ukazuje vzorek čáry, číslo pera a barvu, nebo
   *skryto*. Tečka znamená *upraveno oproti výchozímu*. Hlavička sloupce ukazuje, z čeho se sada skládá:
   předlohu podrobnosti, měřítko a kombinaci vrstev. Klik na **název sady ▾** otevře nabídku sady
   (vrstvy, přepisy, fáze, měřítko, nová sada, smazat…) – viz [Sady zobrazení](napoveda:styly-sady).
4. Pod tabulkou je **náhled**: malý vzorek skupiny (dům se stěnami a stropem, okna, schodiště, krov…)
   nakreslený stejně jako výkres, v každé sadě vedle sebe. U skupin s řezem přepneš *půdorys / řez*.
5. Klikni na buňku. Vpravo změníš **Kreslit**, **Pero**, **Typ čáry** a **Barvu** (a volby položky, pokud je
   má). Řádek **proč** říká, odkud hodnota pochází (výchozí podle podrobnosti, význam čáry, sada, pohled).
6. **Obnovit výchozí** smaže úpravu buňky, **Obnovit ve všech sadách** úpravu položky ve všech sadách
   najednou. Šipka ↺ v hlavičce sloupce vrátí celou skupinu; nabídka **⋯** má *Obnovit výchozí – celá sada*
   a **Uložit jako novou sadu…** (kopie sady se všemi úpravami).

**Jednoduché / Podrobné** (vpravo nahoře): *Jednoduché* ukáže jen to, co se kreslí (ano / skryto); *Podrobné*
i pera, typy čar a barvy.

Každá změna se hned projeví na výkrese a **Ctrl+Z** ji vrátí.

## Sada, nebo jen tento pohled

Přepínač **Sloupce** nahoře určuje, kam se zapisuje:

- **Sady** – úprava platí ve všech pohledech a řezech s tou sadou.
- **Tento pohled** – místní úprava aktivního pohledu. Hlavička sloupce ukáže **● upraveno oproti sadě (N)**;
  nabídka ⋯ má *Vrátit položky k sadě* a *Uložit jako novou sadu…* (sada i s úpravou, pohled ho začne
  používat). Platí pro půdorys, řez i pohled na fasádu.
- **Podrobnosti** – tovární hodnoty hrubé, střední a jemné podrobnosti: předloha, ze které sada vychází. Zatím
  jen ke čtení; upravuje se sada.

Zaškrtávátka v panelu **Vrstvy** (kování, parapety, popisky oken…) jsou rychlá volba pro tento pohled. Zapisují
do stejného místa jako sloupec *Tento pohled*.

## Stejné zobrazení na jiném výkresu a v jiném projektu

1. Otevři půdorys, řez nebo pohled na fasádu a nastav ho přesně, jak chceš (vrstvy, kóty, čáry, fáze).
2. **Sloupce › Tento pohled**, nabídka **⋯**, **Uložit jako novou sadu…** a napiš název. U řezu a fasády je stejné
   tlačítko i v info boxu pod výběrem *Sada*, jakmile má okno místní úpravu.
3. V jiném výkresu vyber novou sadu v **Sada**. Bude vypadat stejně; původní sada a ostatní pohledy se nezmění.
4. V jiném projektu ho převezmi přes **Soubor › Převzít nastavení…**; kombinace vrstev a pravidla jdou s ním.

**Do sady se neukládá** měřítko, výřez, hloubka řezu, skryté prvky, skryté čáry a vzhled jednoho prvku nastavený
*Jen tento pohled*. Patří k výkresu a zůstanou u něj.

## Vzhled jen vybrané stěny

Vyber stěnu (nebo víc stěn) a v info boxu otevři **Vlastní vzhled**: barva a typ čar, obrys v řezu, výplň a šrafa.
Přepínač určí, jestli to platí **Všude**, nebo **Jen tento pohled**. Volba *podle sady* hodnotu zruší. Že má stěna
vlastní vzhled, je vidět v hlavičce info boxu; **Vrátit podle sady** zruší všechno najednou.

## Velikosti na papíře a balíček zobrazení

Dole v okně Nastavení zobrazení:

- **Velikosti na papíře** – výšky textů a značek v mm, stejné v každém měřítku. Sada může mít svou velikost jinak.
- **Uložit balíček…** uloží sady, vrstvy, pravidla a pera do souboru, **Načíst balíček zobrazení…** je převezme
  do jiného projektu. Program se zeptá, co se stejnými názvy: *Ponechat obojí*, nebo *Nahradit*. Prvky modelu se nemění.

## Vrstvy, šrafy a jen jádro (stěny, desky, střechy)

Stěna, deska a střecha mají stejné položky: *Obrys řezu*, *Hranice vrstev*, *Čáry vrstev zvolené ve skladbě*, *Hranice nosného jádra*, *Výplň
a šrafa materiálu*, *Skladba v řezu* a *Hrany v pohledu*. Trám má jeden materiál, takže místo vrstev má šrafu
podélného a příčného řezu, *Kříž průřezu* a *Vyčernění ocelového profilu*. Stejná položka platí v půdorysu
i v řezu; chceš-li mít řez jiný, dej mu jinou sadu, nebo ho uprav ve sloupci *Tento pohled*.

- **Vrstvy a šrafa ve Studii** – skupina *Stěny*, sloupec *Studie*, zapni *Hranice vrstev* a *Výplň a šrafa*.
- **Jen jádro v řezu** – klikni do okna řezu a zvol **Zobrazení ⋯ ▸ Konstrukční zobrazení ▸ Jen jádro**.
  Volba platí jen pro tento řez nebo pohled, uloží se s projektem a Ctrl+Z ji vrátí. *Jen jádro nosných* navíc
  vynechá nenosné stěny a v řezu i nenosné desky. Pro celou sadu je to volba *Rozsah skladby* u položky
  *Skladba v řezu*. Model, 3D a výkazy se nemění.
- **Průchozí materiál** (Zobrazení ⋯) – stejný materiál sousedních prvků bez dělicí čáry; vypnutý ukáže
  položku *Dělicí čára stejného materiálu*.

Vyzkoušej na [ukázce vrstvených konstrukcí](ukazka:nz4-konstrukce).

## Schodiště, zábradlí a krov

Skupina *Schodiště a zábradlí* má všechno, co se u schodiště kreslí:

- **Značka v půdorysu** – *Zlom schodiště* (tvar, velikost zalomení, mezera), *Výstupní čára* (průměr kroužku, délka
  šipky, i přes podestu), *Popis* a *Čísla stupňů*. Velikosti jsou v milimetrech na papíře; 0 = bez kroužku nebo šipky.
- **Zakryté čáry** – *Zakrytá konstrukce schodiště* (schodnice pod stupni osou, nebo oběma líci) a *Sloupky a patky pod
  schodištěm*. Zapneš je i v hrubé podrobnosti.
- **Zábradlí** – *Madlo* osou, nebo dvěma čarami, zvlášť pod a nad rovinou řezu; *Sloupky zábradlí*.
- **Řez a pohled** – obrys, hranice dílů, výplň a šrafa, vyčernění oceli, hrany v pohledu, popis ramen.
- **Schodiště v podlaží nad** – celé, jen od zlomu výš, nebo skryté (i se zábradlím).

Nejčastější volby mění i info box vybraného schodiště (*Značka schodiště*). Skupina *Krov* má *Značku pozice*: vypnutou
zapneš jen v jednom výkresu ve sloupci *Tento pohled* a změníš jí pero i barvu.

Vyzkoušej na [ukázce schodiště a krovu](ukazka:nz5-schodiste-krov).

## Kóty, výškové kóty, razítka, popisky a elektro

Velikosti jsou v milimetrech na papíře. Dokud je nezměníš, platí *velikosti na papíře* projektu.

- **Kóty** – *Kótovací čára*, *Odkazové čáry kóty*, *Zakončení kóty* a *Číslo kóty* (velikost, písmo, jednotky, desetinná místa).
  Kóty mají na sadu jedno nastavení; rychlé okno je [Nastavení kót](napoveda:nastaveni-kot).
- **Výškové kóty** – *Značka výškové kóty*, *Hodnota výškové kóty* (počet míst, znaménko, zápis nuly), *Kóta terénu*.
- **Místnosti** – *Razítko místnosti*: které údaje, v jakém pořadí a jak velké, a *Odkaz popisky místnosti*.
- **Řezy a pohledy** – značka řezu v půdorysu: *Konce*, *Šipka* a *Písmeno*, každé se svou velikostí.
- **Elektro** – *Elektro značka*, *Označení přístroje (okruh)*, *Výška přístroje*, odkaz posunuté značky, rozvaděč
  a *Přístroje v nábytku*. Ve Studii tak skryješ označení okruhu a v Elektru ho necháš.
- **Popisky** a **Texty** – popis skladby, značka stěny, texty výkresu a písmo výkresu (to jde jen změnit, ne skrýt).

Vyzkoušej na [ukázce kót a popisků ve dvou sadách](ukazka:koty-styly).

## Proč má buňka takovou hodnotu

Klikni v tabulce na buňku: vpravo uvidíš, odkud hodnota je (patro · zdroj), a můžeš ji změnit.

## Významy čar

Skupina **Významy čar** má navíc sloupec **Tabulka projektu**. Ten platí pro všechny sady, které význam
nemají jinak. Pero může být číslo, nebo *pero prvku* (pero řezu, pohledu nebo vrstev z grafiky prvku).
Tloušťku pera v milimetrech určuje tabulka **Pera a barvy** (Zobrazení ⋯).

| Význam | Výchozí |
| --- | --- |
| Obrys řezu | pero řezu prvku, typ čáry prvku |
| Viditelná hrana | pero pohledu prvku, typ čáry prvku |
| Hranice vrstvy (tenká) | pero vrstev prvku, typ čáry prvku |
| Nad rovinou řezu | pero 5, dvojčerchovaná drobná |
| Zakrytá hrana | pero pohledu prvku, čárkovaná |
| Osa | pero vrstev prvku, čerchovaná |
| Stopa řezu | pero pohledu prvku, čerchovaná |
| Hranice | pero vrstev prvku, čárkovaná |
| Schodiště a zábradlí | pero 1 (tenké), typ čáry prvku |
| Schodiště a zábradlí nad rovinou řezu | pero 1, dvojčerchovaná drobná |
| Schodiště a zábradlí zakryté | pero 1, čárkovaná |

**Schodiště a zábradlí** mají vlastní tři významy a v půdorysu se kreslí celé tenkou čarou. Platí jen pro
půdorys; v řezu a pohledu berou pero z grafiky prvku jako ostatní konstrukce. Chceš-li je tlustší, změň pero
u těchto tří řádků – v *Tabulce projektu* pro všechny sady, nebo jen ve sloupci jedné sady (dřívější
vzhled: viditelné 3, nad řezem 5, zakryté 3; obrys sloupku v rovině řezu býval 5 – u položky *Sloupek
proříznutý rovinou řezu* ve skupině *Schodiště a zábradlí*). Zkus [ukázku tenkých čar](ukazka:schodiste-tenke-cary).

## Pořadí, ve kterém se hodnota hledá

Platí poslední, kdo hodnotu nastaví: výchozí podle podrobnosti → sada → pravidlo grafiky → místní úprava
pohledu → přepis prvku → přepis prvku v pohledu. Je to stejné pořadí jako u ostatní grafiky prvku.

## Pro AI

Dotaz `display.items` vrátí položky a významy čar s hodnotou, příznakem *upraveno* a důvodem pro sadu nebo
pohled; s `detail` tovární hodnoty podrobnosti; bez parametrů celý katalog. `display.compare` vrátí jen rozdíly
mezi sadami a `display.preview` náhled skupiny jako obrázek (SVG) v sadě, pohledu nebo podrobnosti.
Zápis: `display.setItems`, `display.setLineMeanings`, návrat `display.resetItems` (s `allStyles` ve všech
sadách najednou), nová sada `style.create`, z pohledu,
řezu nebo fasády i s úpravami `style.saveFromView`. Proč je čára u konkrétního
prvku taková, řekne `element.graphics` (část `items`). Starší `style.setParts` a `view.setParts` fungují dál.

**Typický postup:** ve Studii mají být čáry nad řezem tenké → skupina *Významy čar* → buňka *Nad rovinou
řezu · Studie* → pero 2 a v náhledu pod tabulkou porovnej se sadou Projekt. Vyzkoušej na [ukázce
nastavení zobrazení](ukazka:nastaveni-zobrazeni) a [ukázce okna s náhledem](ukazka:nastaveni-zobrazeni-okno).

## Související

[Typy čar](napoveda:typy-car) · [Rovina řezu](napoveda:rovina-rezu) · [Nastavení kót](napoveda:nastaveni-kot)
