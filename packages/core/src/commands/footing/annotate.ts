// Popsat základy (návrh základů 3.10, maketa V1): popisy, výškové rámečky, kóty a sklopený řez jedním příkazem. Vše
// jsou běžné popisky a kóty podlaží, takže je jde posunout, změnit i smazat; opakování doplní jen to, co chybí.
import { withLineThrough } from '../../dimension/align.ts';
import {
  isFootingDimension,
  isOutlineRef,
  type Dimension,
  type LinearDimension,
} from '../../dimension/types.ts';
import { DRAFT_DEFAULTS } from '../../drafting/types.ts';
import { planFootingDims, type FootingDimRow } from '../../footing/annotate-dims.ts';
import { plannedFootings, planFootingLabels, type NewFootingLabel } from '../../footing/annotate-labels.ts';
import { stripExtentOf, type FootingSolved } from '../../footing/foundation.ts';
import { footingNotes } from '../../footing/plan-notes.ts';
import type { Id } from '../../ids/index.ts';
import { formatLength } from '../../dimension/format.ts';
import { measureDimension } from '../../dimension/measure.ts';
import { textWidth } from '../../drawing/text-width.ts';
import { levelTextSize } from '../../level-dim/symbol.ts';
import type { Model } from '../../model/types.ts';
import { putDimensions, removeDimensions } from '../../model/update.ts';
import { activeAnnotationLayer } from '../../view/effective.ts';
import type { View } from '../../view/types.ts';
import { buildDimension } from '../dimension/create.ts';
import { draftLayer, ownerTextHeight, putDraft, withTextDefaults } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, putFootings, withFoundationView } from './shared.ts';

const PARTS = ['labels', 'dimensions', 'sections'] as const;
type Part = (typeof PARTS)[number];

interface Params {
  storeyId: Id;
  parts?: Part[];
}

/** Místa sklopeného řezu po délce pasu, v pořadí, jak se zkouší. */
const FOLD_AT = [0.6, 0.4, 0.7, 0.3, 0.5] as const;

function foldPlace(m: Model, s: FootingSolved): number | null {
  const length = stripExtentOf(m, s)?.length ?? 0;
  const height = s.range.top - s.range.bottom;
  const taken = [
    ...s.openings.map(({ opening: o }) => [o.at - o.width / 2, o.at + o.width / 2] as const),
    ...(s.footing.steps ?? []).map((x) => [x.at, x.at] as const),
  ];
  const free = (at: number) =>
    at - height > 0 &&
    at + height < length &&
    taken.every(([a, b]) => b < at - height - 100 || a > at + height + 100);
  return FOLD_AT.map((t) => Math.round((length * t) / 50) * 50).find(free) ?? null;
}

/** Typ pasu bez sklopeného řezu dostane jeden, na nejdelším pasu (ze stejných spodním). */
function addSections(m: Model, list: readonly FootingSolved[], ctx: CommandContext, created: Id[]): Model {
  const strips = list.filter((s) => !s.pad);
  const midY = (s: FootingSolved) => s.axis.start.y + s.axis.end.y;
  const span = (s: FootingSolved) => Math.round(stripExtentOf(m, s)?.length ?? 0);
  return [...new Set(strips.map((s) => s.type))].reduce((model, type) => {
    const own = strips.filter((s) => s.type === type);
    if (own.some((s) => s.footing.foldedSections?.length)) return model;
    const order = [...own].sort((a, b) => span(b) - span(a) || midY(a) - midY(b));
    for (const s of order) {
      const at = foldPlace(m, s);
      if (at === null) continue;
      const id = ctx.newId();
      created.push(id);
      return putFootings(model, [{ ...s.footing, foldedSections: [{ id, at }] }]);
    }
    return model;
  }, m);
}

function putLabel(m: Model, storeyId: Id, l: NewFootingLabel, id: Id): Model {
  const owner = { kind: 'storey', storeyId } as const;
  const shape = withTextDefaults(m, owner, {
    kind: 'label',
    tip: l.tip,
    elbow: l.at,
    text: '',
    height: ownerTextHeight(m, owner),
    link: l.link,
    ...(l.leader === false && { leader: false }),
  });
  const { pen, lineType } = DRAFT_DEFAULTS;
  const layer = draftLayer(m, owner);
  return putDraft(m, {
    id,
    owner,
    shape,
    pen,
    lineType,
    color: null,
    annotationLayerId: layer,
    locked: false,
  });
}

function addLabels(m: Model, view: View, ctx: CommandContext, created: Id[]): Model {
  const list = plannedFootings(m, view.storeyId);
  const notes = footingNotes(list, levelTextSize(m.display.paperSizes) * view.scale);
  return planFootingLabels(m, view.storeyId, view.scale, notes).reduce((model, l) => {
    const id = ctx.newId();
    created.push(id);
    return putLabel(model, view.storeyId, l, id);
  }, m);
}

const pairKey = (refs: LinearDimension['refs'] | FootingDimRow['pairs'][number]): string =>
  refs
    .map((r) => (isOutlineRef(r) ? `${r.ownerId}|${r.edge}` : `${r.wallId}|${r.face}`))
    .sort()
    .join('~');

