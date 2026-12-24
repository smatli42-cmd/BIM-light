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

Vyzkoušej si to na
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

## Typ pasu

Typ říká, z čeho pas je a jak je široký. Změna typu se projeví na **všech** pasech, které ho mají. Otevřeš ho v info boxu
pasu tlačítkem **Upravit v editoru typů…**, nebo přes *Správa typů › Základy*. Vyzkoušej na scéně
[typy pasů a výkaz](ukazka:zaklady-typy).

- **Části a tvar** – části shora dolů, každá s materiálem, výškou a šířkou. Šířka je buď *stěna + přesah* (mění se
  s tloušťkou stěny), nebo pevná. **Přidat část** přidá podkladní vrstvu pod vybranou část.
- **Osa, rohy a konce** – kde pas pod stěnou leží a o kolik přesahuje její volný konec.
- **Výšky** – kde je horní líc a která část vyplní zbytek výšky. *Modul* je výška tvárnice ztraceného bednění.
- **Beton a výkaz** – třída betonu a betonáž do bednění, nebo přímo do výkopu.

Kótu v náhledu přepíšeš kliknutím. **Duplikovat** založí kopii typu, **Upravit jen kopii…** ji rovnou přiřadí
vybraným pasům.

## Výkaz základů

*Obsah › Projekt*, dole vyber zdroj **Základy** a klikni na **+ Nový výkaz**. Tabulka ukáže pasy, ztracené bednění,
desku a štěrk: délku, beton v m³ a bednění v m². Beton v rohu a v místě, kde se pasy potkávají, je jen jednou.
Betonuje-li se přímo do výkopu, je přirážka 3,5 % ve vlastním sloupci a do objemu se nepočítá.

## Kontrola základů

V půdorysu základů klikni v info boxu na *Kontrola › Zkontrolovat podlaží*. Program najde:

- nosnou stěnu, která nemá základ,
- pas, jehož spára je mělčí, než je zadáno,
- pas, který leží mimo stěnu nebo ji málo přesahuje.

Místa jsou v půdorysu červeně a s číslem. Pod varováním je oprava, když jde udělat jedním krokem (**Založit pas**,
**Vrátit pod stěnu**). Čísla, která program hlídá, změníš ve skupině **Zadané meze**. Program jen upozorňuje: hloubku
a rozměry určí geolog a statik. Vyzkoušej na scéně [kontrola základů](ukazka:zaklady-kontrola).

## 3D jen se základy

Ve 3D okně zvol v info boxu *Podlaží › Jen základy*. Zůstanou pasy a deska a skupina *Základy* ukáže součty betonu.

## Export IFC

Pas jde do IFC jako `IfcFooting` i s vazbou na stěnu. Podkladní vrstva, beton a ztracené bednění jsou v něm zvlášť,
každé se svým materiálem a objemem; součty sedí s výkazem základů.

## Časté potíže

- **Pas v půdorysu podlaží nevidím.** Kreslí se jen v půdorysu základů, v řezu a ve 3D.
- **Deska nevznikla.** Obvodové stěny netvoří uzavřený obrys; pasy vzniknou i tak.
- **„Bednění nevyšlo na celé tvárnice.“** Výška nad pasem není násobkem 250 mm. Uprav spáru, nebo to nech být.
- **Hloubka v zemi** se zatím počítá od kót terénu v půdorysu, bez nich od −0,300. Potřebnou hloubku určí statik.

## Příkazy

<!-- generuje: prikazy Základy -->
