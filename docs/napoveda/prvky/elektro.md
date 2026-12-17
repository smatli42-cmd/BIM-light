---
id: elektro
nazev: Elektro – vkládání a výběr
oddil: Prvky stavby
poradi: 47
nastroje: [electro]
skupiny: [Elektro]
---
**Elektro prvek** je zásuvka, vypínač, svítidlo, hlásič nebo rozvaděč. Zásuvky a vypínače sedí na **líci
stěny** a jdou se stěnou; stropní prvky stojí v bodě místnosti. Značky jsou vidět ve stylu pohledu **Elektro**
(ve Studii a v Projektu je elektro skryté).

Zkušebně za přepínačem `?flags=elektro-e2a`. Vyzkoušej ve scéně [Elektro – vkládání a výběr](ukazka:elektro-vkladani):
obývák a ložnice s jednou zásuvkou, vypínačem a svítidlem.

## Jak vložit

1. Nástroj **Elektro** v paletě vlevo. Když pohled není ve stylu Elektro, info box nabídne
   **Přepnout na Elektro**.
2. V info boxu vyber **typ** – seznam je po skupinách Přístroje, Zařízení, Svítidla, Rozvaděče. U typu na stěnu
   můžeš předem změnit **výšku** nad podlahou a **označení** (Z1, S1…).
3. **Zásuvka, vypínač:** klikni do 300 mm od líce stěny – prvek se přichytí na bližší líc. **Mezerník**
   přehodí stranu stěny (platí i pro další kusy, dokud ho nestiskneš znovu). Mimo stěnu (i v prodloužení
   stěny za jejím koncem) se nevloží nic a program napíše „Klikni na stěnu“.
4. **Svítidlo, hlásič:** klikni do místnosti – u středu místnosti (do 300 mm) se přichytí ke středu,
   **Shift** = volný bod.
5. Nástroj zůstane zapnutý pro další kus, **Esc** ho ukončí.

AI vkládá stejně: dotaz `electro.placeAt` vrátí místo jako klik myší, příkaz `electro.create` prvek vloží.

## Výběr a úpravy

- Nástrojem **Výběr** klikni do značky – vybere prvek (značka má přednost před stěnou). Rámeček vybírá taky.
- **Tažením** posuneš prvek po stěně (zůstane na líci), stropní prvek volně. **Mezerník** přehodí stranu stěny.
- V info boxu: typ (jen typy na stejné místo – stěna / strop), označení, poloha podél stěny, strana, výška
  a velikost značky. **Delete** smaže, Ctrl+Z vrátí.
- Přesun na jinou stěnu, úchopy značky a vazby vypínač → svítidlo přijdou v dalších krocích.
