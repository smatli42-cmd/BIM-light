---
id: teren
nazev: Terén
oddil: Prvky stavby
poradi: 95
skupiny: [Terén]
---
**Terén** je povrch pozemku kolem domu. V projektu je jeden, nepatří žádnému podlaží a je uložený celý: po
stažení funguje i bez internetu. Zatím je vidět ve 3D; půdorys, řez a zaměření od geodeta přijdou dál.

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

Vybereš ho klikem ve 3D nebo znovu v paletě ▸ **Terén**. V info boxu je:

- **Podklad** – odkud výšky jsou. **Načíst znovu** stáhne stejné místo, ⋯ ▸ **Odebrat terén** ho smaže.
- **Ve 3D** – letecký snímek, vrstevnice po 0,5 m (každá pátá silnější), hranice parcel a **Okolí** kolem domu.
- **Poloha** – nadmořská výška **±0,000**. Změna posune terén, dům stojí.

`Del` terén smaže, `Ctrl+Z` ho vrátí. V místě domu má terén otvor pro stavbu.

## Export IFC

*Soubor › Exportovat IFC* zapíše celý terén jako povrch (`IfcGeographicElement`), parcely s čísly a výměrou a polohu stavby
v S-JTSK s výškou Bpv. Jiný program tak model posadí na správné místo. Terén v souboru nemá otvor pro dům, je to rostlý
terén. Letecké snímky a vlastníci pozemků se neexportují.

## Časté potíže

- **Služba neodpověděla.** Program to zkusí dvakrát po 20 s a pak to ohlásí. Projekt zůstane beze změny, stačí
  **Zkusit znovu**.
- **Místo je mimo republiku.** Data ČÚZK tam nejsou, terén nevznikne.
- **Terén je vysoko nebo nízko.** Oprav ±0,000 ve skupině Poloha.

Letecký snímek, výšky a parcely: © ČÚZK, licence CC BY 4.0. Ukázka: [dům ve svahu](ukazka:teren).

## Příkazy

<!-- generuje: prikazy Terén -->
