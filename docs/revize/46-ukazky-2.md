# 46 – Ukázky, 2. část

Rozsah: `packages/core/src/samples/`, soubory `scene-helpers.ts` až `scenes-okna-popisky.ts` – 31 souborů
(samé recepty scén). Cesty jsou od `packages/core/src/`.

Jak jsem část četl: pomůcky a seznam scén (`scene-helpers.ts`, `scenes.ts`) řádek po řádku; recepty scén jsem
prošel na to, čím sahají do modelu, na pevná id a tiché přeskakování kroků, a všechny jsem postavil a vykreslil
dočasným testem (viz část 45).

Obecně: všechny scény této části se postaví a jejich půdorysy i řezy se vykreslí bez chyby. Žádný recept
nezapisuje do modelu jinak než příkazem.

## Nálezy

**46-1 | samples/scene-helpers.ts:18, samples/scenes-mistnosti.ts:42, samples/house.ts (`coverings`) | D | nízký | jisté**
Recepty hledají typy stěn a desek podle názvu (při přejmenování hned spadne test), ale materiály a typy
povrchů zadávají pevným id z knihovny (`mat-cov-tile-grey`, `cov-tiling-300x600`). Dva způsoby vedle sebe;
pevné id je ve skutečnosti stabilnější než název (souvisí s 03-4), jen to není jednotné.
Návrh: sjednotit na id z knihovny, vyvážené jako pojmenované konstanty.

**46-2 | samples/scenes.ts:1–2, samples/types.ts:33–34 | D | nízký | jisté**
Pořadí „od nejnovější“ drží jen ruční vkládání nahoru; pole `date` se k řazení nepoužívá (jen se vypisuje
v dialogu ukázek). Dnes pořadí sedí (ověřeno), ale nic to nehlídá.
Návrh: test „data scén neklesají“ nebo scény řadit podle data při sestavení seznamu.

## Bez nálezů

`scene-helpers.ts` (kromě 46-1), `scenes.ts` (kromě 46-2) a recepty `scenes-3d.ts`, `scenes-desky-d1-d3.ts`,
`scenes-desky.ts`, `scenes-elektro.ts`, `scenes-koty-oken.ts`, `scenes-koty.ts`, `scenes-kresba-2d.ts`,
`scenes-krov*.ts` (10 souborů), `scenes-mistnost-odkaz.ts`, `scenes-mistnosti.ts`, `scenes-napojeni.ts`,
`scenes-nastaveni-kot.ts`, `scenes-nastroj-3d.ts`, `scenes-okna-oblouk.ts`, `scenes-okna-otevirani.ts`,
`scenes-okna-popisky.ts`.
