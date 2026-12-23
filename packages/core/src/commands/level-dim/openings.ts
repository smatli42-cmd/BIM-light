// Výškové kóty otvorů v řezu a pohledu (ČSN 01 3420): parapet a nadpraží oken a dveří jedním příkazem
// (Revit Spot Elevation, Archicad Level Dimension na oknech). Praporky jsou vázané na otvor; položky kót
// otvorů v katalogu kresby stylu (`dimension.openingLevels`, style.setParts) řídí, co se kreslí
// (Rozhodl Code okna 22, 23).
import type { Id } from '../../ids/index.ts';
import { sectionOpenings } from '../../level-dim/opening.ts';
import type { LevelDimension } from '../../level-dim/types.ts';
import { sectionAnnotationLayer } from '../section/annotation-layer.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';

/** Praporek vedle otvoru: kousek za jeho pravým okrajem (mm na výkrese od osy). */
const SIDE_GAP = 300;

export const levelDimOpenings = defineCommand<{ sectionId: Id; openingIds?: Id[]; side?: 'left' | 'right' }>({
  name: 'levelDim.openings',
  label: 'Okótovat otvory výškově',
  description:
    'V řezu nebo pohledu (sectionId) vloží výškové kóty parapetu a nadpraží otvorů (ČSN 01 3420): ' +
    'openingIds = jen tyto, jinak všechny otvory, které řez protíná nebo jsou v pohledu vidět. Praporky ' +
    'stojí vedle otvoru (side: right / left, výchozí right) a hýbou se s ním. Existující kóty se neopakují.',
  group: 'Řezy a pohledy',
  params: S.object(
    {
      sectionId: S.id,
      openingIds: { type: 'array', items: S.id, minItems: 1 },
      side: S.enumOf(['left', 'right'], 'strana praporků'),
    },
    ['sectionId'],
  ),
  run(model, p, ctx) {
    const s = sectionOf(model, p.sectionId);
    const want = p.openingIds && new Set(p.openingIds);
    const seen = sectionOpenings(model, s).filter((x) => !want || want.has(x.id));
    if (!seen.length) fail('invalid', 'V řezu není vidět žádný ze zadaných otvorů');
    const has = new Set(
      Object.values(model.levelDims)
        .filter((d) => d.sectionId === s.id && d.ref.kind === 'opening')
        .map((d) => (d.ref.kind === 'opening' ? `${d.ref.openingId}:${d.ref.edge}` : '')),
    );
    const sign = p.side === 'left' ? -1 : 1;
    const dims: LevelDimension[] = seen.flatMap(({ id, at }) =>
      (['sill', 'head'] as const)
        .filter((edge) => !has.has(`${id}:${edge}`))
        .map((edge) => ({
          id: ctx.newId(),
          sectionId: s.id,
          ref: { kind: 'opening' as const, openingId: id, edge },
          at: sign * ((at.u1 - at.u0) / 2 + SIDE_GAP),
          // Parapet = horní plocha (praporek nad), nadpraží = spodní plocha (praporek pod), ČSN 01 3420.
          below: edge === 'head',
          absolute: false,
          annotationLayerId: sectionAnnotationLayer(model, s),
          locked: false,
        })),
    );
    const levelDims = { ...model.levelDims, ...Object.fromEntries(dims.map((d) => [d.id, d])) };
    return { model: { ...model, levelDims }, created: dims.map((d) => d.id) };
  },
});
