// Příkazy Rozdělit, Spojit, Rozložit a Kopírovat vlastnosti 2D kresby (ED1; AutoCAD BREAK, JOIN, EXPLODE,
// MATCHPROP). Jeden krok Zpět; kóty na změněné položky se smažou jako po oříznutí (prune.ts).
import { breakShape } from '../../drafting/ops/break.ts';
import { explodeOrFail, joinShapes } from '../../drafting/ops/join.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { splitHidden } from '../../view/set-hidden.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { dropDrafts, editableDraft, replaceDraft, sameOwner } from './ops-shared.ts';
import { putDraft } from './shared.ts';

const IDS = { type: 'array', items: S.id, minItems: 1 } as const;

export const draftBreak = defineCommand<{ id: Id; at: Vec2; at2?: Vec2 }>({
  name: 'draft.break',
  label: 'Rozdělit 2D kresbu',
  description:
    'Rozdělí položku 2D kresby (AutoCAD BREAK): at = bod → čára, oblouk, otevřená křivka se rozdělí na dvě ' +
    'položky, uzavřená křivka se v bodě otevře; at + at2 = vyřízne kus mezi body (kružnice → oblouk, ' +
    'vyřízne se kus od at do at2 proti směru hodin). Vrací id nových položek.',
  group: 'Kresba 2D',
  params: S.object({ id: S.id, at: S.point, at2: S.point }, ['id', 'at']),
  run(model, p, ctx) {
    const d = editableDraft(model, p.id);
    const out = replaceDraft(model, d, breakShape(d.shape, p.at, p.at2), ctx);
    return { ...out, model: (out.created ?? []).reduce((m, id) => splitHidden(m, d.id, id), out.model) };
  },
});

export const draftJoin = defineCommand<{ ids: Id[] }>({
  name: 'draft.join',
  label: 'Spojit 2D kresbu',
  description:
    'Spojí čáry, oblouky a otevřené křivky, jejichž konce na sebe navazují (do 0,1 mm), do jedné křivky ' +
    '(AutoCAD JOIN); když se konce sejdou, je uzavřená. Souosé navazující úsečky se sloučí do jedné. ' +
    'Výsledek dostane id a vlastnosti první položky řetězu, ostatní spojené zmizí.',
  group: 'Kresba 2D',
  params: S.object({ ids: IDS }, ['ids']),
  run(model, p) {
    const items = p.ids.map((id) => editableDraft(model, id));
    sameOwner(items);
    const groups = joinShapes(items.map((d) => d.shape));
    if (!groups.length) fail('invalid', 'Žádné položky na sebe nenavazují (konce do 0,1 mm)');
    let m = model;
    for (const g of groups) {
      const [first, ...rest] = g.items.map((i) => items[i] as DraftItem);
      m = putDraft(m, { ...(first as DraftItem), shape: g.shape });
      m = dropDrafts(
        m,
        rest.map((d) => d.id),
      );
    }
    return { model: dropDrafts(m, []) };
  },
});

export const draftExplode = defineCommand<{ ids: Id[] }>({
  name: 'draft.explode',
  label: 'Rozložit 2D kresbu',
  description:
    'Rozloží položky 2D kresby (AutoCAD EXPLODE): křivka a obdélník → úsečky a oblouky, šrafa → obrys ' +
    'a ostrůvky jako uzavřené křivky (šrafa zmizí). Vlastnosti z originálu. Vrací id nových položek.',
  group: 'Kresba 2D',
  params: S.object({ ids: IDS }, ['ids']),
  run(model, p, ctx) {
    let m = model;
    const created: Id[] = [];
    for (const id of p.ids) {
      const r = replaceDraft(m, editableDraft(m, id), explodeOrFail(m.drafts[id]?.shape as DraftShape), ctx);
      m = r.model;
      created.push(...r.created);
    }
    return { model: m, created };
  },
});

/** Vlastnosti tvaru, které se přenášejí mezi stejnými druhy (šrafa; text a popiska). */
function matchedShape(from: DraftShape, to: DraftShape): DraftShape {
  if (from.kind === 'hatch' && to.kind === 'hatch') {
    const { hatchId, hatchPen, fillColor, outline } = from;
    return { ...to, hatchId, hatchPen, fillColor, outline };
  }
  if ((from.kind === 'text' || from.kind === 'label') && (to.kind === 'text' || to.kind === 'label')) {
    const { height, font, bold, italic } = from;
    return { ...to, height, font, bold, italic } as DraftShape;
  }
  return to;
}

export const draftMatchProps = defineCommand<{ from: Id; ids: Id[] }>({
  name: 'draft.matchProps',
  label: 'Kopírovat vlastnosti 2D kresby',
  description:
    'Kopíruje vlastnosti z položky from na položky ids (AutoCAD MATCHPROP, Archicad pipeta): pero, typ ' +
    'čáry, barva, skupina anotací, role čáry v bloku; mezi šrafami i šrafa, pero šrafy, výplň a obrys; mezi texty a ' +
    'popiskami výška a písmo.',
  group: 'Kresba 2D',
  params: S.object({ from: S.id, ids: IDS }, ['from', 'ids']),
  run(model, p) {
    const src = model.drafts[p.from] ?? fail('not-found', `Položka 2D kresby ${p.from} neexistuje`);
    const { pen, lineType, color, annotationLayerId } = src;
    return {
      model: p.ids.reduce((m, id) => {
        const d = editableDraft(m, id);
        sameOwner([src, d]);
        const shape = matchedShape(src.shape, d.shape);
        // Role čáry v bloku (ED2) jde s ostatními vlastnostmi; bez role u vzoru se role cíle zruší.
        const { role: _old, ...rest } = d;
        void _old;
        const role = src.role ? { role: src.role } : {};
        return putDraft(m, { ...rest, pen, lineType, color, annotationLayerId, shape, ...role });
      }, model),
    };
  },
});

export const DRAFT_OPS_SPLIT = [draftBreak, draftJoin, draftExplode, draftMatchProps];
