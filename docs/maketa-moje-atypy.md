# Maketa – Moje atypy (ukládání a vkládání vlastního nábytku)

Stav: **schváleno uživatelem 2026-12-20 – varianta 1** (Fable, 2026-12-20). Maketa: https://claude.ai/artifact/UxM8pcozFqPifVwWZXWAXa
(9 klikacích obrazovek, Play na každé). Navazuje na schválené okno Značky 2D (varianta A).
Karta Značky 2D v okně Knihovna = `docs/maketa-znacky-2d.md`. Ukládání typu skříně z editoru se slučuje do
„Uložit do knihovny…“ (Rozhodl koordinátor 2026-12-20).

## Rozhodnutí v maketě

1. **Jedno okno Knihovna s kartami Nábytek | Značky 2D** (varianta 1, doporučuji). Stejné rozvržení:
   vlevo hledání, Naposledy použité, skupiny kategorií; uprostřed dlaždice se dvěma velikostmi a přepínačem
   3D / Pohled; dole Importovat / Exportovat / Zavřít. Varianta 2 = samostatné okno „Moje atypy“ bez karet
   (obrazovka Varianta2) – zamítnout, dvě okna se stejným ovládáním se pletou.
2. **Kategorie:** Skříně, Stoly, Sestavy, Kuchyň spodní, Kuchyň horní + vlastní složky („+“ Nová kategorie).
   Pod nimi sbalitelná skupina **Šablony programu** (parametrické skříňky, rozměry se nastaví po vložení).
3. **Vložení:** klik na dlaždici → kus visí na kurzoru (info box Nábytek: Natočení, Nad podlahou, Naposledy
   použité), nebo přetažení dlaždice do výkresu. Mezerník otočí o 90°, Esc končí.
4. **Uložení jedním krokem:** vybraný kus / stůl / sestava → info box „Uložit do knihovny…“ → dialog s náhledem
   (3D / Pohled, udělá se sám), Název, Kategorie (+ Nová…), Druh (pozná se sám). Když název už existuje:
   volba **Uložit jako novou verzi N** (výchozí) / **Uložit jako novou položku „… (2)“**. S kusem se uloží
   jeho profily, styly čel a grafika.
5. **Správa:** nabídka „⋯“ na dlaždici **levým klikem** (pravé tlačítko otevře totéž): Vložit, Přejmenovat
   a údaje…, Přesunout do kategorie ›, Duplikovat, Exportovat do souboru…, Smazat z knihovny…
   Přesun i přetažením dlaždice na kategorii. Klik na dlaždici v režimu správy otevře panel **Položka**
   vpravo (náhled, Název, Kategorie, verze + starší verze, kolikrát ve výkresu, Vybrat ve výkresu).
6. **Import:** soubor knihovny → seznam položek se zaškrtnutím, kategorií a stavem (nová / máš v2 · v souboru v3
   / stejnou verzi už máš). U konfliktu volba Nahradit / Ponechat obě / Přeskočit.
7. **Stav vložené kopie** (info box vybrané kopie, karta „Knihovna“) – pět stavů:
   - Shodná s knihovnou (zelená) – nic nenabízí;
   - Knihovna má novější verzi (oranžová) – Co se změní… / Aktualizovat na vN;
   - Upraveno v projektu (modrá) – Uložit jako vN / Vrátit podle knihovny;
   - Upraveno tady i v knihovně (fialová) – Co se změní… / Uložit jako novou položku / Přepsat podle vN;
   - V knihovně už není (šedá) – Uložit znovu / Odpojit.
   Na dlaždici v knihovně odznak „ve výkresu 2× · 1 starší kopie“.
8. **Dialog „Co se změní“:** náhled Ve výkresu (vN) → V knihovně (vM), změněné díly oranžově, seznam změn,
   varování při změně šířky („zkontroluj místo u stěny“), řádek „Zůstane: poloha, natočení, podlaží, popisek,
   stav a varianta“, zaškrtávátko „Aktualizovat i další K kopie ve výkresu“.
