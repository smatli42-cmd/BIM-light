// Duplikovat řez / pohled (připomínka uživatele 2026-12-13, vzor Revit Duplicate View): kopie se stejnou
// čárou a nastavením (styl, místní úpravy, hloubka, rozsah, měřítko) pod názvem „<název> (2)“ a s dalším
// volným označením, aby se značky v půdorysu nepletly. Anotace řezu (kóty, popisky) se nekopírují – jako
// Duplicate bez Detailing. Model (prvky) se nemění.
import type { Id } from '../../ids/index.ts';
import { uniqueName } from '../../model/unique-name.ts';
import type { Model } from '../../model/types.ts';
import { pieceSections } from '../../piece-drawing/names.ts';
import { nextMarkFor } from '../../section/marks.ts';
import { nextSectionMark, type Section } from '../../section/types.ts';
import { fileBeside } from '../../view-folder/edit.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { putSection, sectionOf } from './section.ts';

/** Název kopie: „Řez A (2)“, „Řez A (3)“… (číslo za názvem zdroje se nezdvojí, jako view.save). */
export const copyName = (taken: readonly string[], name: string): string =>
  uniqueName(taken, name.replace(/ \(\d+\)$/, ''));

/** Označení kopie ve výkresu kusu: řez další písmeno výkresu, pohled stejná strana. */
const pieceMark = (m: Model, s: Section, drawingId: Id): string =>
  s.kind === 'section' ? nextSectionMark(pieceSections(m, drawingId).map((x) => x.mark)) : s.mark;

export const sectionDuplicate = defineCommand<{ sectionId: Id; name?: string }>({
  name: 'section.duplicate',
  label: 'Duplikovat řez',
  description:
    'Kopie řezu nebo pohledu (fasády) se stejnou čárou a nastavením: název „<název> (2)“ (nebo name), další ' +
    'volné označení v řadě účelu. Kóty a popisky řezu se nekopírují. Vrátí id kopie.',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id, name: { type: 'string' } }, ['sectionId']),
  run(model, p, ctx) {
    const src = sectionOf(model, p.sectionId);
    const all = Object.values(model.sections);
    const mark = src.piece
      ? pieceMark(model, src, src.piece.drawingId)
      : nextMarkFor(model, src.kind, src.purpose);
    const name =
      p.name?.trim() ||
      copyName(
        all.map((s) => s.name),
        src.name,
      );
    // Kopie automatického pohledu je obyčejný pohled a kopie detailu podhledu obyčejný řez: neposouvá se s domem na stranu podle své značky.
    const { auto: _auto, ceilingDetail: _detail, ...own } = src;
    // Kopie pohledu výkresu kusu zůstane ve výkresu a název si drží (jinak by ho přepsal název kusu).
    const copy = {
      ...own,
      id: ctx.newId(),
      name,
      mark,
      ...(src.piece && { piece: { ...src.piece, named: true } }),
    };
    return {
      ...fileBeside(putSection(model, copy), { kind: 'section', id: src.id }, copy.id),
      created: [copy.id],
    };
  },
});
