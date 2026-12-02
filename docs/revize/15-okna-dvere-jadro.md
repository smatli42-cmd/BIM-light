# 15 – Okna a dveře: jádro

Rozsah: `packages/core/src/window/` – 37 souborů (z toho 9 testů, 2 migrace jsou v části 03).
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: datový model (`types.ts`), umístění ve stěně (`place.ts`), kresbu v půdorysu
(`plan-draw.ts`), označení (`tags.ts`) a knihovnu řádek po řádku; u kresby řezu, pohledu a 3D těles (`cut.ts`,
`cut-3d.ts`, `solids.ts`, `solid-geom.ts`, `shape.ts`, `sill.ts`, `elevation.ts`, `view-marks.ts`,
`plan-marks.ts`, `hardware*.ts`, `section-proj.ts`, `outline.ts`, `templates.ts`) jsem hledal pevné barvy,
pera a typy čar, výjimky a zacházení s obloukovou stěnou.

Obecně: okno a dveře jsou výplň otvoru (`fill` u otvoru) s odkazem na typ; rozměr dává typ, instance nese jen
stranu otevírání, zrcadlení a označení. Kresba v půdorysu bere pera a barvu čar z funkce grafiky, co je vidět,
řídí části stylu (`partVisible`). Dělení na pole používá společnou mřížku `panel-grid` (základ 18).

## Nálezy

**15-1 | window/solids.ts:18–24, window/types.ts:41–47 (`WindowFrame`), window/templates.ts:154–220 | B | střední | jisté**
Okna a dveře stojí mimo systém materiálů. Rám nese vlastní barvu (`frame.color`) a materiál jen jako text
(`materialName: 'plast'`), ne odkaz na materiál z knihovny; sklo, parapety, zábradlí a kování mají barvy
zapsané pevně v generátoru těles (`FILL_COLORS`, průhlednost skla `GLASS_OPACITY`). To je proti základu 34
(barva je u materiálu), základu 10 (materiál = položka knihovny) a pravidlu „žádné pevné barvy v generátorech“
(základ 11). Důsledky: pravidla grafiky a fáze (bourané žlutě) na barvu rámu a skla ve 3D nedosáhnou, výkaz
materiálů okna nezná a IFC nemá materiál rámu z knihovny.
Návrh: rám, sklo a parapety odkazovat na materiály projektu (sklo už v kategoriích materiálů je) a barvu brát
z funkce grafiky; `FILL_COLORS` nechat jen jako výchozí hodnoty při zakládání materiálů.

**15-2 | window/tags.ts:22–42 (+ window/plan-tags.ts:38) | C | nízký | jisté**
`tagOf(model, o)` pro jedno okno projde všechny otvory modelu a sestaví mapu všech označení. Kresba popisek
ji volá pro každé okno zvlášť, takže popisky stojí počet oken na druhou při každém překreslení.
Návrh: mapu `allTags` držet v mezipaměti podle `model.openings` a `model.windowTypes`.

## Bez nálezů

`types.ts`, `place.ts` (osazení podle líce, jádra nebo středu, oříznuté do tloušťky stěny), `plan-draw.ts`,
`plan-gaps.ts`, `plan-hardware.ts`, `plan-tags.ts`, `plan-marks.ts`, `view-marks.ts`, `describe.ts`, `narrow.ts`,
`preview.ts`, `library.ts`, `hardware.ts`. V prohledaných souborech kresby nejsou pevná pera ani typy čar
a chybějící stěna nebo typ končí prázdnou kresbou, ne výjimkou.
