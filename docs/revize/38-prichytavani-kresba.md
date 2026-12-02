# 38 – Přichytávání, kouzelná hůlka, 2D kresba

Rozsah: `packages/core/src/snap/` (18), `region/` (1), `drafting/` (11), `commands/draft/` (5) – 35 souborů
(z toho 7 testů, 1 migrace je v části 03). Cesty jsou od `packages/core/src/`.

Jak jsem část četl: výběr kandidátů přichycení (`snap/resolve.ts`, `candidates.ts`), data a příkazy 2D kresby
řádek po řádku; úhlové přichytávání, tracker, přichytávání k obrysům, kresbě a odkazu (`angle.ts`, `tracker.ts`,
`outline-snap.ts`, `draft-snap.ts`, `trace-snap.ts`, `arc-snap.ts`, `face-snap.ts`), ořez 2D čar
(`drafting/trim.ts`) a hledání oblasti (`region/wand.ts`) na stavbu.

Obecně: přichytávání je jedna služba pro všechny nástroje (základ 20) – jádro dostane geometrii a bod a vrátí
bod, druh, popisek a počet kandidátů (pro střídání klávesou). Pořadí druhů bere z tabulky průřezových pravidel.
2D kresba nejsou BIM prvky (základ 22): vlastní záznam `drafts`, patří podlaží nebo řezu a skupině anotací,
tloušťka je číslo pera, typ čáry z knihovny. Zamčenou kresbu příkazy nemění ani nemažou a po smazání se
uklidí kóty, které na ní visely.

## Nálezy

**38-1 | snap/candidates.ts:81–95 (`intersections`) | C | střední | jisté**
Při každém pohybu myši se počítají průsečíky lící každé stěny podlaží s každou jinou stěnou (čtyři kombinace
lící na dvojici) a teprve potom se zahodí ty, které nejsou u kurzoru. Práce roste s druhou mocninou počtu
stěn: 150 stěn je asi 45 000 výpočtů průsečíku na jeden pohyb myši, 500 stěn půl milionu.
Návrh: nejdřív vybrat stěny, jejichž líc prochází v toleranci od kurzoru (to už `wallCandidates` počítá),
a průsečíky hledat jen mezi nimi.

**38-2 | commands/draft/draft.ts (`draft.create`, `draft.update` – `color`, `fillColor`) | A | nízký | jisté**
Barva 2D čáry a výplně šrafy je ve schématu jen „řetězec“ – stejný nález jako u materiálů (13-2): neplatná
hodnota se uloží a plátno ji tiše ignoruje. Návrh: společná kontrola barvy `#rrggbb` pro všechny příkazy.

## Bez nálezů

`snap/types.ts`, `resolve.ts`, `candidates.ts` (kromě 38-1), `angle.ts`, `tracker.ts`, `rect-tracker.ts`,
`face-snap.ts`, `arc-snap.ts`, `outline-snap.ts`, `draft-snap.ts`, `trace-snap.ts`; `region/wand.ts`;
`drafting/types.ts`, `path.ts`, `transform.ts`, `trim.ts`, `pick.ts`, `draw.ts`, `dim-points.ts`,
`section-snap.ts`; `commands/draft/draft.ts` (kromě 38-2), `shared.ts`, `extend-trim.ts`, `dim-value.ts`,
`prune.ts`.
