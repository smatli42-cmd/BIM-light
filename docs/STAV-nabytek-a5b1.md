# Stav – Knihovna nábytku A5b-1 (okno Knihovna › Nábytek)

Zadání: `docs/maketa-moje-atypy.md` (varianta 1, body 1–5), přepínač `moje-atypy`, ukázka
`?flags=moje-atypy&ukazka=moje-atypy`. Body 6–9 = A5b-2. Souvisí s `docs/STAV-nabytek-atyp.md` (A5b).
Samostatný soubor, protože STAV-nabytek-atyp.md přesáhl ~40 KB.

## Hotovo (za přepínačem)

Karta Nábytek (hledání, Naposledy použité, kategorie + Nová kategorie, sbalitelné Šablony programu, dlaždice
ve dvou velikostech, 3D / Pohled, štítek „ve výkresu N×“, pata Importovat / Exportovat / nápověda / Zavřít),
vkládání klikem i přetažením s info boxem Nábytek (Natočení, Nad podlahou, mezerník, Esc), dialog Uložit do
knihovny (náhled, Název, Kategorie + Nová…, Druh, nová verze / nová položka), nabídka ⋯ a panel Položka.

## A5b-1 – Rozhodl Code (k potvrzení)

1. Správa (přejmenovat, přesunout, duplikovat, kategorie) jde dotazem `atypLibrary.manage` – knihovna je mimo
   model, není to krok Zpět (jako správa značek v Z2).
2. „Nad podlahou“ se přičte k výšce uložené v položce (horní skříňky si svou výšku nesou).
3. Vlastní kategorie se ukládají v knihovně (`atypy/kategorie.txt`), ne v projektu.
4. Výchozí kategorie při uložení podle druhu: skříň → Skříně, stůl → Stoly, sestava → Sestavy.
5. Klik na dlaždici = vložit (jako u značek); panel Položka otevře ⋯ › Přejmenovat a údaje….
6. Přetažení dlaždice na kategorii (přesun) zatím není – přesun přes ⋯ › Přesunout do kategorie.
7. Barva dřeva v náhledu je smíchaná z `--warn` a `--paper` (příručka nemá barvu dřeva).
8. „Starší verze“ a „Vybrat ve výkresu“ v panelu Položka → A5b-2.
9. Ikony star, folder, import doplněny z lucide (stejná sada jako ostatní).
10. Bez přepínače zůstává staré rozhraní A5b (nabídka Moje atypy, tlačítka Uložit atyp / sestavu).
11. Info box symbolu (Z2): Poměr, Natočení, Skupina; je-li natočení ≠ 0, značka se vloží jedním klikem.

## Schváleno a zapnuto natrvalo (2026-12-21)

Uživatel schválil: „Zapni natrvalo“. Přepínač `moje-atypy` je smazán, okno Knihovna › Nábytek platí výchozně;
starý způsob (nabídka Nábytek › Moje atypy, tlačítka Uložit atyp / sestavu, e2e `moje-atypy.spec.ts`) zmizel
(bod 10 výše už neplatí). Zbytek knihovny – tažení dlaždice do kategorie, starší verze, Vybrat ve výkresu
(body 6, 8 výše) je v A5b-2 níže.

## A5b-2 – Rozhodl Code (SCHEMA_VERSION 141)

**Schváleno uživatelem 2026-12-22**, sloučeno do main; scéna `?ukazka=knihovna-a5b2`.

1. Knihovna drží jen poslední verzi položky (jako soubor rodiny v Revitu). „Starší verze“ v panelu Položka
   proto = kopie ve výkresu se starší verzí a tlačítko Aktualizovat na vN.
2. Otisk obsahu nezahrnuje polohu, natočení, podlaží, označení, název, stav, variantu ani kóty – posun kopie ji
   neoznačí jako upravenou. Kopie bez otisku (vložené před A5b-2) platí za neupravené.
3. Co se změní porovnává kusy sestavy podle názvu; změněné kusy se v náhledu V knihovně obtáhnou oranžově.
4. Import páruje položku souboru s knihovnou podle id, jinak podle názvu a druhu. Výchozí volba: nová a novější
   Nahradit (zaškrtnuté), stejná a starší nezaškrtnuté. Nahradit ponechá id knihovny, verze aspoň o 1 vyšší.
5. Odpojit a hromadná aktualizace jsou kroky Zpět (mění model); správa knihovny dál není.
6. Uložit jako vN (stav Upraveno) uloží novou verzi téže položky; Uložit znovu (V knihovně není) založí novou.
7. Tažení dlaždice: uvnitř okna na kategorii = přesun, ven z okna = vložení do výkresu.
