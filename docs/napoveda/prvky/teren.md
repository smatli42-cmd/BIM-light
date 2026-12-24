---
id: teren
nazev: Terén
oddil: Prvky stavby
poradi: 95
skupiny: [Terén]
---
**Terén** je povrch pozemku kolem domu. V projektu je jeden, nepatří žádnému podlaží a je uložený celý: po
stažení funguje i bez internetu. Je vidět ve 3D, v půdorysu, v řezu i v pohledech. Zaměření od geodeta přijde dál.

## Jak vložit terén

1. Paleta ▸ **Terén**. Otevře se okno **Vložit terén**.
2. Napiš adresu nebo parcelu („Vinohrady 2281/1“) a stiskni **Enter**. Ukáže se mapa s rámečkem.
3. Vyber velikost okolí (100, 200 nebo 300 m) a rámeček přetáhni tak, aby byl dům uprostřed.
4. **Stáhnout a pokračovat**. Zkontroluj polohu a nadmořskou výšku ±0,000, pak **Vložit terén**.

Má-li projekt polohu, rámeček začíná na domě a poloha se nezmění. **Dům se nikdy nehne**, terén se posadí pod něj.

**Co odejde z počítače:** jen hledaný text a výřez mapy, a to až po Enter nebo Stáhnout. Služby provozuje ČÚZK
(státní zeměměřický úřad).

**Přesnost:** výšky jsou z modelu DMR 5G, orientačně 0,18 m na volné ploše a 0,30 m v porostu. Pro povolení a stavbu
objednej zaměření.

## Úpravy

Vybereš ho klikem na vrstevnici v půdorysu, na čáru terénu v řezu, ve 3D nebo znovu v paletě ▸ **Terén**.
V info boxu je:

- **Podklad** – odkud výšky jsou. **Načíst znovu** stáhne stejné místo, ⋯ ▸ **Odebrat terén** ho smaže.
- **Vrstevnice** – v půdorysu: rozteč (0,25 / 0,5 / 1 m), která je silná, a popis její výšky.
- **Ve 3D** – letecký snímek, vrstevnice po 0,5 m (každá pátá silnější), hranice parcel a **Okolí** kolem domu.
- **Poloha** – nadmořská výška **±0,000**. Změna posune terén, dům stojí.

`Del` terén smaže i s kótami na jeho čáře, `Ctrl+Z` ho vrátí. V místě domu má terén otvor pro stavbu.

## Terén ve výkresech

- **Půdorys:** vrstevnice hnědě, každá pátá silná s výškou v m n. m. Kreslí se v podlaží nejblíž ±0,000, do 25 m od
  domu; pod domem ne.
- **Řez:** silná čára terénu a pod ní pruh šrafy zeminy. Uvnitř domu zemina není, terén přes dům jde čárkovaně.
- **Pohled:** čára u paty fasády, přesně tam, kde se jí terén dotýká. Co je z domu pod zemí, je čárkovaně.
- **Kóty RT** (rostlý terén) berou výšku samy z terénu, viz [Výškové kóty](napoveda:vyskove-koty).

V okně řezu nebo pohledu je v info boxu (bez výběru) skupina **Terén v řezu** nebo **Terén v pohledu**: co se kreslí
a jak vysoký je pruh šrafy. Volby patří stylu pohledu, takže platí pro všechny výkresy v něm. Pera a barvy jsou
v *Nastavení ▸ Zobrazení*, skupina *Terén*.

**Okótovat ▸ Terén u domu** přidá kóty na obě strany domu, **Kamkoli…** zapne nástroj Výšková kóta: klikni na čáru
terénu, kam potřebuješ.

Program kreslí terén takový, jaký je teď. Upravený terén a výkopy přijdou dál.

## Export IFC

*Soubor › Exportovat IFC* zapíše celý terén jako povrch (`IfcGeographicElement`), parcely s čísly a výměrou a polohu stavby
v S-JTSK s výškou Bpv. Jiný program tak model posadí na správné místo. Terén v souboru nemá otvor pro dům, je to rostlý
terén. Letecké snímky a vlastníci pozemků se neexportují.

## Časté potíže

- **Služba neodpověděla.** Program to zkusí dvakrát po 20 s a pak to ohlásí. Projekt zůstane beze změny, stačí
  **Zkusit znovu**.
- **Místo je mimo republiku.** Data ČÚZK tam nejsou, terén nevznikne.
- **Terén je vysoko nebo nízko.** Oprav ±0,000 ve skupině Poloha.

Letecký snímek, výšky a parcely: © ČÚZK, licence CC BY 4.0. Ukázky: [dům ve svahu](ukazka:teren),
[terén ve výkresech](ukazka:teren-vykresy).

## Příkazy

<!-- generuje: prikazy Terén -->
