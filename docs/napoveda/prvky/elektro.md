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

Vyzkoušej ve scéně [Elektro – vkládání a výběr](ukazka:elektro-vkladani):
obývák a ložnice s jednou zásuvkou, vypínačem a svítidlem.

## Jak vložit

1. V paletě vlevo klikni na **Nábytek** dvakrát po sobě: první klik otevře přehled nábytku, druhý nabídku, ve které je
   **Elektro**. Když pohled není ve stylu Elektro, info box nabídne
   **Přepnout na Elektro**.
2. V info boxu vyber **typ** – seznam je po skupinách Přístroje, Zařízení, Svítidla, Rozvaděče a Zařízení v podhledu. U typu na stěnu
   můžeš předem změnit **výšku** nad podlahou a **označení** (Z1, S1…).
   Pro ovládání ze tří a více míst je v Přístrojích **Přepínač č. 7** (křížový); má vlastní řádek legendy.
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
- **Stav (fáze)** *stávající*, *bourání* nebo *nový* změníš u jednoho i víc vybraných prvků; stav nových nastavíš
  předem v panelu nástroje.
- **Vlastní typ značky:** pod výběrem typu klikni na **Upravit typ**. Typ z knihovny se nemění – udělej si kopii
  a u ní změň název, popis do legendy a výchozí výšku. Změna platí pro všechny značky typu. Smazat jde jen typ,
  který nic nepoužívá. Tvar značky kopie přebírá, kreslit ho zatím nejde.
- Přesun na jinou stěnu, úchopy značky a vazby vypínač → svítidlo přijdou v dalších krocích.

## Přesná poloha: dočasné kóty

Jeden vybraný prvek ukáže světle modré **dočasné kóty** od své **osy**. Klik na číslo, nová
hodnota a **Enter** ho posune; Esc nic nezmění, Ctrl+Z vrátí.

- **Zásuvka a vypínač na stěně** měří jen po stěně: k rohu, k ostění okna nebo dveří a k sousednímu prvku. Výška zůstane.
- **Svítidlo na stropě** měří ve dvou směrech k lícům stěn a k dalšímu svítidlu v řadě.
- Kóty jsou vidět i při tažení a při vkládání. Na obloukové stěně nejsou.

Typicky: vypínač 150 mm od zárubně – klikni na něj, na číslo ke dveřím a napiš 150. Vyzkoušej ve scéně [Dočasné kóty dalších prvků](ukazka:docasne-koty-prvky-2).

## Přístroje v nábytku a legenda

Blok zásuvek v desce stolu nebo zásuvka ve skříňce je **předmět**, ne elektro prvek – jde s nábytkem. Jeho typ
má **Funkci** (nábytek, spotřebič, el. přístroj, zařizovací předmět, kování, doplněk) a u el. přístroje
**Elektro typ** (blok zásuvek dostane El. zásuvku sám). Obojí nastavíš u vybraného předmětu v řádku **Typ a šablona**, v oddílu Typ.

- Ve stylu **Elektro** má takový předmět ČSN značku svého elektro typu v barvě skupiny a výšku horního líce
  (+750 u stolu). Ve Studii a Projektu zůstane jen obrys předmětu.
- **Výkaz Legenda elektro** sečte zásuvky na stěně i v nábytku do jednoho řádku na symbol: Ks, výšky
  (300 / 750) a **Umístění** – stěna, strop, volně, nábytek se značkou kusu (S01…). Sloupec „Z toho v nábytku“
  přidáš v nastavení výkazu.
- **Odfiltrovat přístroje v nábytku:** Nastavení zobrazení stylu Elektro (nebo jen pohledu) → položka
  **Přístroje v nábytku** vypnout. Značky v nábytku zmizí, zásuvky na stěně zůstanou – jako podkategorie
  ve Viditelnosti v Revitu.
- **Legenda jen pro jedno podlaží:** v nastavení výkazu zaškrtni *Podlaží* – na výkresu 1.NP pak sečte jen 1.NP.
  Stejně to jde u výkazů stěn, místností, oken a dalších prvků; nic zaškrtnuté = celý projekt.
- Funkce **kování** nebo elektro typ „bez elektro typu“ vyřadí kus z legendy; ve výpisu kování zůstane.

Vyzkoušej ve scéně [Jednotný předmět J4](ukazka:predmet-funkce).
