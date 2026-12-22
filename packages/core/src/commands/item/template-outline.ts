// Obrys vytaženého dílu šablony nakreslený v Editoru 2D (PS7): editOutline založí pracovní blok s dnešním obrysem,
// kreslí se do něj příkazy draft.*, applyOutline obrys zkontroluje, uloží do dílu a blok smaže. Blok nikdy
// nezůstane součástí šablony – formát dat se nemění.
import type { Block2D } from '../../block/types.ts';
import type { Id } from '../../ids/index.ts';
import type { CustomTemplate, PartDef } from '../../item-template/custom-types.ts';
import {
  outlineFrame,
  outlineOfPart,
  shapeWithOutline,
  type ExtrusionShape,
} from '../../item-template/edit/outline.ts';
import type { Model } from '../../model/types.ts';
import { contourBox, normalizeContour } from '../../profile/contour.ts';
import { contourFromDrafts } from '../../profile/from-drafts.ts';
import type { Contour } from '../../profile/types.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { removeBlock } from '../block/block.ts';
import { blockOf2D, freeBlockName, putBlock2D } from '../block/shared.ts';
import { drawContour } from '../profile/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { editTemplate, PART_ID } from './template-edit.ts';
import { templateOfModel } from './template.ts';

const MIN = 1;

function outlined(t: CustomTemplate, partId: string): { p: PartDef; shape: ExtrusionShape } {
  const p = t.parts.find((x) => x.id === partId) ?? fail('not-found', `Díl ${partId} v šabloně není`);
  if (p.shape.kind !== 'extrusion')
    return fail(
      'invalid-params',
      `Díl ${p.name} není vytažený obrys – nejdřív itemTemplate.setPart { kind: "extrusion" }`,
    );
  return { p, shape: p.shape };
}

export const itemTemplateEditOutline = defineCommand<{ id: Id; partId: string }>({
  name: 'itemTemplate.editOutline',
  label: 'Kreslit obrys dílu',
  description:
    'Připraví obrys vytaženého dílu vlastní šablony ke kreslení v Editoru 2D: založí pracovní blok (mm, počátek ' +
    'v levém dolním rohu dílu; osa z = půdorys s čelem dole, y = pohled zepředu, x = pohled z boku) s dnešním ' +
    'obrysem. Vrátí id bloku; kresli draft.* s blockId a skonči itemTemplate.applyOutline.',
  group: GROUP,
  params: S.object({ id: S.id, partId: PART_ID }, ['id', 'partId']),
  run(model, { id, partId }, ctx) {
    const t = templateOfModel(model, id);
    const { p } = outlined(t, partId);
    const c = outlineOfPart(t, p, model.profiles);
    const b: Block2D = {
      id: ctx.newId(),
      name: freeBlockName(model, `Obrys dílu ${p.name}`),
      purpose: 'boardOutline',
      units: 'model',
      base: { x: 0, y: 0 },
    };
    const m = putBlock2D(model, b);
    return { model: c ? drawContour(m, b.id, c, ctx) : m, created: [b.id] };
  },
});

/** Obrys z kresby bloku; chyba kresby = hláška s místem. */
function drawnContour(model: Model, blockId: Id): Contour {
  const r = contourFromDrafts(paperDrafts(model, 'block', blockId));
  if (!r.ok) return fail('invalid', r.issues.map((i) => i.message).join('; '));
  if (r.contour.holes?.length)
    fail('invalid', 'Obrys dílu nemůže mít otvor – přidej do šablony díl Výřez (addPart, kind cut)');
  const k = contourBox(r.contour);
  if (k.x1 - k.x0 < MIN || k.y1 - k.y0 < MIN) fail('invalid', 'Obrys dílu musí mít šířku i výšku');
  return r.contour;
}

const same = (a: Contour, b: Contour | null) =>
  b !== null && JSON.stringify(normalizeContour(a)) === JSON.stringify(normalizeContour(b));

export const itemTemplateApplyOutline = defineCommand<{ id: Id; partId: string; blockId: Id }>({
  name: 'itemTemplate.applyOutline',
  label: 'Použít obrys dílu',
  description:
    'Uloží do vytaženého dílu vlastní šablony obrys nakreslený v pracovním bloku z itemTemplate.editOutline a blok ' +
    'smaže. Obrys musí být jeden uzavřený tvar bez křížení a otvorů; u fit „stretch“ se natáhne do rozměru dílu, ' +
    'u „exact“ drží nakreslené míry. Kusy v projektu se přepočítají.',
  group: GROUP,
  params: S.object({ id: S.id, partId: PART_ID, blockId: S.id }, ['id', 'partId', 'blockId']),
  run(model, { id, partId, blockId }) {
    const b = blockOf2D(model, blockId);
    if (b.purpose !== 'boardOutline') fail('invalid-params', `Blok ${b.name} není kresba obrysu`);
    const drawn = drawnContour(model, blockId);
    const clean = removeBlock(model, blockId);
    return editTemplate(clean, id, (t) => {
      const { p, shape } = outlined(t, partId);
      const frame = outlineFrame(t, p, model.profiles);
      // Beze změny kresby zůstane obrys, jak je v datech (vzorce bodů, profil z knihovny).
      if (!frame || same(drawn, outlineOfPart(t, p, model.profiles))) return t;
      const next: PartDef = { ...p, shape: shapeWithOutline(shape, drawn, frame) };
      return { ...t, parts: t.parts.map((x) => (x.id === partId ? next : x)) };
    });
  },
});

export const TEMPLATE_OUTLINE_COMMANDS = [itemTemplateEditOutline, itemTemplateApplyOutline];
