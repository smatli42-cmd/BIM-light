---
id: plocha-strecha
nazev: Plochá střecha a spády
oddil: Prvky stavby
poradi: 45
nastroje: [drain]
skupiny: [Plochá střecha]
---
**Plochá střecha** (sklon do 5°) je v BIM-light **deska s funkcí Střecha** – jako v Archicadu. Má skladbu jako
každá deska (ŽB, izolace, hydroizolace, štěrk). **Spád** dělá jedna vrstva skladby označená jako **spádová
vrstva** (klíny z EPS, spádový beton): spodek desky zůstává rovný, vrstvy nad spádovou vrstvou jdou se
sklonem. Spád se zadává v **%** (výchozí 2 %), výšky se dopočítají. Zatím za přepínačem
`?flags=plocha-strecha`. Ukázka [plochá střecha](ukazka:plocha-strecha).

## Jak na to

1. **Typ:** Editor typů › desky – skladba ploché střechy, u vrstvy izolace (klínů) zaškrtni *Spádová vrstva*.
   Její tloušťka v typu je ta **nejmenší** (u vpusti).
2. **Deska:** nástroj Deska, typ ploché střechy; v info boxu *Funkce* = *Plochá střecha*. Horní líc
   (odsazení) platí v **nejnižším místě** – u vpusti.
3. **Vpusti:** v info boxu desky sekce **Spád** › *Osadit vpusť…* (nebo nástroj Vpusť v paletě) a klik do
   střechy. Kolem každé vpusti vznikne **obrácený jehlan** – čtyři roviny klesají k vpusti, po úhlopříčkách
   jsou **úžlabí**, mezi vpustmi **hřbet** (rozvodí).
4. **Spád:** v sekci Spád *Druh* – k vpustem / rovina (pultový, se směrem stékání) / bez spádu; *Spád (%)*
   a *Nejmenší tloušťka* klínů. Souhrn ukáže horní líc v nejnižším a nejvyšším bodě a objem klínů.

## Zobrazení

- **Půdorys** (podlaží nad střechou, např. *Střecha*): v každé ploše šipka spádu dolů s hodnotou „2 %“,
  hřbety a úžlabí tenkou čárkovanou čarou, vpusti kroužkem s křížkem. Jsou to položky kresby desky
  (*Šipky spádu*, *Hřbety a úžlabí spádu*, *Vpusti*) – styl je vypne nebo jim dá jiné pero.
- **Řez:** spádová vrstva má proměnnou tloušťku, vrstvy nad ní jdou šikmo. **3D** ukáže skloněný povrch.
- **Výšková kóta** v půdorysu i v řezu ukáže výšku povrchu v kótovaném bodě.
- **IFC:** deska je `IfcSlab` typu ROOF, vpusť `IfcWasteTerminal`.

## Zatím ne

Atika s vytažením hydroizolace a oplechováním, přepady, typy vpustí a kontrola odvodnění, vzory skladeb
(obrácená, zelená, terasa) přijdou v dalších etapách. Otvory v desce se spádem se ve 3D zatím nevyřezávají.

<!-- generuje: prikazy Plochá střecha -->
