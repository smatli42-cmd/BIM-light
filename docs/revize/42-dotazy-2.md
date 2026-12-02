# 42 – Dotazy (jen čtení), 2. část

Rozsah: `packages/core/src/queries/`, soubory `line-types.ts` až `windows.ts` – 28 souborů.
Postup čtení stejný jako v části 41. Cesty jsou od `packages/core/src/`.

## Nálezy

**42-1 | queries/railings.ts (`railingType.list`), queries/schedules.ts (`schedule.fields`), queries/wall-types.ts (`wallType.library`) | D | nízký | jisté**
Ze 150 dotazů jen tyto tři nemají v testech jádra žádné volání (hledáno podle jména dotazu ve všech testech).
Ostatních 147 je voláno aspoň v jednom scénáři AI nebo testu prvku.
Návrh: doplnit po jednom volání do příslušného scénáře (`scenario-railing`, `scenario-types`).

**42-2 | queries/project.ts (`project.info`) | D | nízký | jisté**
Přehled projektu, kterým má AI podle popisu začínat, vrací počty jen stěn a kót a z typů jen typy stěn.
O deskách, střechách, schodištích, místnostech nebo řezech se AI z prvního dotazu nedozví, že v projektu jsou.
Návrh: počty všech druhů prvků a seznam dotazů `*.list`, kterými pokračovat.

## Bez nálezů

`line-types.ts`, `materials.ts`, `move-copy.ts`, `openings.ts`, `outline-dims.ts`, `priorities.ts`,
`project.ts` (kromě 42-2), `railings.ts`, `roof-frames.ts`, `roof-overhang.ts`, `roofs.ts`, `room-leaders.ts`,
`rooms.ts`, `schedules.ts`, `section-grips.ts`, `sections.ts`, `slab-roof.ts`, `slabs.ts`, `stairs.ts`,
`storeys.ts`, `style-dimension.ts`, `style-parts.ts`, `tags.ts`, `temporary.ts`, `trace.ts`, `views-3d.ts`,
`views.ts`, `wall-joins.ts`, `wall-properties.ts`, `wall-roof.ts`, `wall-same.ts`, `wall-top.ts`,
`wall-types.ts`, `walls.ts`, `windows.ts`.
