// Řez A / Řez B ve 3D okně jedním příkazem (stejný výsledek jako volba v rozbalovači Řez v liště 3D okna):
// rovina 3D řezu z čáry řezu projektu (view-3d/cut-section.ts).
import type { Id } from '../../ids/index.ts';
import { sectionCutPlane3d } from '../../section/frame.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { putView3d, view3dOf } from './view-3d.ts';

export const view3dCutBySection = defineCommand<{ viewId: Id; sectionId: Id }>({
  name: 'view3d.cutBySection',
  label: 'Řez ve 3D podle řezu',
  description:
    'Ořízne 3D pohled rovinou řezu projektu (Řez A, Řez B…; section.list → cutPlane3d): rovina prvního ' +
    'úseku čáry řezu, zůstane část ve směru pohledu řezu. Pohled (fasáda) nejde – nic neřeže. Rovinu pak ' +
    'jde posouvat jako ruční (view3d.setCutPlane), vypnout plane = null.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, sectionId: S.id }, ['viewId', 'sectionId']),
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    if (s.kind !== 'section') fail('invalid', `${s.name} je pohled (fasáda) – rovinou nic neřeže`);
    const v = view3dOf(model, p.viewId);
    return { model: putView3d(model, { ...v, cutPlane: sectionCutPlane3d(s) }) };
  },
});