/** Čísla krátkých kót vedle sebe (150 · 300 · 150) se rozestoupí od té kratší sousední, aby se nekryla. */
function textShifts(m: Model, row: FootingDimRow, scale: number): Map<string, number> {
  const height = m.display.paperSizes.dimensionText;
  const spans = row.pairs.map(([a, b]) =>
    Math.abs(measureDimension(m, buildDimension(m, { kind: 'linear', refs: [a, b] }, '', ''))),
  );
  return new Map(
    row.pairs.flatMap((p, i): [string, number][] => {
      const own = spans[i] ?? 0;
      const over = (textWidth(formatLength(own), height) + 0.5) * scale - own;
      const [prev = Infinity, next = Infinity] = [spans[i - 1], spans[i + 1]];
      return over > 0 && prev !== next ? [[pairKey(p), prev < next ? over : -over]] : [];
    }),
  );
}

/** Chybějící kóty řady; už hotová řada určí polohu čáry i skupinu zarovnání. */
function addRow(
  m: Model,
  row: FootingDimRow,
  base: { layer: Id; storeyId: Id; scale: number },
  ctx: CommandContext,
  created: Id[],
) {
  const all = Object.values(m.dimensions).filter((d): d is LinearDimension => d.kind === 'linear');
  const have = new Map(all.map((d) => [pairKey(d.refs), d]));
  const missing = row.pairs.filter((p) => !have.has(pairKey(p)));
  const near = row.pairs.map((p) => have.get(pairKey(p))).find((d) => !!d);
  const group = near?.alignGroupId ?? (row.pairs.length > 1 ? ctx.newId() : null);
  const shifts = textShifts(m, row, base.scale);
  const made = missing.map(([a, b]): Dimension => {
    const d = buildDimension(m, { kind: 'linear', refs: [a, b] }, ctx.newId(), base.layer);
    const placed = withLineThrough(putDimensions(m, [d]), d, row.point);
    created.push(d.id);
    const textShift = shifts.get(pairKey([a, b]));
    return { ...placed, ...(textShift && { textShift }), alignGroupId: group, generatorId: base.storeyId };
  });
  return made.length ? putDimensions(m, near ? [{ ...near, alignGroupId: group }, ...made] : made) : m;
}

/** Kóty z dřívějška, které už plán nemá (přibyl pas), zmizí; ruční, zamčené a ostatní zůstanou. */
function addDims(m: Model, view: View, ctx: CommandContext, created: Id[]): Model {
  const rows = planFootingDims(m, plannedFootings(m, view.storeyId), view.scale);
  const wanted = new Set(rows.flatMap((r) => r.pairs.map(pairKey)));
  const stale = Object.values(m.dimensions).filter(
    (d) =>
      d.kind === 'linear' &&
      isFootingDimension(d) &&
      d.generatorId === view.storeyId &&
      !d.locked &&
      !wanted.has(pairKey(d.refs)),
  );
  const kept = stale.length
    ? removeDimensions(
        m,
        stale.map((d) => d.id),
      )
    : m;
  const base = { layer: activeAnnotationLayer(m, view), storeyId: view.storeyId, scale: view.scale };
  return rows.reduce((model, r) => addRow(model, r, base, ctx, created), kept);
}

export const foundationAnnotate = defineCommand<Params>({
  name: 'foundation.annotate',
  label: 'Popsat základy',
  description:
    'Popíše půdorys základů podlaží storeyId: popis každé skupiny stejných pasů a patek (stejné patky jednou s ' +
    'počtem kusů), dvojité výškové rámečky (vrch a spára), popis zemnicího pásku, kóty domu a patek a jeden sklopený ' +
    'řez na typ pasu. Popisky jsou běžné popisky (label.list, label.move, label.setType), kóty běžné kóty. Podruhé ' +
    'doplní jen to, co chybí, posunuté nechá na místě. parts = jen část: labels, dimensions, sections. created = nové ' +
    'popisky, kóty a sklopené řezy.',
  group: GROUP,
  examples: [{ storeyId: 'STOREY_ID' }, { storeyId: 'STOREY_ID', parts: ['labels'] }],
  params: S.object(
    {
      storeyId: S.id,
      parts: {
        type: 'array',
        items: S.enumOf(PARTS, 'popisy a výšky, kóty, sklopené řezy'),
        minItems: 1,
        description: 'co popsat; chybí = vše',
      },
    },
    ['storeyId'],
  ),
  run(model, p, ctx) {
    if (!model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    if (!plannedFootings(model, p.storeyId).length) fail('invalid', 'Podlaží nemá základy, není co popsat');
    const withView = withFoundationView(model, p.storeyId, ctx.newId);
    const view = Object.values(withView.views).find(
      (v) => v.kind === 'foundation' && v.storeyId === p.storeyId,
    ) as View;
    const on = (x: Part) => !p.parts || p.parts.includes(x);
    const created: Id[] = [];
    let m = withView;
    // Řez první, aby se mu popisky vyhnuly.
    if (on('sections')) m = addSections(m, plannedFootings(m, p.storeyId), ctx, created);
    if (on('labels')) m = addLabels(m, view, ctx, created);
    if (on('dimensions')) m = addDims(m, view, ctx, created);
    return { model: m, created };
  },
});
