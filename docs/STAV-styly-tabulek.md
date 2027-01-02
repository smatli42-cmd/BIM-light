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

| Prvek makety | Program | Shoda 2. 1. 2027 |
|---|---| --- |
| Záhlaví: název, přepínač tabulek, Zpět, Znovu | okno *Vzhled výkazu* (`Dialog` velký), do 4 výkazů tlačítka, víc = výběr | ano; okno má navíc křížek |
| Levý panel 318 px: Styl, Čáry, Rozměry, Sloupec, Podrobnosti písma | stejné pořadí i obsah | ano |
| Galerie 2 × n s náhledem, najetí = náhled celé tabulky | stejné, náhledy kreslí jádro | ano; navíc Výchozí (Rozhodl Code 1) |
| Modrý pruh stavu, Uložit do stylu, Jako nový…, Vrátit | stejné; u vlastního stylu navíc Přejmenovat, Smazat | ano |
| Obrázek čar, klik vybere čáru; tloušťka, druh, barva; 4 rychlé volby | stejné | ano |
| Celková šířka, výška záhlaví a řádku, okraj, 180 mm, Podle textu | stejné | ano |
| Sloupec: nadpis, šířka, desetinná místa, pořadí | stejné | ano |
| Velká písmena, prostrkání, svisle, druhý řádek, název tabulky | stejné | ano |
| Lišta: 6 částí, písmo, − výška +, B, I, zarovnání, Text, Podklad, Bez podkladu, Přenést vzhled | stejné, písmo přes nabídku programu | ano; jiná písma (Rozhodl Code 2) |
| Papír: modré trojúhelníky u sloupců, zvýrazněná část, tažení, dvojklik, nápověda pod ním | stejné | ano |

Porovnáno na snímcích vedle sebe v okně 1366 × 768, světlý i tmavý motiv. Snímky mimo repo, ve složce poznámek
(`styly-tabulek-*-maketa-vlevo-program-vpravo.png`).

## Rozhodl Code

1. **Výchozí** je dlaždice navíc proti maketě: dosavadní výkazy se nesmí změnit a musí jít vrátit. Řídí se grafikou
   výkresu a nejde přepsat, *Uložit do stylu* je u ní vypnuté.
2. Písma makety program nemá a neumí je do PDF. Technický má Arial, Jen linky Segoe UI, Tmavé záhlaví Calibri, Knižní
   Times New Roman. Jiné písmo jde vybrat ze stejné nabídky jako u kót. Do PDF se písma
   berou z počítače, prohlížeč se na ně jednou zeptá; bez povolení je v PDF písmo výkresu a export to ohlásí.
3. Název tabulky píše na výkresu dál titulek kresby, jen písmem stylu a bez čáry. Funguje tak jeho přepis, posun,
   „filtrováno“ i „pokračování“. Vypnutý název titulek skryje, přepsaný zůstane.
4. Jiný styl zahodí odchylky tabulky, ale vlastní nadpisy a desetinná místa sloupců nechá: patří obsahu, ne vzhledu.
5. *Podle textu* šířku nezmrazí, sloupec se dál řídí obsahem. Jednotku k nadpisu doplní program.
6. Čára „vedle bočního sloupce: žádná“ je opravdu žádná; v maketě se místo ní ukázala čára mezi sloupci.
7. Obrázkový sloupec jde zúžit nejvýš na obrázek. Slovo delší než sloupec se rozdělí, jinak by přeteklo do vedlejšího.
8. Smazaný vlastní styl: tabulky dostanou Výchozí a celý vzhled jako odchylku. Upravenou předvolbu jde vrátit do
   původní podoby. Výkaz převzatý do jiného projektu si vlastní styl nese také jako odchylku; vypadá stejně, i když je
   tam styl programu upravený jinak.
9. Karty, legenda situace a podhledů berou ze stylu písmo a barvu řádků, obrys, čáry a název; okno u nich ukáže jen to.
10. Pořadí sloupců je obsah výkazu (`schedule.update`). Zapnutí dalšího sloupce vlastní pořadí nerozhází.
11. Hodnota v poli se zapíše Enterem nebo opuštěním pole jako všude v programu, ne při psaní jako v maketě. Barva se
    v náhledu mění hned a zapíše se po zavření výběru.
12. Zpět v okně vrací jen změny udělané od jeho otevření (stejně jako ostatní okna nastavení).
13. Výkaz se stylem ukazuje i okno výkazu na papíře; bez stylu zůstává tabulkou okna. Široká tabulka se posouvá.
14. Jednopísmenná předložka nebo spojka drží se slovem za sebou (pokyn 2. 1. 2027), u výkazu bez stylu se nic nemění. Když
    je sloupec o kousek užší, smí taková dvojice zasáhnout do okraje buňky, ne k čáře. Teprve v ještě užším se slovo dělí.
15. Tah hrany se přichytí na nejdelší slovo sloupce i s nadpisem. Bez přichycení je **Alt**, ne Shift: tak je to v celém
    programu (`docs/standard-rucni-kresleni.md`).
16. Velikost v okně (připomínka uživatele 2. 1. 2027): tabulka je vidět celá, nejvýš ve skutečné velikosti papíru
    (100 %). Jen když by písmo řádků kleslo pod 7 px, vejde se na šířku a řádky se posouvají. Kolečko přibližuje ke
    kurzoru, prostřední tlačítko posouvá. Ruční přiblížení drží při úpravách; jiný výkaz nebo změna velikosti okna ukáže
    zase celou tabulku. Při tažení hrany papír stojí, zmenší se až po puštění.
17. Výběr (tatáž připomínka): okno se otevře bez výběru, klik vedle tabulky nebo první Esc výběr zruší, druhý Esc zavře
    okno. Trojúhelníky a hrana se bez výběru ukážou pod myší. Tažený sloupec se bez výběru ukáže jen vlevo s přesnou
    šířkou. Klik na hranu řádku bez tažení vybere část pod ním.
18. Zalamování podle skutečného písma (připomínka uživatele 2. 1. 2027): šířky znaků má program pro písmo výkresu, Arial,
    Arial Narrow, Calibri, Segoe UI, Times New Roman a pět dalších běžných písem, každý řez zvlášť, s rezervou 2 %. Jiné
    písmo se počítá jako Arial o 15 % širší. U písma výkresu se sloupec *Podle textu* řídí širším ISOCPEUR; zalamuje se
    podle osifontu, dokud se ISOCPEUR vejde aspoň do okraje buňky. Výkaz bez stylu zůstává u dosavadního odhadu: první
    úpravou vzhledu se proto jeho sloupce zúží na skutečný text.

## Commity

1. Specifikace. 2. Data, převod 214 → 215, styly a odchylky. 3. Kreslení. 4. Příkazy, dotazy, scénář. 5. Okno Vzhled
výkazu. 6. Ukázka a nápověda. 7. Opravy z kontroly rozdílu.
