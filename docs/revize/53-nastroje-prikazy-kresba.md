# 53 – Sandbox: nástroje příkazů úprav a 2D kresby

Rozsah: `apps/sandbox/src/interaction/tools/commands/` (10 souborů) a `tools/draft/` (6 souborů).
Cesty jsou od `apps/sandbox/src/interaction/tools/`.

Jak jsem část četl: společný základ příkazů zadávaných body (`commands/base.ts`), Pole, Vložit, Změnit velikost
a stroj 2D kresby (`draft/draft-engine.ts`) řádek po řádku; ostatní na volané příkazy a náhledy.

Obecně: všechny nástroje úprav stojí na jedné třídě „příkaz zadaný body“ (kroky s nápovědou, přichycení,
polární sledování, napsané číslo), takže se chovají stejně. Každý končí jedním příkazem registru. 2D kresba
sbírá body řetězu u sebe a příkaz `draft.create` pošle až při dokončení – krok zpět v rozdělaném řetězu
(Backspace) proto nesahá na historii modelu, na rozdíl od řetězu stěn (50-3).

## Nálezy

**53-1 | commands/array-tool.ts:74–90, commands/scale-tool.ts:38, commands/transform-tools.ts:92, select/drag-modes.ts:121 | B | nízký | jisté**
Pro stejné úpravy existují dvě cesty: starší příkazy jen pro stěny (`wall.copy` s otočením, `wall.scale`,
`wall.move`, `opening.mirror`) a novější společná služba pro všechny druhy (`selection.move`,
`selection.copyArray`, `selection.transform`). Nástroje mezi nimi přepínají podle toho, co je vybráno, a proto
radiální pole a změna velikosti umí jen stěny (nástroj to hlásí) a tažení stěny ve smíšeném výběru posune
jen stěny. Každá nová pravidla (zámky, skupiny, kóty) se musí hlídat na obou cestách.
Návrh: radiální pole a měřítko doplnit do společné služby a příkazy `wall.*` nechat jen jako tenký obal nad ní.

**53-2 | commands/move-copy-tools.ts:49, commands/transform-tools.ts:74, commands/array-tool.ts:99, commands/paste-tool.ts:41, draft/draft-tool.ts:54 | C | střední | jisté**
Stejné jako 51-1: náhled se počítá celým příkazem při každém překreslení. U Pole je to nejdražší (příkaz
vytvoří všechny kopie a u každé proběhnou následné úpravy). Řešení společné s 51-1.

## Bez nálezů

`commands/base.ts`, `commands/demolish-tool.ts`, `commands/edit-tools.ts`, `commands/extend-trim-tool.ts`,
`commands/polar.ts`, `commands/scale-tool.ts`; `draft/draft-engine.ts`, `draft/draft-hint.ts`,
`draft/draft-kinds.ts`, `draft/draft-shapes.ts`, `draft/draft-tool.ts`, `draft/edge-dirs.ts`.
Vložení ze schránky je nález 50-1.
