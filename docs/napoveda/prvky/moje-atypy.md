---
id: moje-atypy
nazev: Moje atypy – vlastní knihovna nábytku
oddil: Prvky stavby
poradi: 46
nastroje: []
skupiny: []
---
**Moje atypy** je vlastní knihovna atypů (skříní, stolů) a celých sestav. Je uložená v programu (v tomto
prohlížeči), ne v projektu – položku uloženou v jednom projektu vložíš do kteréhokoli jiného. Ukázka
[Moje atypy](ukazka:moje-atypy).

## Jak uložit

- Vyber atyp a v info boxu **Uložit atyp…** – uloží se i se spotřebiči v přihrádkách (bez pracovní desky).
- Vyber sestavu a **Uložit sestavu…** – uloží se všechny kusy, společné díly (sokl, krycí deska, bok),
  pracovní deska a spotřebiče.
- Uložení pod stejným názvem (po potvrzení) vytvoří **novou verzi** téže položky.

## Jak vložit

V nabídce **Nábytek** dole **Moje atypy** se záložkami **Skříně / Stoly / Sestavy**. Klik na položku: obrys
visí pod kurzorem, **mezerník** otočí o 90°, klik vloží vcelku (jeden krok Zpět). Atyp se u zdi postaví
zády ke stěně (Alt vypne), sestava stojí volně středem pod kurzorem. Vložené kusy dostanou nová označení
a stav pro nové prvky.

## Okno Knihovna › Nábytek (přepínač moje-atypy)

S přepínačem `?flags=moje-atypy` se Moje atypy otevírají v okně **Knihovna** na kartě **Nábytek**
(tlačítko Knihovna v pravé liště nebo Nábytek › Knihovna…):

- vlevo hledání, **Naposledy použité**, kategorie **Skříně / Stoly / Sestavy / Kuchyň spodní / Kuchyň
  horní** a vlastní přes **+ Nová kategorie**; sbalitelná skupina **Šablony programu**;
- dlaždice ve dvou velikostech, náhled **3D / Pohled**, štítek **ve výkresu N×**;
- klik na dlaždici nebo přetažení do výkresu = vkládání: info box **Nábytek** ukáže vkládaný kus,
  Naposledy použité, **Natočení** a **Nad podlahou**; mezerník otočí o 90°, Esc končí;
- **⋯** na dlaždici: Vložit, Přejmenovat a údaje…, Přesunout do kategorie, Duplikovat, Exportovat
  do souboru…, Smazat z knihovny…; dole Importovat… / Exportovat…;
- ukládání: vyber atyp nebo sestavu a v info boxu **Uložit do knihovny…** – název, kategorie, druh se
  pozná sám. Existuje-li název, vybereš **novou verzi** (výchozí) nebo **novou položku „… (2)“**.

## Aktualizovat z knihovny

Vložený kus si pamatuje, odkud je: info box ukáže „Z knihovny: název (verze N)“. Když je v knihovně
novější verze, info box to ohlásí a **Aktualizovat z knihovny** kusy nahradí – poloha, natočení,
podlaží, označení, stav a varianta zůstanou. Smazaná položka se jen ohlásí. Změna v knihovně sama nic
v projektu nepřepíše.

## Správa

**Spravovat Moje atypy…**: přejmenovat, smazat, **uložit knihovnu do souboru** (záloha, jiný počítač)
a **nahrát ze souboru**. Poškozený soubor se ukáže s důvodem a jde jen smazat.

Pro AI: dotazy `atypLibrary.pack`, `atypLibrary.list`, příkazy `atypLibrary.save`, `atypLibrary.place`,
`atypLibrary.update`, správa (kategorie, přesun, duplikát) dotazem `atypLibrary.manage`.