9. **Poznání úpravy v projektu:** při vložení se ke kopii uloží **otisk obsahu** (krátký kontrolní kód
   z rozměrů a dílů); liší-li se kopie od otisku, je upravená.

## Rozdíly proti dnešnímu A5b

| Dnes (A5b) | Maketa |
|---|---|
| Malé okno Moje atypy, plochý seznam bez kategorií | Velké okno Knihovna s kartou Nábytek, kategorie a vlastní složky |
| Dva způsoby ukládání: Moje atypy (kus/sestava) a v editoru skříně „uložit typ“ do knihovny projektu | Jedno „Uložit do knihovny…“ všude, dialog s náhledem, kategorií a volbou verze / nové položky |
| Stejný název = tiše nová verze | Volba „nová verze“ / „nová položka“ přímo v dialogu |
| Správa jen smazat | Přejmenovat, přesunout, duplikovat, export, import s řešením konfliktů |
| Odkaz na knihovnu: jen „Aktualizovat“ | Pět stavů kopie + dialog „Co se změní“ + hromadná aktualizace kopií |
| Náhled malý | Dlaždice ve dvou velikostech, 3D i Pohled |

## Maketa × kód programu

| Prvek makety | Dnes v kódu (větev `nahledy/moje-atypy`) | Co udělat |
|---|---|---|
| Okno Knihovna, karty Nábytek / Značky 2D | `MyAtyps.tsx`, `AtypLibraryDialog.tsx`; okno Značek zvlášť | Jedno okno s kartami; karta Nábytek nahradí `AtypLibraryDialog` |
| Kategorie, vlastní složky | – | pole `category` u položky; příkaz `atypLibrary.category.create/rename/delete` |
| Dlaždice, 3D / Pohled, 2 velikosti | náhled v `MyAtyps.tsx` | náhled z modelu (3D kosoúhle, Pohled zepředu), ukládá se s položkou |
| Hledání, Naposledy použité | – | dotaz `atypLibrary.list {text, category, recent}` |
| Vložení klikem / přetažením | `atypLibrary.place` | beze změny příkazu; přetažení = stejný příkaz s bodem |
| Uložit do knihovny… (dialog) | `SaveAtypButton.tsx`, `atypLibrary.save`; `CabinetEditorHead` + `SaveTypeForm` (typ do projektu) | jeden dialog; `atypLibrary.save {name, category, mode: "version"\|"new"}`; uložení typu v editoru přesměrovat sem |
| Nabídka ⋯ (levý klik, pravé = totéž) | `FurnitureMenu.tsx` (jen u výkresu) | nová nabídka dlaždice; příkazy `atypLibrary.rename/move/duplicate/delete` |
| Panel Položka | – | čte `atypLibrary.list` + nový dotaz `atypLibrary.usage {itemId}` (kopie ve výkresu, jejich verze) |
| Export / Import | – | `atypLibrary.export {itemIds}` (soubor přes Platform), `atypLibrary.import {file, choices}` s Nahradit / Ponechat obě / Přeskočit |
| Karta stavu kopie (5 stavů) | `LibraryLink.tsx` (Aktualizovat) | nový dotaz `atypLibrary.linkState {elementId}` → ok / newer / edited / both / gone |
| Otisk obsahu | – | `library.hash` ukládat při `place` a `update`; porovnání v `linkState` |
| Dialog Co se změní | – | dotaz `atypLibrary.diff {elementId}` (seznam změn, změna šířky); `atypLibrary.update {elementIds[]}` pro hromadnou aktualizaci |
| Vrátit podle knihovny / Odpojit / Uložit znovu | – | `atypLibrary.update` (vrácení), `atypLibrary.unlink`, `atypLibrary.save` |

Každý nový příkaz a dotaz patří do registru (AI ovládání, základy 6, 15) a do kroku scénáře `ai/scenario*.test.ts`.
Formát dat: přibude `category` u položky a `hash` v odkazu kopie (vývojová fáze: jen `SCHEMA_VERSION` +1).

## Otevřená otázka pro uživatele

Sloučit ukládání typu skříně z editoru (dnes do knihovny projektu) do jednoho „Uložit do knihovny…“ v Moje atypy?
Maketa počítá s ano.
