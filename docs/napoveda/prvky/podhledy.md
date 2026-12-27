---
id: podhledy
nazev: Podhledy
oddil: Prvky stavby
poradi: 34
nastroje: [ceiling]
skupiny: [Podhledy]
---
**Podhled** je snížený strop zavěšený pod nosnou deskou: deska (sádrokarton, kazety, lamely) na roštu z profilů. V BIM-light
patří k místnosti. Vyplní její obrys, jde s jejími stěnami a místnost podle něj zná svou světlou výšku.

Vyzkoušej si to v [bytě před podhledem](ukazka:podhledy), hotový stav s řezem je v ukázce
[rovné podhledy](ukazka:podhledy-rovne), víc výšek v ukázce [úrovně](ukazka:podhledy-urovne).

## Založit podhled

1. V paletě zvol **Podhled**.
2. Zadej jednu z výšek: **Světlá výška** (od čisté podlahy), nebo **Pod stropem** (snížení pod nosnou deskou).
   Druhá se dopočítá.
3. Vyber **skladbu** obrázkem.
4. Klikni do místnosti. Podhled vyplní její obrys a panel ukáže jeho nastavení. Jedno Zpět ho odebere.

Klik do místnosti, která už podhled má, ho jen vybere.

## Vlastní obrys

Když podhled nemá být v celé místnosti, přepni **Kam** na **Vlastní obrys**: obdélník, natočený obdélník, obrys po bodech
nebo kružnice. Kreslí se tahem i dvěma kliky, s přichytáváním a mírami číslem jako jiné plochy. U obrysu po bodech
přepíná **M** úsečku a oblouk, **Backspace** vrátí bod, **Enter** obrys uzavře. Rohy hotového obrysu jde táhnout.

## Úrovně

Podhled má základní výšku a do ní vložené **úrovně** v jiné výšce. Svislá čela mezi nimi vzniknou sama, po posunu jdou
s úrovní a po smazání zmizí. Vyber podhled a v části **Přidat úroveň** klikni na obrázek:

- **Pás po obvodu** vznikne hned, 500 mm široký a o 150 mm níž. V podhledu je nejvýš jeden.
- **Sníženina**, **Ostrůvek** a **Zvýšený střed**: kliknutím v půdorysu je položíš ve výchozí velikosti, tažením dáš
  vlastní rozměr. Esc umístění zruší.
- **Vlastní obrys** se kreslí po bodech, **M** přepíná úsečku a oblouk, **Enter** obrys uzavře.

Klik do plochy vybraného podhledu úroveň otevře. Otevřená úroveň je podbarvená a jde:

- **táhnout myší**: chytá se ke stěně, na osu místnosti a na osu stolu, **Alt** přichycení vypne, **Shift** drží směr,
  číslo zadá vzdálenost,
- **posouvat šipkami** (Shift = 100 mm, Ctrl = 1 000 mm) a **zvětšit tahem za roh**,
- **nastavit čísly**: výška, šířka, hloubka a odstup od každé stěny. *Na osu místnosti* ji vystředí, *Podle stolu* ji dá
  přesně nad stůl. Skladbu může mít jinou než zbytek podhledu.

**Delete** smaže jen otevřenou úroveň, **Esc** se vrátí na celý podhled. Když se úrovně překrývají, platí ta přidaná
později. Úroveň, která leží na stěně, jde při posunu stěny s ní.

## Nastavit

- **Úrovně**: řádek otevře výšku, rozměry a skladbu úrovně. Koš u úrovně *Základní* smaže celý podhled.
- **Hrany**: délka čel mezi výškami.
- **Rošt**: druh, závěs, rozteče a stupeň tmelení. Patří typu podhledu, změní se u všech podhledů téhož typu.
- **Drží se obrysu**: *Ano* znamená, že podhled jde s místností. *Ne* ho nechá na místě s vlastním obrysem.
- Pod tím je světlá výška, podíl plochy pod 2 500 mm, objem místnosti a výměra podhledu i čel.
- Podhled, který drží obrys místnosti, se vodorovně neposouvá. Program to napíše; nejdřív přepni *Drží se obrysu* na *Ne*.

Program upozorní, když je podhled moc nízko, níž než nadpraží okna, nebo když se pod strop nevejde rošt.

## Světlá výška místnosti

Místnost pod nosnou deskou má výšku od podlahy ke spodnímu líci desky. S podhledem se počítá k podhledu: řídí se tím razítko
místnosti, objem, malba a obklad stěn i skříň s výškou „ke stropu“. Výška ke konstrukci zůstává v info boxu místnosti.
Pevně zadaná výška místnosti se deskou nemění. Když má místnost pod podhledy víc výšek, razítko píše rozsah („sv. v. 2 400–2 800“). V úzké místnosti je výška na
vlastním řádku pod plochou. Údaj v razítku se vypíná v *Nastavení zobrazení › Místnosti*.

## Kde je podhled vidět

V půdorysu má podhled čárkovaně hrany mezi výškami a okraj, který nejde podél stěny. V řezu jsou desky, čela, rošt se závěsy
a výška každé úrovně v rámečku, ve 3D desky a čela. Vybrat ho jde nástrojem Podhled, v řezu, ve 3D nebo z info boxu místnosti.

## Příkazy

<!-- generuje: prikazy Podhledy -->
