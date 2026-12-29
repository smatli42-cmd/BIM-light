---
id: moje-atypy
nazev: Moje atypy – vlastní knihovna nábytku
oddil: Prvky stavby
poradi: 46
nastroje: []
skupiny: []
---
**Moje atypy** je vlastní knihovna atypů (skříní, stolů) a celých sestav. Každá položka se uloží na dvě místa:
do tohoto prohlížeče (vložíš ji do kteréhokoli projektu na tomto počítači) a do otevřeného projektu (nese ji
soubor i šablona, takže ji máš i na jiném počítači). Ukázka [Moje atypy](ukazka:moje-atypy).

## Prohlížeč a projekt dohromady

- Knihovna ukazuje obojí v jednom seznamu, stejnou položku jednou. Kde položka není na obou místech, má na dlaždici
  **jen v prohlížeči** nebo **z projektu**.
- Položky z dřívějška zůstávají v prohlížeči. Do projektu je přidá **Přidat do projektu** nad dlaždicemi, nebo
  zaškrtávátko v okně *Uložit jako šablonu…*; z prohlížeče přitom nezmizí.
- Má-li prohlížeč a projekt pod stejným názvem různý obsah, uvidíš obě položky a nic se nepřepíše.
- Přejmenování, přesun do kategorie a smazání platí všude, kde položka leží. **Zpět** vrací jen změnu v projektu.
- Položka si nese své materiály, profily a styly čel; údaje o projektu a klientovi ne.

## Jak uložit

- Vyber atyp a v info boxu **Uložit do knihovny…** – uloží se i se spotřebiči v přihrádkách (bez pracovní desky).
- U vybrané sestavy uloží **Uložit do knihovny…** všechny kusy, společné díly (sokl, krycí deska, bok),
  pracovní desku a spotřebiče.
- Uložení pod stejným názvem (po potvrzení) vytvoří **novou verzi** téže položky.

## Jak vložit

V panelu **Nový kus nábytku** klikni v kterékoli záložce na dlaždici **Moje atypy**. Klik na položku: obrys
visí pod kurzorem, **mezerník** otočí o 90°, klik vloží vcelku (jeden krok Zpět). Atyp se u zdi postaví
zády ke stěně (Alt vypne), sestava stojí volně středem pod kurzorem. Vložené kusy dostanou nová označení
a stav pro nové prvky.

## Okno Knihovna › Nábytek

Moje atypy se otevírají v okně **Knihovna** na kartě **Nábytek**
(panel vpravo › Knihovna › Nábytek › **Knihovna nábytku…**, nebo na stránce Moje atypy tlačítko **Otevřít okno Knihovna…**). Vložit kus jde i rovnou
z řádku v panelu: klik ho dá na kurzor, tažení vloží puštěním. V okně najdeš:

- vlevo hledání, **Naposledy použité**, kategorie **Skříně / Stoly / Sestavy / Kuchyň spodní / Kuchyň
  horní** a vlastní přes **+ Nová kategorie**; sbalitelná skupina **Šablony programu**;
- dlaždice ve dvou velikostech, náhled **3D / Pohled**, štítek **ve výkresu N×**;
- klik na dlaždici nebo přetažení do výkresu = vkládání: panel **Nový kus nábytku** ukáže vkládaný kus,
  Naposledy použité, **Natočení** a **Nad podlahou**; mezerník otočí o 90°, Esc končí;
- **⋯** na dlaždici: Vložit do výkresu, Přejmenovat a údaje…, Přesunout do kategorie, Duplikovat, Exportovat
  do souboru…, Smazat z knihovny…; dole Importovat… / Exportovat…;
- ukládání: vyber atyp nebo sestavu a v info boxu **Uložit do knihovny…** – název, kategorie, druh se
  pozná sám. Existuje-li název, vybereš **novou verzi** (výchozí) nebo **novou položku „… (2)“**.

## Stav vložené kopie

Kus vložený z knihovny si pamatuje položku, verzi a **otisk obsahu** (krátký kód z rozměrů a dílů; posun ani
natočení ho nemění). Info box vybrané kopie ukáže jeden z pěti stavů:

- **Shodná s knihovnou** (zelená) – nic nenabízí;
- **Knihovna má novější verzi** (oranžová) – **Co se změní…** / **Aktualizovat na vN**;
- **Upraveno v projektu** (modrá) – **Uložit jako vN** / **Vrátit podle knihovny**;
- **Upraveno tady i v knihovně** (fialová) – Co se změní… / **Uložit jako novou položku** / **Přepsat podle vN**;
- **V knihovně už není** (šedá) – **Uložit znovu** / **Odpojit** (zůstane obyčejný kus).

**Co se změní** ukáže náhled Ve výkresu → V knihovně se změněnými kusy oranžově, seznam změn, varování při
změně šířky a co zůstane (poloha, natočení, podlaží, popisek, stav a varianta). Zaškrtnutím aktualizuješ
najednou i další starší kopie ve výkresu – vše jedním krokem Zpět. Změna v knihovně sama nic nepřepíše.

V okně Knihovna › Nábytek přetáhni dlaždici na kategorii vlevo a položka se přesune. Panel **Položka** ukáže
kopie ve výkresu, **Starší verze** (kopie se starší verzí, Aktualizovat na vN) a **Vybrat ve výkresu**.
Knihovna drží jen poslední verzi; starší verze žijí jen jako kopie ve výkresech.

## Import

**Importovat…** ukáže položky souboru se zaškrtnutím, kategorií a stavem: *nová*, *máš v2 · v souboru v3*,
*stejnou verzi už máš*. U položky, kterou už máš, vybereš **Nahradit** (nová verze téže položky – kopie ve
výkresech ji poznají), **Ponechat obě** (vedle jako „… (2)“) nebo **Přeskočit**.

## Správa

Správa je v okně **Knihovna › Nábytek**: **⋯** na dlaždici (přejmenovat, smazat) a dole **Exportovat…** (záloha,
jiný počítač) a **Importovat…**. Poškozenou položku import přeskočí a řekne proč.

Pro AI: dotazy `atypLibrary.pack`, `atypLibrary.list`, příkazy `atypLibrary.save`, `atypLibrary.place`,
`atypLibrary.update` (i více kopií `ids`), `atypLibrary.unlink`, `atypLibrary.add`, `atypLibrary.edit` (položky projektu), dotazy `atypLibrary.linkState`,
`atypLibrary.diff`, `atypLibrary.copies`, `atypLibrary.import`, správa (kategorie, přesun, duplikát) dotazem `atypLibrary.manage`.
