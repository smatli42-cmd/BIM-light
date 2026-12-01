# Návrh: jak v BIM-light tvořit vikýř (2026-12-01)

Podnět uživatele: „Nevím, jak se k vikýři postavit – přes AI, kdy se nadefinuje vikýř a AI ho vytvoří, nebo
nástrojem, kterým se postupně vytvoří díky náčrtům. Musí být správná skladba materiálů, musí správně
navazovat a patří k tomu prvky krovu. Nejjednodušší, ale funkční cesta.“ Zadání a stav: rozhodnutí
`rozhodnuti-prvky-stavby.md` › 15 Vikýře, `docs/STAV-vikyr.md`. Tento dokument nic nerozhoduje – čeká na uživatele.

## 1. Co umí BIM-light dnes (ukázka `?ukazka=vikyr`)

Pultový vikýř je **generátor dílů**: nástroj Vikýř (klik do roviny střechy) nebo jeden příkaz `dormer.create`
vytvoří čelo, dvě bočnice, střechu vikýře, otvor v hlavní střeše a výměny v krovu. Úpravy v info boxu
a úchyty; ručně upravený díl se zamkne; *Odpojit* nechá díly jako běžné stěny a střechu. AI i myš jdou stejným
příkazem. Pro architekta zatím **nefunguje** nebo chybí:

| Oblast | Co chybí |
|---|---|
| Skladby | Čelo i bočnice mají jeden pevný typ „Stěna vikýře 200“; skladba se nedá zvolit zvlášť pro čelo a bočnice ani uložit jako typ vikýře. |
| Napojení vrstev | Čelo a bočnice jsou na tupo bez uloženého napojení (vrstvy se v rohu nepotkají); střecha vikýře končí v hlavní střeše zjednodušeně (klín překryvu skladeb); úžlabí a oplechování nejsou. |
| Napojení na stavbu | U čela v líci fasády se nadezdívka a pozednice pod čelem nepřeruší samy (pozednici krov rozdělí, zeď ne). |
| Krov | Výměny a krajní krokve ano, krokve vikýře ano; chybí nosná konstrukce čela a bočnic (práh, sloupky, pozednice čela), zdvojené krajní krokve, přerušení vaznic a kleštin v otvoru. |
| Tvary | Jen pultový; sedlový a valbový ne. Nepravidelný (stávající) vikýř jen přes *Odpojit*. |

## 2. Jak to dělají jiné programy

- **Revit – sestavení z dílů (náčrt):** střecha vikýře se kreslí zvlášť (Roof by Extrusion / Footprint),
  stěny čela a bočnic se připojí vrškem ke střeše vikýře a spodkem k hlavní střeše (Attach Top/Base),
  *Join/Unjoin Roof* napojí střechu vikýře na hlavní, *Dormer Opening* vyřízne otvor výběrem hran. Každý díl
  má vlastní typ (skladbu) a výkaz. Flexibilní, ale 5–6 kroků a snadno se rozpadne při změně hlavní střechy.
  Krov Revit nedělá.
