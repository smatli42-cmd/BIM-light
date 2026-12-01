---
id: schodiste
nazev: Schodiště
oddil: Prvky stavby
poradi: 42
skupiny: [Schodiště]
---
**Schodiště** se v BIM-light zadává **čárou** od nástupu k výstupu (jako v Archicadu): program z ní sám spočítá
ramena, podesty a stupně. Výška se bere z podlaží – schodiště vede z podlaží, kde začíná, do podlaží nad ním
(*Výška prázdná = podlaží*). Když změníš výšku podlaží, stupně se přepočítají.

> **Etapa S1:** zatím je hotové jádro – výpočet, kontroly ČSN a 3D. Nástroj v paletě, kresba v půdorysu
> (zlom v rovině řezu, výstupní čára, popis) a info box přijdou v etapě S2. Do té doby se schodiště zakládá
> příkazem (AI nebo konzole), viz ukázky `?ukazka=schodiste-rovne` a `?ukazka=schodiste-u`.

## Výpočet stupňů

Typ schodiště se jmenuje podle stupně, např. **Schodiště 170/290**: *max. výška stupně* 170 a *min. hloubka
stupně* 290 mm. Počet stupňů je nejmenší, při kterém výška stupně h = výška schodiště / počet nepřesáhne 170.
Výška stupně se nezaokrouhluje, šířka stupně je **b = 630 − 2h** dolů na celé milimetry (ne méně než min.
hloubka). Popis ramene je ve tvaru **18 × 166,7/296** (počet × výška / šířka).

## Tvary

- **rovné jednoramenné**, **rovné s mezipodestou**, **do L s podestou**, **dvouramenné lomené s podestou (U)**
  se zrcadlem mezi rameny; dvouramenné má při lichém počtu stupňů první rameno o stupeň delší;
- zadaná čára může ležet v **ose** ramene, nebo na **levém / pravém** okraji (ve směru výstupu);
- v zalomení je **podesta** (čtverec šířky ramene); zabíhavé stupně, točité a vřetenové schodiště přijdou v S4.

## Kontrola ČSN 73 4130

U každého schodiště se počítají kontroly (stejné jako sekce *Kontrola ČSN 73 4130* v info boxu): krok
**2h + b**, výška a šířka stupně, **sklon**, počet stupňů v rameni, šířka ramene, hloubka mezipodesty
a **podchodná výška** (1500 + 750 / cos α, svisle nad hranou stupně ke spodnímu líci stropu). Kontrola
**upozorní, nebrání** – u rekonstrukcí a půdních vestaveb se norma použije přiměřeně. Meze jsou v **sadě
pravidel** (rodinný dům a byt, bytový dům, vedlejší a do podkroví); hodnoty jsou zatím z učebnic a čekají
na ověření v textu normy – opravíš je příkazem *Upravit pravidla schodiště*.

## Typický postup

1. Založ podlaží nad (2.NP) a strop.
2. AI: „dvouramenné schodiště s podestou z 1.NP do 2.NP, šířka 1000“ – AI si spočítá varianty
   (*Návrh stupňů schodiště*) a založí schodiště z předvolby.
3. Podívej se na kontroly – když nevychází podchodná výška, chybí otvor ve stropě (v S2 se udělá sám).
4. Zkontroluj schodiště ve 3D (ŽB monolitická deska).
