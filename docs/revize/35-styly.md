# 35 – Styly zobrazení (funkce grafiky, pravidla, balíček zobrazení)

Rozsah: `packages/core/src/style/` – 35 souborů (z toho 10 testů, 11 migrací balíčku je v části 03).
Cesty jsou od `packages/core/src/`.

Obecně: jádro odpovídá základům 11, 27, 30–32. `resolveGraphics` (style/graphics.ts:71–87) skládá vzhled prvku
v pevném pořadí pater – výchozí grafika, kategorie, styl, pravidla kombinace, filtr fází, vzdálená oblast,
úprava pohledu, přepis prvku, přepis prvku v pohledu – a ke každé vlastnosti vrací „proč“ (patro a zdroj).
Pravidla jsou data (podmínka + efekt), styly, vrstvy a kombinace jsou data projektu, tloušťka čáry je číslo
pera a tabulka pero × měřítko je v nastavení. Balíček zobrazení má schéma, verzi, migrace a kontrolu odkazů;
pravidlo s neznámou vlastností se při importu vypne s upozorněním, import model nemění.

## Nálezy

**35-1 | style/package-merge.ts:59–106 (`mergeDisplay`, režim `replace`) + style/package-schema.ts | A | střední | jisté**
Potvrzení a upřesnění nálezu 03-2. Import balíčku v režimu „nahradit“ přepíše celou tabulku per, výchozí
grafiku, grafiku kategorií a velikosti na papíře hodnotami z balíčku. Balíček uložený starší verzí programu
tyto části nemá úplné (velikosti výškových kót a elektro značek, grafika střech a trámů se přidávaly migrací
projektu, ne balíčku), takže ho kontrola schématu odmítne jako neplatný – starší balíčky nejdou načíst vůbec,
ačkoli číslo verze balíčku sedí. Návrh: jak v 03-2 (každá změna `display` = krok migrace balíčku); navíc při
importu chybějící klíče doplnit z aktuálního nastavení místo odmítnutí.

**35-2 | style/package-merge.ts:25–38 (`planIds`, režim `keep-both`) | A | nízký | jisté**
Při shodě názvů v režimu „ponechat obojí“ dostane dovezená položka název „… (2)“. Druhý import téhož balíčku
vytvoří další položku se stejným názvem „… (2)“ – v projektu jsou pak dva styly (vrstvy, pravidla) stejného
jména a příští import v režimu „nahradit“ podle názvu nahradí jen první nalezený.
Návrh: hledat první volné číslo, ne pevnou dvojku.

**35-3 | style/graphics.ts:71–87 | C | nízký | jisté**
`resolveGraphics` při každém volání vytvoří objekt efektu, objekt „proč“ a pro každé patro projde všechny
vlastnosti. Volá se z 32 míst pro každý prvek, otvor, kótu a značku při každém překreslení, často vícekrát
pro tentýž prvek (viditelné stěny, kresba, výběr). Většina volajících „proč“ nepotřebuje.
Návrh: rychlá varianta bez „proč“ a mezipaměť výsledku podle (nastavení zobrazení, pohled, prvek) – všechny
tři jsou neměnné objekty.

## Bez nálezů

`types.ts`, `graphics.ts` (kromě 35-3), `conditions.ts`, `pens.ts`, `parts.ts`, `drawing-font.ts`,
`dimension-settings.ts`, `dimension-schema.ts`, `package.ts`, `package-schema.ts`, `package-merge.ts`
(kromě 35-1, 35-2), `presets/create.ts`, `presets/defaults.ts`, `presets/layers.ts`, `presets/rules.ts`,
`presets/styles.ts`. Studie, Projekt a Elektro jsou jen předvolby v datech (základ 27).
