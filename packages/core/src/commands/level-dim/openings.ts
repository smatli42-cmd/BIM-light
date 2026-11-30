// Výškové kóty otvorů v řezu a pohledu (ČSN 01 3420): parapet a nadpraží oken a dveří jedním příkazem
// (Revit Spot Elevation, Archicad Level Dimension na oknech). Praporky jsou vázané na otvor; položky kót
// otvorů ve stylu (`style.setOpeningDims`) řídí, co se kreslí (Rozhodl Code okna 20, 21).
import type { Id } from '../../ids/index.ts';
import { OPENING_DIM_LABELS, type OpeningDimOptions } from '../../dimension/opening-text.ts';
import { sectionOpenings } from '../../level-dim/opening.ts';
import type { LevelDimension } from '../../level-dim/types.ts';
import { setDisplay } from '../../model/update.ts';
import { SECTION_LAYER } from '../../style/presets/defaults.ts';
import { styleOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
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
          annotationLayerId: SECTION_LAYER.id,
          locked: false,
        })),
    );
    const levelDims = { ...model.levelDims, ...Object.fromEntries(dims.map((d) => [d.id, d])) };
    return { model: { ...model, levelDims }, created: dims.map((d) => d.id) };
  },
});

type Items = { [K in keyof OpeningDimOptions]?: boolean | null };
const ITEM: JsonSchema = { oneOf: [{ type: 'boolean' }, { type: 'null' }] };

export const styleSetOpeningDims = defineCommand<{ styleId: Id } & Items>({
  name: 'style.setOpeningDims',
  label: 'Kóty otvorů ve stylu',
  description:
    'Co se u kót oken a dveří ukazuje v pohledech se stylem (ČSN 01 3420): height = výška otvoru pod ' +
    'kótovací čarou, sill = parapet „P 900“, passage = průchod dveří, levels = výškové kóty parapetu a ' +
    'nadpraží v řezech a pohledech. null = výchozí (Studie jen výška, Projekt vše).',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      height: { ...ITEM, description: 'výška pod čarou' },
      sill: { ...ITEM, description: 'parapet' },
      passage: { ...ITEM, description: 'průchod dveří' },
      levels: { ...ITEM, description: 'výškové kóty otvorů v řezu' },
    },
    ['styleId'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    const keys = Object.keys(OPENING_DIM_LABELS) as (keyof OpeningDimOptions)[];
    const touched = new Set(keys.filter((k) => p[k] !== undefined).map((k) => OPENING_DIM_LABELS[k]));
    const set = keys.flatMap((k) =>
      typeof p[k] === 'boolean' ? [[OPENING_DIM_LABELS[k], p[k]] as const] : [],
    );
    const labels = {
      ...Object.fromEntries(Object.entries(style.labels).filter(([k]) => !touched.has(k as never))),
      ...Object.fromEntries(set),
    };
    const d = model.display;
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: { ...style, labels } } }) };
  },
});
