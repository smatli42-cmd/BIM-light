# 03 – Migrace po prvcích

Rozsah: všech 72 kroků migrace projektu (verze 1 → 73) – soubory `migrate-v*.ts` ve složkách prvků a migrace
uložené v `*/project.ts`, `*/library.ts` a `schedule/cut-list.ts`; k tomu 11 kroků balíčku zobrazení.
Cesty jsou od `packages/core/src/`.

Pojmy: **migrace** = převod dat starší verze souboru na novější tvar. **Balíček zobrazení** = nastavení stylů,
vrstev a per jako samostatný JSON s vlastním číslem verze (základ 31).

Obecně: kroky jsou krátké, většinou jen doplní chybějící pole výchozí hodnotou a nepřepisují, co v datech už je.
Nový projekt se skládá stejnými funkcemi `with…` jako migrace, takže nový a převedený projekt mají stejný tvar.
Výjimka v kroku skončí srozumitelnou chybou a soubor se nepřepíše (ověřeno v části 02).

## Nálezy

**03-1 | testy migrací (např. opening/migrate-v6.test.ts:10–17, persistence/project-archive.test.ts:71) | D | střední | jisté**
„Starý soubor“ v testech vzniká z dnešního modelu: uloží se dnešní projekt, odebere se z něj nové pole a přepíše
se číslo verze. V repu není žádný skutečný soubor uložený starší verzí programu. Testy tak ověřují, že kroky
nerozbijí dnešní tvar dat, ale ne že skutečný soubor z verze 6 nebo 40 projde celou řadou až na 73.
Návrh: založit složku vzorových souborů – od teď při každé změně schématu uložit ukázku `dum` v dané verzi
a testem hlídat, že se každý vzorový soubor otevře a projde kontrolou tvaru (02-1).

**03-2 | persistence/migrations.ts + style/package.ts:40–52 | B | střední | jisté**
Nastavení zobrazení mění i migrace projektu, které číslo verze balíčku zobrazení nezvedají: 30 → 31 (šrafa
desek), 31 → 32 (skupina Řezy, vzdálená oblast), 32 → 33 a 34 → 35 (velikosti výškových kót, skupina),
36 → 37 (sada Elektro), 41 → 42 (grafika střech), 45 → 46, 46 → 47 (vrstva Krov), 50 → 51 (šrafy oceli).
Řada migrací balíčku (`DISPLAY_MIGRATIONS`) tyto změny nemá. Balíček zobrazení vyexportovaný ze staršího projektu
se po importu (`display.import`) převede jen jedenácti kroky balíčku a tyto části mu budou chybět.
Návrh: každou změnu `display` dělat krokem balíčku se zvednutím `DISPLAY_SCHEMA_VERSION` a migrace projektu ať
jen zavolá migraci balíčku. Dopad na import ověřím v části 35 (styly).

**03-3 | např. schedule/migrate-v13.ts:11, slab/migrate-v16.ts:11–16, electro/migrate-v37.ts:9–15, composition/migrate-v15.ts:8, level-dim/migrate-v34.ts:17 | A | střední | jisté**
Staré kroky volají dnešní knihovny a pomocné funkce (`defaultSchedules()`, `SLAB_TYPE_LIBRARY`,
`electroLibraryTypes()`, `ensureCompositions`, `withLevelLayer`, `newView3d`…). Krok 13 → 14 tedy nevloží
výkazy z doby verze 14, ale dnešní; krok 37 → 38 nahradí typy elektro dnešní podobou knihovny. Dnes to vychází
(pozdější kroky se ptají „už to tam je?“), ale každá budoucí změna knihovny nebo pomocné funkce potichu změní
výsledek starých migrací a testy to nepoznají (viz 03-1). Návrh: pravidlo „migrace používá jen hodnoty
zapsané přímo v souboru migrace“; stávající kroky zajistit vzorovými soubory z 03-1.

**03-4 | slab-roof/library.ts:29, roof-overhang/library.ts:20 | A | nízký | jisté**
Kroky 62 → 63 (typ Strop podkroví) a 64 → 65 (přesah střech) hledají materiály podle názvu („Sádrokarton“,
„Parozábrana“, „Dřevo“…). Když uživatel materiál přejmenoval nebo smazal, krok se tiše přeskočí: převedený
projekt nemá typ stropu a typy střech nemají přesah, bez hlášky. Stejně je to u nového projektu (jen tam názvy
vždy sedí). Návrh: hledat podle původu v knihovně (`source.itemId`) a chybějící materiál z knihovny doplnit.

**03-5 | persistence/migrations.ts:2–65 | D | nízký | jisté**
Migrace nemají jednotné umístění ani názvy: 17 kroků je v souborech `project.ts`, `library.ts` a `cut-list.ts`
mezi běžným kódem a soubory ve `style/` se jmenují podle verze balíčku, ne projektu (`style/migrate-v8.ts`
obsahuje krok projektu 24 → 25, `style/migrate-v3.ts` krok 10 → 11). Najít krok pro danou verzi jde jen přes
seznam. Návrh: u nových kroků vždy `migrate-v<verze projektu>.ts`; staré nepřesouvat.

**03-6 | junction/migrate-v49.ts, window/migrate-v51.ts, dormer/project.ts (61 → 62), drafting/migrate-v63.ts, roof-overhang/library.ts (64 → 65) | D | nízký | podezření**
K těmto pěti krokům jsem nenašel test, který by je jmenoval nebo načítal data dané verze (hledáno podle názvu
funkce a čísla verze v testech). Kroky 28 → 29 a 29 → 30 jsou prázdné a test nepotřebují.
Návrh: doplnit po jednom testu; u 49 → 50 a 51 → 52 jde o data krovu a oken.

## Bez nálezů

Ostatní kroky (1–12, 14, 17–27, 30–48, 50, 52–60, 65–73 mimo výše uvedené): doplňují pole přes `??` nebo
`{ výchozí, ...data }`, takže hodnoty uživatele nepřepíší; id doplněných položek jsou pevná (opakovaný běh dá
stejný výsledek) a export IFC si z nich platné GlobalId odvodí (`packages/ifc/src/guid.ts`). Knihovní materiály
se slučují se stávajícími (`coveringLibraryFor`, `roofLibraryFor`), žádný krok materiály ani prvky nemaže.
