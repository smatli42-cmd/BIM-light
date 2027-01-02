# Stav – styly tabulek (vzhled výkazů)

Přání uživatele 2. 1. 2027: šířky sloupců, výšky řádků, čáry a písmo výkazu, uložené jako styl, různý pro různé
výkazy. Klikací [maketa](https://claude.ai/artifact/KkTiQwRSMNa5kjCVBEH9Za) schválená týž den („Nastavení vzhledu
výkazu je OK“). Přepínač `styly-tabulek`, náhled `nahledy/styly-tabulek`, ukázka `styly-tabulek`.

## Akceptační list

1. Výkaz bez zvoleného stylu se kreslí přesně jako dosud (výkres, PDF, okno), zlaté snímky se nemění.
2. Část tabulky (název, záhlaví, boční sloupec, řádky, skupiny, součet) má vlastní písmo, výšku, řez, velká písmena,
   prostrkání, barvu, podklad a zarovnání vodorovně i svisle; *Přenést vzhled* je zkopíruje z části na část.
3. Čára (obrys, pod záhlavím, vedle bočního sloupce, mezi sloupci, mezi řádky, nad součtem) má tloušťku z řady
   ISO 128, druh a barvu, nebo žádnou. V datech je číslo pera. Rychlé volby Všechny, Vodorovné, Jen obrys, Žádné.
4. Šířka sloupce a výška řádku jde tažením hrany v náhledu, polem v mm i příkazem, vždy jeden krok Zpět. Dvojklik =
   podle textu. Delší text se zalomí a řádek naroste; výška platí jako nejmenší pro všechny řádky druhu.
5. Styl použitý u víc výkazů se změnou upraví ve všech; úprava jednoho výkazu je jeho odchylka. Uložit do stylu,
   Jako nový, Vrátit, přejmenovat, smazat. Smazaný styl vzhled tabulky nezmění.
6. Šířky ve stylu patří druhu výkazu a klíči sloupce: výpis dveří nepřevezme šířku „Název“ z tabulky místností.
7. Totéž kreslí náhled, výkres i PDF; tabulka na víc listů, opakované záhlaví, obrázkový sloupec a „filtrováno“ fungují.
8. Platí i pro legendy z modelu (skladby, dílce, elektro); situace a podhledy berou písmo a čáry.
9. Vše i příkazem (`schedule.setLook`, `tableStyle.*`), dotazy `schedule.look` a `tableStyle.list`, krok ve scénáři.

## Podoba dat (formát 215)

- `Model.tableStyles`: styly projektu podle id. Předvolby jsou v programu (`table-style/presets.ts`), do projektu se
  zapíše až upravená (stejné id). `ScheduleDef.look` = `{ styleId, over? }`; chybí = Výchozí (dosavadní vzhled).
- `TableStyle`: `parts` (6 × písmo), `lines` (6 × pero, druh, barva; pero `null` = žádná), `heights`, `pad`, `leading`,
  `zebra`, `title`, `columns` (`<zdroj>:<klíč>` → šířka, nadpis, desetinná místa, zarovnání).
- `over` nese jen to, v čem se tabulka liší. Změna stylu se tak projeví i v tabulce s odchylkou, kromě odchylky samé.
- Záznamy s id jako u typů: přenos do kancelářského standardu (základ 31) je jen zařazení části do `standards/parts.ts`.

## Maketa × program

| Prvek makety | Program |
|---|---|
| Záhlaví: název, přepínač tabulek, Zpět, Znovu | okno *Vzhled výkazu* (`Dialog` velký), do 4 výkazů tlačítka, víc = výběr |
| Levý panel 318 px: Styl, Čáry, Rozměry, Sloupec, Podrobnosti písma | stejné pořadí i obsah |
| Galerie 2 × n s náhledem, najetí = náhled celé tabulky | stejné, náhledy kreslí jádro |
| Modrý pruh stavu, Uložit do stylu, Jako nový…, Vrátit | stejné; u vlastního stylu navíc Přejmenovat, Smazat |
| Obrázek čar, klik vybere čáru; tloušťka, druh, barva; 4 rychlé volby | stejné |
| Celková šířka, výška záhlaví a řádku, okraj, 180 mm, Podle textu | stejné |
| Sloupec: nadpis, šířka, desetinná místa, pořadí | stejné |
| Velká písmena, prostrkání, svisle, druhý řádek, název tabulky | stejné |
| Lišta: 6 částí, písmo, − výška +, B, I, zarovnání, Text, Podklad, Bez podkladu, Přenést vzhled | stejné, písmo přes nabídku programu |
| Papír: modré trojúhelníky u sloupců, zvýrazněná část, tažení, dvojklik, nápověda pod ním | stejné |

## Commity

1. Specifikace. 2. Data, převod 214 → 215, styly a odchylky. 3. Kreslení. 4. Příkazy, dotazy, scénář. 5. Okno Vzhled
výkazu. 6. Ukázka a nápověda. 7. Opravy z kontroly rozdílu.