- **Archicad – parametrický objekt + ruční cesta:** knihovní prvek Vikýř (střešní doplňky: pultový, sedlový,
  valbový, volské oko…) s parametry šířka, výška čela, sklon, přesahy, okno – rychlý, ale skladby jsou
  zjednodušené a díly nejsou skutečné stěny. Kdo chce správné skladby, staví z nástrojů Stěna + Střecha
  (případně Skořepina / Morph) a ořízne je ke střeše (Oříznout ke střeše, operace s tělesy). Krov řeší doplňky
  nebo tesařské programy (SEMA, Dietrich's).
- **Ardit:** samostatný vikýř jsme neověřili – před rozhraním si vyžádat screenshot (pracovní postup).
- **Česká praxe:** nejčastěji **pultový** (půdní vestavby, levný, velká užitná plocha), pak **sedlový**
  (štítový, u historických domů), méně **valbový**; volské oko a trojúhelníkový jen výjimečně (památky).
  Skladba čela a bočnic je dřevěná rámová stěna (sloupky + izolace mezi nimi, deska, obklad / omítka),
  střecha vikýře má stejnou skladbu jako hlavní střecha nebo plechovou krytinu; krokve vikýře leží na
  pozednici čela a na horní výměně, bočnice na krajních (zdvojených) krokvích, napojení kryje oplechování.

**Rozdíl:** *parametrický objekt* = zadám čísla a program postaví celek (rychlé, opakovatelné, dobře se ovládá
přes AI, ale jen pro tvary, které zná). *Sestavení z náčrtu* = díly kreslím jednotlivě a spojuji (umí cokoli,
ale je pracné, napojení musí hlídat uživatel a AI musí znát pořadí kroků).

## 3. Doporučená cesta – A: parametrický generátor s typem vikýře, ruční úprava odpojením dílů

Ponechat dnešní generátor (je to Archicad „objekt“, ale z **pravých** stěn, střechy, otvoru a trámů jako
v Revitu) a doplnit ho tak, aby výsledek byl stavebně správný:

1. **Typ vikýře** (data v knihovně a projektu, jako typ stěny – základ 21): tvar (pultový, později sedlový,
   valbový), typ stěny čela, typ stěny bočnic, typ střechy vikýře, průřezy krovu vikýře, okno v čele. Výchozí
   typ „Pultový – dřevěná rámová stěna“ podle české praxe. Instance má jen rozměry a polohu. Změna typu
   přestaví všechny vikýře toho typu.
2. **Napojení vrstev** stávajícími mechanismy: čelo a bočnice jako uložené napojení stěn (roh, priority vrstev
   – izolace na izolaci, obklad přes roh), stěny k hlavní střeše a ke střeše vikýře už jsou vazby; přesné
   oříznutí střechy vikýře hlavní střechou místo dnešního klínu.
3. **Krov vikýře** v generátoru krovu (už počítá výměny): pozednice čela, krokve vikýře na pozednici a výměně,
   zdvojené krajní krokve pod bočnicemi, přerušení vaznic a kleštin v otvoru; vše v Kusovníku krovu.
   Sloupky rámových stěn zůstávají vrstvou skladby stěny (nekreslí se jako trámy) – viz otázka 2.
4. **Ruční úprava:** běžná cesta = změnit parametry nebo díl upravit běžným nástrojem (díl se zamkne,
   základ 16); nepravidelný stávající vikýř = *Odpojit* a dál pracovat se stěnami a střechou jako s čímkoli
   jiným. Žádný nový „náčrtový“ režim.

AI: jeden příkaz `dormer.create` s typem a rozměry (už dnes), `dormerType.*` pro typy; scénář „vikýř podle
popisu“ = vybrat typ + rozměry. Myš: nástroj Vikýř + info box. **Nové mechanismy:** jen typ vikýře; ostatní
(napojení stěn, priority vrstev, generátor krovu, zámek) už existuje.

**Proč:** nejméně nového kódu, výsledek má hned správné skladby i krov, AI ho vytvoří jedním voláním a pro
uživatele je to stejný postup jako u oken (typ + instance).

## 4. Alternativy

- **B – sestavení z náčrtu (Revit):** nástroje „Otvor ve střeše z výběru“, „Spojit střechy“ a stěny se spodkem
  na střeše; vikýř si uživatel poskládá. + umí jakýkoli tvar a stávající stav. − 5–6 kroků, napojení a krov
  hlídá uživatel, AI potřebuje dlouhý postup, při změně hlavní střechy se díly rozpadnou. Hodí se jako
  **doplněk** pro stávající nepravidelné vikýře (etapa 4), ne jako hlavní cesta.
- **C – jen přes AI bez generátoru:** AI z popisu zavolá jednotlivé příkazy stěn, střechy, otvoru a trámů.
  + žádný nový nástroj. − výsledek nemá vazbu (změna šířky = znovu celé), myší se nedá opakovat stejným
  příkazem (základ 6, 15), krov a napojení závisí na tom, jak dobře AI postup zná. Nedoporučuji.

## 5. Etapy

1. **Typ vikýře a skladby:** typ vikýře s typy stěn čela / bočnic a střechy, výchozí typ podle praxe, editor
   typů, napojení čela a bočnic jako uložené vztahy (vrstvy v rohu), u čela v líci fasády přerušení
   nadezdívky pod čelem.
2. **Krov vikýře:** pozednice čela, krokve vikýře, zdvojené krajní krokve, přerušené vaznice / kleštiny,
   kusovník; přesné napojení střechy vikýře na hlavní (bez klínu).
3. **Sedlový a valbový vikýř** (stejný generátor, jiná střecha – úžlabí počítá střecha sama).
4. **Stávající nepravidelný vikýř:** obrys vikýře náčrtem v půdorysu jako vstup generátoru (místo šířky),
   případně nástroje alternativy B. Oplechování jako prvky, otvor ve střeše v IFC.

## 6. Otázky pro uživatele

1. Souhlasíš s cestou A (typ vikýře + parametry, ruční úprava odpojením), nebo chceš hned i náčrt (B)?
2. Nosná konstrukce čela a bočnic: stačí jako vrstva skladby stěny (rámová stěna), nebo chceš sloupky,
   práh a pozednici čela jako trámy v kusovníku krovu?
3. Má se u čela v líci fasády nadezdívka (a případně věnec) pod čelem přerušit automaticky?
4. Jaký výchozí typ vikýře: skladba čela a bočnic (např. KVH 60/160 + minerální vata, OSB, obklad / omítka)
   a krytina střechy vikýře (jako hlavní střecha, nebo plech)?
5. Které další tvary a v jakém pořadí: sedlový, valbový (volské oko odložit)?
