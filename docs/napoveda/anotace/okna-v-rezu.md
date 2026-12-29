---
id: okna-v-rezu
nazev: Okna a dveře v řezu, překlad
oddil: Anotace a pohledy
poradi: 4
---
Když svislý **řez** prochází oknem nebo dveřmi napříč stěnou, kreslí se otvor tak, jak ho uvidíš na výkrese
DPS (ČSN 01 3420): stěna je přerušená, nad otvorem je **překlad** (nosný prvek nad otvorem) se šrafou svého
materiálu, dole parapety a uprostřed **průřez rámu, křídla a skla**. Za rovinou řezu je vidět líc ostění
(boční plocha otvoru) a vzdálený bok rámu jako pohledové hrany. Všechno se počítá z typu okna – nic se
nekreslí ručně.

## Co se kreslí v jaké podrobnosti

Podrobnost řezu určuje styl: *Nastavení zobrazení* › název stylu ▾ › *Předloha podrobnosti*.

- *hrubá* – jen obdélník hloubky rámu přes výšku otvoru a osa skla (jako značka).
- *střední* – průřez rámu dole i nahoře perem řezu, křídlo a parapety perem pohledu, sklo jednou čarou,
  vnější parapet s okapničkou (zahnutý okraj 30 mm, odvádí vodu od fasády).
- *jemná* – navíc zasklení jako balík (obrys skutečné tloušťky skla).

Dveře mají místo křídla okna **dveřní křídlo** perem řezu a práh; francouzské okno i zábradlí. Řez vedený
podél stěny (rovnoběžně s oknem) okno neřeže – vidíš ho pohledem.

Parapety vypneš v *Nastavení zobrazení › Okna › Parapety*; pera a barvy řídí grafika otvorů jako
v půdorysu.

## Překlad

Překlad je vlastnost **typu okna** (všechna okna typu mají stejný):

1. Vyber okno → info box › **Typ** › **Upravit typ…** › sekce **Překlad**.
2. *Překlad nad otvorem*, *výška* (výchozí 250 mm), *uložení na stranu* – o kolik přesahuje do zdiva (150 mm),
   *materiál* – výchozí Železobeton projektu.
3. Řez se hned přepočítá; Zpět (Ctrl+Z mimo pole) změnu vrátí.

Nový typ ze šablony má překlad zapnutý; typ ze staršího projektu bez údaje překlad nemá, dokud ho nezapneš.
Překlad se kreslí jako další vrstva stěny nad otvorem – s hranicí vrstvy a šrafou materiálu.

Pro AI: `windowType.update` s `lintel: { on, height, bearing, materialId }`, co řez ukazuje vrací
`section.elements` (`fills` – okna v řezu s díly, překlad je kus stěny s materiálem překladu).

## Typický postup

1. Osaď okna, vytvoř řez napříč (nástroj Řez, dva body přes okno).
2. Otevři řez a zvol sadu s potřebnou podrobností; u oken s nadsvětlíkem zvyš překlad v typu.
3. Vyzkoušej na ukázce [Okna a dveře v řezu](ukazka:rez-okno-dvere) nebo v Řezu A [ukázkového domu](ukazka:dum).

Související: [Okna a dveře](napoveda:okna-dvere), [Rovina řezu](napoveda:rovina-rezu).
