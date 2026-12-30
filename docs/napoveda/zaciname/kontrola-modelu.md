---
id: kontrola-modelu
nazev: Kontrola modelu
oddil: Začínáme
poradi: 25
---
**Kontrola modelu** projde celý projekt a hledá **porušenou celistvost** – místa, kde jeden záznam odkazuje
na jiný, který už neexistuje. Příklad: okno ve stěně, která v modelu není, schodiště na smazaném podlaží,
typ trámu s materiálem, který někdo smazal, nebo dvě okna se stejným označením O01. Vzor je *Audit*
v Revitu. Kontrola **nic nemaže a nic neopravuje**, jen vypíše, co našla.

Je to jiná kontrola než **Zkontrolovat podlaží** – ta hledá chyby kreslení (překryté stěny, nenapojené
konce, velmi krátké stěny, nábytek zasahující do stěny, [chyby v základech](napoveda:zaklady)) a data modelu
při nich zůstávají v pořádku. Když nějaká jsou, kontrola celého modelu řekne, na kterém podlaží.

**Rozešlý roh:** *Stěny jsou napojené, ale nedotýkají se (500 mm)* znamená, že v datech roh je, ale v kresbě je mezera.
Mohla vzniknout ve starší verzi programu při posunu dvou stěn najednou. Klik na řádek v *Zkontrolovat podlaží* obě stěny
vybere. Jednu z nich posuň o 10 mm a zase zpět, roh se spojí a hlášení zmizí. Program sám nic neposouvá.

## Jak ji spustit

1. Zvol nástroj **Výběr** a nic nevybírej (Esc).
2. V info boxu vlevo je oddíl **Kontrola**. Klikni na **Zkontrolovat celý model**.
3. Pod tlačítkem se objeví „Model je v pořádku.“, nebo počet **porušení** a **varování** a jejich seznam.
   Klik na řádek vybere dotčený prvek, pokud je to prvek stavby na výkrese.

AI má stejnou kontrolu jako dotaz `model.integrity`.

## Při otevření souboru

Program zkontroluje každý projekt, který otevřeš ze souboru nebo z Posledních projektů:

- **Soubor je v pořádku** – otevře se jako vždy.
- **V souboru jsou porušení** – projekt se **otevře** a nahoře se ukáže červený pruh *Kontrola modelu* se
  seznamem, co je poškozené. Nic se nesmazalo ani nezměnilo. Pruh zavřeš tlačítkem **Zavřít**; seznam pak
  najdeš kdykoli přes Zkontrolovat celý model.
- **Část souboru má poškozený tvar** (není čitelná jako data) – soubor se neotevře a hláška řekne, která
  část je poškozená. U projektu uloženého v prohlížeči se otevře předchozí čitelná verze.

## Nevykreslené prvky

Vadný prvek **nezruší výkres**. Když program některý prvek nedokáže nakreslit (stěna bez typu, kóta navázaná
na smazanou stěnu), přeskočí ho a zbytek podlaží, řezu nebo pohledu nakreslí normálně. Vlevo dole v okně se
pak ukáže hláška **Nevykresleno: 1 prvek**.

1. Klikni na hlášku – rozbalí se seznam: druh prvku a důvod (například „Stěna – Typ stěny … neexistuje“).
2. **Vybrat** u řádku prvek vybere, i když na výkrese není vidět.
3. Prvek smaž klávesou Delete. U stěny, kterou nejde spočítat, info box místo vlastností ukáže důvod
   a tlačítko **Smazat**.

**Kóta s odkazem na prvek, který už neexistuje,** se nekreslí a v seznamu je s důvodem („Stěna … neexistuje“).
Z řady zarovnaných kót vypadne jen ona, ostatní kóty řady se nakreslí. Taková kóta nic nezamyká a příkaz,
který by ji měl změřit (nastavit hodnotu, zamknout), se odmítne s hláškou. AI má stejný seznam jako dotaz
`drawing.skipped`; `dimension.list` u ní vrací `value: null` a důvod v `problem`.

## Co je v IFC z nábytku

Export IFC obsahuje i **předměty a nábytek na míru**: sanitu, spotřebiče, volný nábytek, skříně, společné díly
a pracovní desky – se skutečným tvarem, barvami, materiály, označením a stavem.

- Předmět má **třídu podle funkce typu** (sanita IfcSanitaryTerminal, nábytek IfcFurniture, spotřebič
  IfcElectricAppliance). Funkci změníš v info boxu typu.
- Skříň je **jeden prvek**, dílce jsou jeho tělesa. **Sestava** je celek, který skříně, sokl a desku obsahuje.
- Stejné kusy mají společný typ i geometrii, takže soubor zůstane malý.
- **Doplňky a štafáž** se nepřenášejí; hláška po exportu řekne, kolik jich je. Mají-li v IFC být, změň typu funkci.

## Export IFC s vadným prvkem

Export IFC (Soubor › Exportovat IFC) zapisuje každý prvek zvlášť. Prvek, který nejde zapsat, **vynechá**
a soubor se vytvoří ze zbylých. Hláška po exportu řekne počet: „Exportováno 126 prvků: dům.ifc“, nebo
„Exportováno 126 prvků, 2 vynechány: Stěna – …“ s tlačítkem **Vybrat vynechané**. Vynechané prvky oprav
nebo smaž a exportuj znovu.

## Co dělat, když kontrola něco hlásí

Porušení znamená, že v souboru zůstal **sirotek** – prvek bez svého hostitele, typu nebo podlaží. Takový
prvek se nemusí kreslit a nemusí být ve výkazech.

- **Otvor, elektro prvek nebo značka bez stěny** – vyber prvek (klik na řádek) a smaž ho, nebo ho vlož znovu
  do správné stěny.
- **Prvek s typem nebo materiálem, který neexistuje** – přiřaď prvku jiný typ, typu jiný materiál.
- **Stejné označení dvou oken nebo dveří** – použij Přečíslovat okna / dveře (`opening.renumberTags`), nebo
  jedno označení přepiš v info boxu.
- **Prvek na neexistujícím podlaží** – smaž ho; na výkrese žádného podlaží není.
- Když si nejsi jistý, **ulož si kopii souboru** (Uložit jako) a vrať se ke starší verzi: *Soubor ›
  Zálohy…*

**Varování** (menší puntík v seznamu) jsou neškodné zbytky, například pohled, který si pamatuje skrytí
už smazaného prvku. Práci nevadí.

Porušení by vznikat neměla – každé je chyba programu. Když se objeví v projektu, který jsi neotevíral ze
starého souboru, dej vědět, po kterém kroku se to stalo.

## Vyzkoušej

[Ukázka Kontrola modelu](ukazka:kontrola-modelu) – dům se schodištěm, oknem a rozdělenou stěnou; popis
ukázky vede přes kroky, které dřív model poškodily (smazání podlaží se zábradlím, kopie otvoru schodiště,
kopie stěny s oknem, sloučení stěn, smazání materiálu).

## Související

[Podlaží](napoveda:podlazi) · [Prostředí aplikace](napoveda:prostredi)
