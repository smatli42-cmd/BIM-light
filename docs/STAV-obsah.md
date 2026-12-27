# Stav: Obsah (seznamy Projekt a Pohledy)

Návrh a schválená maketa: `navrh-obsah.md` (Projekt A, Pohledy A). Ukázka `?ukazka=obsah-dlouhy` (vymyšlený dům: 4 podlaží, 14 kusů nábytku, 40 pohledů, 15 výkresů).

## Hotovo (27. 12. 2026)

- **OB1:** společný seznam a Projekt A. **OB2:** Pohledy A. Formát dat beze změny. Schváleno a zapnuto natrvalo
  27. 12. 2026, starý seznam je smazaný.
- Kód: `apps/web/src/ui/content-list/` (data `project-items.ts` a `view-items.ts`, paměť `list-state.ts`, nabídky
  `row-menu.ts`), info box `ui/infopanel/saved-view.tsx`, číslo výkresu u pohledu `packages/core/src/sheet/placed.ts`.
- AI: `sheet.list › views › sheets` = na kterých výkresech pohled leží. Ostatní volby nabídek už příkaz měly.
  Sbalení a dělení je stav okna, příkaz nemá.
- Rychlost na ukázce (vývojové sestavení, plně vytížený počítač): sbalení, hledání a přepnutí záložky do 100 ms.

## Zbývá

OB3 složky pro všechny druhy a vlastní pořadí (formát dat +1), OB4 hromadné úpravy a *Vybrat* v Projektu,
OB5 Organizátor.

## Maketa × program

Snímky vedle sebe (300, 390, 520 px, okno 1366 × 768, světle a tmavě): `navrh-obsah/srovnani-projekt.png`,
`navrh-obsah/srovnani-pohledy.png`.

| Prvek makety | Program |
|---|---|
| Záložky, v 300 px menším písmem | shoda |
| Lišta: hledání, Sbalit, Dělit a filtrovat, Vybrat, + ; slova u ikon podle šířky | shoda; *Vybrat* v Projektu čeká na OB4 |
| Skupina: šipka, název, počet, ⋯ nebo vlastní tlačítko; hlavička drží nahoře | shoda; ⋯ mají jen složky s uloženým pohledem |
| Sbalená skupina se jménem otevřeného pohledu a tečkou | shoda |
| Podlaží s výškou | shoda, pořadí shora dolů jako dnes (v maketě zdola) |
| Kus: ikona, název, počet, „2×“; uvnitř bez jména kusu | shoda |
| Otevřený řádek: modrý podklad a proužek | shoda |
| Pohledy: název přes celou šířku, pod ním měřítko a výkres; od 520 px vpravo | shoda; navíc *otevřený*, ● úpravy, 🔒 |
| Složky | vlastní složky podle abecedy, pod nimi druhy bez složky (pořadí je OB3) |
| Štítek filtru, „Nic takového tu není“, odkaz do druhé záložky | shoda |
| Nabídka ⋯ u řádku, kusu a složky | shoda; místo Duplikovat a Smazat má podlaží *Nastavení podlaží…* |
| Výběr více řádků dole | dnešní hromadné úpravy uložených pohledů, ostatní OB4 |
| Patička s otevřeným pohledem | shoda |
| Nová složka v nabídce + | čeká na OB3; složka vznikne přes *Přesunout do složky… › Nová složka* |

## Dnes × nově (nic se neztratilo)

| Dnes | Nově |
|---|---|
| ⋯ a pravé tlačítko na řádku, × v Pohledech | ⋯ u pravého okraje (pravé tlačítko zůstává jako zkratka), × je v nabídce |
| F2, dvojklik, Delete, šipky | stejně; šipky chodí i přes hlavičky |
| ⚙ Nastavení podlaží, obnovení pohledů kolem budovy | tlačítka v hlavičce skupiny |
| Nový výkaz (výběr zdroje) | + u skupiny Výkazy |
| Nový pohled z okna, prázdný půdorys, situace | nabídka + |
| Základy, situace, výkresy obkladu, 3D | řádky ve svých skupinách |
| Filtr sady, hledání | *Dělit a filtrovat*, hledání nahoře |
| Zaškrtávání a hromadné úpravy | *Vybrat*, Ctrl a Shift + klik |
| Nastavení pohledu a úpravy pod seznamem | info box vlevo |
| Skupiny prvků: vybrat, vložit, přejmenovat | klik a ⋯ |
| Tažení (jen v Organizátoru) | beze změny |

## Rozhodl Code (body 1 až 12 potvrdil uživatel 27. 12. 2026)

Na otázku „Schvaluješ grafiku na dílci, podhledy P3 a nové seznamy?“ odpověděl „Schvaluji vše“; viděl náhled
`nahledy/obsah-seznam` (`e986b6e66`).

1. **Co je rozbalené na začátku:** Podlaží, seznam kusů a skupina s otevřeným pohledem. Do 20 řádků je rozbalené všechno;
   výkazy se nepočítají, má jich i prázdný projekt přes patnáct (opraveno při zapnutí, bez toho pravidlo neplatilo).
   Sama se skupina rozbalí jen u právě založeného pohledu a po kliku na patičku.
2. **Pořadí podlaží** zůstává shora dolů. Maketa je kreslí zdola, ale návrh říká „řazení zůstává, jak ho uživatel zná“.
3. **Druhy bez vlastní složky** (řezy, fasády, kusy, obklady, 3D) mají v dělení podle složky skupinu podle druhu, dokud
   nebude OB3. *Přesunout do složky* mají zatím jen uložené půdorysy a situace.
4. **Umístit na výkres** z Projektu pohled nejdřív zařadí do Pohledů, vše vrátí jedno Zpět. Nový výkres se sám neotevře,
   nabídne ho hláška, aby šlo umisťovat dál.
5. **Delete v Pohledech** uložený půdorys smaže, ostatní druhy jen odebere z Pohledů (jako dnešní ×).
6. **Pohled na více výkresech** ukazuje všechna čísla a při dělení podle výkresu je v každé složce. Nečíslovaný výkres
   ukáže název.
7. **Sada** pohledu je v bublině a ve filtru, na řádku ne (maketa ji nemá).
8. **Prázdné skupiny** jsou schované, jen Výkazy zůstávají kvůli +.
9. **Šířka panelu** jde s přepínačem až na 36 % okna, aby se vešlo 520 px z makety.
10. **Barvy** `--warn-text` (malé písmo „bez výkresu“) a `--mark` (nalezený text) jsou nové v `theme.css`, podle makety.
11. **Nová složka** z nabídky pohledu přepne dělení na Složky, protože název se píše v hlavičce složky.
12. **Shift + klik** dobere jen řádky, které jsou vidět; sbalené skupiny vynechá.
