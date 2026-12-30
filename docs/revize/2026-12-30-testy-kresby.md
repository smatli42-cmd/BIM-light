# Testy kót, 2D kresby, výkresů a kopií (30. 12. 2026)

Do výpočtů se postupně vložilo 254 schválných chyb a sledovalo se, jestli je pozná test ve své oblasti. Kde ne a chyba
by dala špatné číslo, přibyl většinou test. Našly se přitom čtyři skutečné chyby programu, všechny jsou opravené.

## Opravené chyby

| Co bylo špatně | Příklad | Teď |
|---|---|---|
| Plocha přesně na půlce setiny se v razítku místnosti zaokrouhlila jinak než ve výkazu | 16,27 × 16,28 m² | všude stejně, polovina nahoru |
| Kóta ke stěně, která se později natočila, ukazovala vzdálenost uprostřed stěny | čára 3 461, číslo 3 225 | číslo je délka nakreslené čáry |
| Vodorovná nebo svislá kóta 2D kresby po otočení o jiný úhel než 90° | čára 3 000, číslo 2 598 | směr měření se otočí s kresbou |
| Dělení ploch místnosti: díl u šikmé čáry po dalším rozdělení zmizel a soused převzal jeho m² i materiál | 63 z 1 034 náhodných dělení | díly se rozdělí beze zbytku |

Navíc: plocha šrafy s oblouky se počítá přesně (dřív z lomené čáry, u kruhu o 0,05 % méně). Uložené projekty se
nemění, dělení ploch se po otevření přečte správně, pokud v něm díl ještě je zapsaný.

## Co testy poznaly

| Oblast | Vloženo | Poznaly | Neprošlo |
|---|---|---|---|
| Kóty a řady kót | 34 | 23 | 11 |
| Výškové kóty | 16 | 16 | 0 |
| Popisky a odkazové čáry | 18 | 9 | 9 |
| Výpis dílců nábytku | 22 | 17 | 5 |
| 2D kresba a šrafy | 26 | 13 | 13 |
| Mřížky, pole, dělení ploch | 18 | 8 | 10 |
| Přichytávání | 14 | 12 | 2 |
| Výkresy | 30 | 18 | 12 |
| Kopírování a zrcadlení | 28 | 16 | 12 |
| Elektro | 12 | 7 | 5 |
| Zařizovací předměty | 14 | 6 | 8 |
| Zateplené ostění | 22 | 14 | 8 |

Čísla jsou stav před doplněním testů. Část „neprošlých“ poznají testy v jiné složce (výpis zařizovacích předmětů, hloubka
dna u trouby) nebo na výsledku nic nemění.

Nové testy hlídají zákony, ne jednotlivá čísla: oříznutí a rozdělení neztratí délku, odsazená čára je všude stejně daleko,
zaoblení je tečné, díly plochy dají celek, řetěz kót dá celkovou délku, každá deska je ve výpisu dílců právě jednou.

## Rozhodl Code (k potvrzení)

1. Otočená vodorovná nebo svislá kóta 2D se změní na šikmou (zarovnanou). Když její body neležely ve směru měření,
   odpojí se od kresby a drží své číslo (AutoCAD otočí směr měření, náš formát ho nemá kam uložit).
2. Několik šikmých čar těsně u sebe: kde by se dva díly nedaly rozlišit, program čáru odmítne a řekne proč
   (několik případů z tisíce). Úplné řešení by potřebovalo změnu formátu dat.

## Co zůstalo zapsané

- **Jen poloha nebo vzhled, bez testu:** odkazová čára popisky (`label/leader.ts`), poloměr nové obloukové kóty
  (`commands/dimension/create.ts:155`), rozložení karet a volba formátu výkresu (`sheet/fit-format.ts`,
  `sheet/schedule-paging.ts`, `sheet/layout.ts:64`), hrany vrstev ostění ve 3D (`reveal/solid.ts`), maska zlomů
  v řezu (`reveal/section.ts:46`).
- **Bez testu, chyba by vadila víc** (doplněno 31. 12., viz `2026-12-31-testy-vystupu.md`)**:** přečíslování kót po zrušení soustředného oblouku (`dimension/outline-remap.ts:47`),
  výška přístroje v desce stolu, když je nad deskou (`electro/legend-rows.ts:61`), volný prostor před předmětem
  (`fixture/check.ts:187`), počátek spár po otočení místnosti (`transform/turn-origins.ts`), výška kopie střechy se
  zrcadlením na jiné podlaží (`transform/shapers-build.ts:176`).
- **Plocha místnosti s obloukem** se počítá z lomené čáry: u 46,76 m² rozdíl asi 0,003 m². Neměnilo se.
- **Panely desky a otvoru** ještě zaokrouhlují samy (`toFixed(2)`), na výkres ani do výkazu to nejde.
