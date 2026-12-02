# 22 – Trámy (jádro)

Rozsah: `packages/core/src/beam/` – 40 souborů (z toho 12 testů, 2 migrace jsou v části 03).
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data (`types.ts`), navázaný přepočet umístění (`follow.ts`, `place.ts`), dotazy a kresbu
(`draw.ts`, `section-tags.ts`) řádek po řádku; geometrii trámu, zakončení a pásků (`geometry.ts`, `end-cut.ts`,
`brace.ts`, `roof-cut.ts`, `members.ts`, `auto-join.ts`, `profile.ts`, `section*.ts`, `positions.ts`, `tags.ts`,
`dim-points.ts`) na stavbu, mezipaměti, výjimky a pevné hodnoty grafiky.

Obecně: trám je prvek s osou ve 3D (dva body), typem průřezu, rolí (krokev, vaznice…) a volitelným zakončením
k jinému prvku nebo střeše a umístěním (na stěně, pod střechou, pásek mezi sloupkem a vaznicí). Umístění je
uložený odkaz a po změně hostitele se trám přepočítá; chybí-li hostitel, vazba se jen uvolní. Číslování
pozic má mezipaměť s kontrolou vstupů (`positions.ts:80`).

## Nálezy

**22-1 | beam/draw.ts:160, beam/section-tags.ts:33 | B | nízký | jisté**
Značky trámů mají typ čáry zapsaný pevně (`lineType: 'solid'`) místo hodnoty z funkce grafiky nebo z tabulky
použití čar (`LINE_USE`), kterou používají ostatní generátory (základ 11 a katalog typů čar).
Návrh: `lineType: g.lineType`, nebo položka v `LINE_USE`.

**22-2 | beam/queries.ts:15–16 (`beamTypeUsage`) + commands/beam/types.ts (`beamType.delete`) | A | nízký | jisté**
Použití typu trámu se počítá jen podle existujících trámů. Nastavení krovu ale na typy trámů odkazuje i u částí,
které jsou právě vypnuté (typ vaznice, kleštin, sloupků). Takový typ jde smazat a nastavení krovu pak míří
na neexistující typ; po zapnutí té části vzniknou trámy bez typu. Stejný vzorec jako 11-1 a 19-4.
Návrh: do použití započítat nastavení krovů (a výchozí typy podle role, `DEFAULT_BEAM_TYPE`).

## Bez nálezů

`types.ts`, `queries.ts` (kromě 22-2), `library.ts`, `library-steel.ts`, `project.ts`, `vec3.ts`, `csn.ts`,
`storey-check.ts`, `follow.ts`, `place.ts`, `members.ts`, `brace.ts`, `geometry.ts`, `end-cut.ts`, `roof-cut.ts`,
`auto-join.ts`, `profile.ts`, `positions.ts`, `tags.ts`, `pick.ts`, `dim-points.ts`, `section.ts`,
`section-points.ts`, `draw.ts` a `section-tags.ts` (kromě 22-1). Barvy a pera bere kresba z funkce grafiky.
