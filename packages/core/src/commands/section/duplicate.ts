// Duplikovat řez / pohled (připomínka uživatele 2026-12-13, vzor Revit Duplicate View): kopie se stejnou
// čárou a nastavením (styl, místní úpravy, hloubka, rozsah, měřítko) pod názvem „<název> (2)“ a s dalším
// volným označením, aby se značky v půdorysu nepletly. Anotace řezu (kóty, popisky) se nekopírují – jako
// Duplicate bez Detailing. Model (prvky) se nemění.
import type { Id } from '../../ids/index.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { nextMarkFor } from '../../section/marks.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { putSection, sectionOf } from './section.ts';

/** Název kopie: „Řez A (2)“, „Řez A (3)“… (číslo za názvem zdroje se nezdvojí, jako view.save). */
export const copyName = (taken: readonly string[], name: string): string =>
  uniqueName(taken, name.replace(/ \(\d+\)$/, ''));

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
    const mark = nextMarkFor(model, src.kind, src.purpose);
    const name =
      p.name?.trim() ||
      copyName(
        all.map((s) => s.name),
        src.name,
      );
    // Kopie automatického pohledu je obyčejný pohled: neposouvá se s domem na stranu podle své značky.
    const { auto: _auto, ...own } = src;
    const copy = { ...own, id: ctx.newId(), name, mark };
    return { model: putSection(model, copy), created: [copy.id] };
  },
});
