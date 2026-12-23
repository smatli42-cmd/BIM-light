---
id: zaklady
nazev: Základy
oddil: Prvky stavby
poradi: 32
nastroje: [footing]
skupiny: [Základy]
---
**Základový pas** je pruh betonu pod nosnou stěnou. Pas v BIM-light patří ke své stěně: když ji posuneš, prodloužíš
nebo jí změníš tloušťku, pas jde s ní. V rohu a v místě, kde se stěny potkávají, se pasy spojí samy a beton se
počítá jen jednou. Ztracené bednění (tvárnice nad pasem vylité betonem) je součást pasu.

Zatím je nástroj za přepínačem: otevři program s `?flags=zaklady`. Vyzkoušej si ho na
[domě před založením](ukazka:zaklady-dum), hotový stav je v ukázce [pasy pod stěnami](ukazka:zaklady).

## Založit celý dům

1. V paletě zvol **Základy › Založit pod stěnami…**, nebo v info boxu nástroje stejnojmenné tlačítko.
2. V okně jsou nosné stěny nejnižšího podlaží, které základ ještě nemají. Příčky jsou odškrtnuté, stojí na desce.
   Najeď na řádek a stěna se ukáže v půdorysu. **Vybrat stěny v půdorysu** pustí klikání do výkresu.
3. Zkontroluj typ, horní líc a **základovou spáru** (úroveň, na které pas stojí, od ±0,000).
4. **Založit** přidá pasy i základovou desku, pokud pod domem ještě není. Celé je to jeden krok Zpět.

Po založení se otevře **půdorys základů**.

## Jeden pas

Nástroj **Základy** a klik na stěnu. Modře je stěna, čárkovaně budoucí pas, u kurzoru jeho typ a délka osy.
**Tab** přepne typ, **Esc** nástroj ukončí. Osu, přesah konce a výšky nastavíš předem v info boxu.

## Půdorys základů

Vlastní druh pohledu: jen základy, jejich osy, kóty a značky řezů, bez stěn, nábytku a šraf. Vznikne s prvním pasem
a najdeš ho v *Obsah › Pohledy*. Další založíš tamtéž přes *Nový prázdný půdorys…*, druh **Půdorys základů**.
Kótuje se a na výkres se dává jako každý jiný půdorys. V běžném půdorysu podlaží se základy nekreslí.

## Úpravy

Klikni na pas v půdorysu základů, v řezu nebo ve 3D. Info box ukáže:

- **Vazba na stěnu** – pod kterou stěnou pas je, odsazení osy (kladně ven z domu) a přesah volného konce.
  Vypnuté *Jde se stěnou* pas osamostatní.
- **Výšky** – horní líc (spodek základové desky, spodek stěny, nebo vlastní) a základová spára.
- **Výsledek** – délka osy, beton a plocha ztraceného bednění.

Co změníš ručně, zůstane i po přepočtu. **Zrušit ruční úpravy** vrátí hodnoty podle typu a založení.

## 3D jen se základy

Ve 3D okně zvol v info boxu *Podlaží › Jen základy*. Zůstanou pasy a deska a skupina *Základy* ukáže součty betonu.

## Časté potíže

- **Pas v půdorysu podlaží nevidím.** Kreslí se jen v půdorysu základů, v řezu a ve 3D.
- **Deska nevznikla.** Obvodové stěny netvoří uzavřený obrys; pasy vzniknou i tak.
- **„Bednění nevyšlo na celé tvárnice.“** Výška nad pasem není násobkem 250 mm. Uprav spáru, nebo to nech být.
- **Hloubka v zemi** se zatím počítá od kót terénu v půdorysu, bez nich od −0,300. Potřebnou hloubku určí statik.

## Příkazy

<!-- generuje: prikazy Základy -->
