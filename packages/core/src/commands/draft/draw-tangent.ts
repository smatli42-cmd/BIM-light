// Tečné konstrukce 2D kresby (ED3, návrh Editor 2D -2; AutoCAD ARC › Continue, CIRCLE › TTR, LINE tečna –
// tečna). Nová položka přebírá vlastníka a vlastnosti první kliknuté položky; jeden krok Zpět.
import { arcData, mul, nearestOnPath, tangentAt, type Path, type Vec2 } from '../../geometry/index.ts';
import { tangentArc, tangentArcEnd } from '../../drafting/curves.ts';
import { shapeSegments } from '../../drafting/path.ts';
import { circleTTR, lineTT } from '../../drafting/tangents.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { sameOwner } from './ops-shared.ts';
import { draftOf, putDraft } from './shared.ts';

/** Nová položka kresby se vlastníkem a vlastnostmi `like` (odemčená, ve stejné skupině anotací). */
function addAs(m: Model, like: DraftItem, shape: DraftShape, ctx: CommandContext) {
  const id = ctx.newId();
  const { role: _role, ...rest } = like;
  return { model: putDraft(m, { ...rest, id, shape, locked: false }), created: [id] };
}

/** Úsek položky nejblíž bodu `near` (u kružnice půloblouk). */
export function segmentNear(d: DraftItem, near: Vec2): Path {
  const segs = shapeSegments(d.shape);
  if (!segs.length) fail('invalid', 'Položka nemá čáry (text, popiska)');
  return segs.reduce((a, b) => (nearestOnPath(b, near).distance < nearestOnPath(a, near).distance ? b : a));
}

const isRound = (p: Path): p is Extract<Path, { kind: 'arc' }> =>
  p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

/** Konec otevřené položky nejblíž bodu a směr, kterým z něj čára pokračuje ven. */
export function openEnd(d: DraftItem, near: Vec2): { at: Vec2; dir: Vec2 } {
  const s = d.shape;
  if (s.kind === 'circle' || s.kind === 'hatch' || (s.kind === 'polyline' && s.path.closed))
    fail('invalid', 'Tečný oblouk navazuje na konec čáry, oblouku nebo otevřené křivky');
  const segs = shapeSegments(s);
  const first = segs[0];
  const last = segs[segs.length - 1];
  if (!first || !last) return fail('invalid', 'Položka nemá čáry');
  const dStart = Math.hypot(first.start.x - near.x, first.start.y - near.y);
  const dEnd = Math.hypot(last.end.x - near.x, last.end.y - near.y);
  return dStart < dEnd
    ? { at: first.start, dir: mul(tangentAt(first, 'start'), -1) }
    : { at: last.end, dir: tangentAt(last, 'end') };
}

const P = S.point;

export const draftArcTangent = defineCommand<{
  from: Id;
  near?: Vec2;
  end?: Vec2;
  radius?: number;
  angleDeg?: number;
}>({
  name: 'draft.arcTangent',
  label: 'Tečný oblouk',
  description:
    'Oblouk tečně navazující na konec čáry, oblouku nebo otevřené křivky `from` (AutoCAD ARC › Pokračovat): ' +
    'near = bod u konce, ze kterého se pokračuje (výchozí konec položky); konec oblouku end, nebo radius ' +
    '(mm) + angleDeg (středový úhel °, kladný = doleva). Vlastnosti z položky from. Vrací id oblouku.',
  group: 'Kresba 2D',
  params: S.object(
    {
      from: S.id,
      near: { ...P, description: 'bod u konce, ze kterého oblouk pokračuje' },
      end: { ...P, description: 'konec oblouku' },
      radius: { type: 'number', exclusiveMinimum: 0 },
      angleDeg: S.number('středový úhel ve stupních, kladný = doleva'),
    },
    ['from'],
  ),
  run(model, p, ctx) {
    const d = draftOf(model, p.from);
    const e = openEnd(d, p.near ?? { x: Infinity, y: Infinity });
    let end = p.end;
    if (!end && p.radius !== undefined && p.angleDeg !== undefined)
      end = tangentArcEnd(e.at, e.dir, p.radius, p.angleDeg);
    if (!end) return fail('invalid-params', 'Zadej end, nebo radius + angleDeg');
    const arc = tangentArc(e.at, e.dir, end);
    if (!arc) return fail('invalid', 'Konec leží ve směru tečny – oblouk by byl rovný');
    return addAs(model, d, arc, ctx);
  },
});

export const draftCircleTangent = defineCommand<{ to: Id[]; near: Vec2[]; radius: number }>({
  name: 'draft.circleTangent',
  label: 'Kružnice tečná ke dvěma (TTR)',
  description:
    'Kružnice poloměru radius tečná ke dvěma čarám / obloukům / kružnicím (AutoCAD CIRCLE › TTR): to = [id, id], ' +
    'near = [bod, bod] místa kliknutí (z více řešení vyhraje to s dotyky nejblíž). Vrací id kružnice.',
  group: 'Kresba 2D',
  params: S.object(
    {
      to: { type: 'array', items: S.id, minItems: 2, maxItems: 2 },
      near: { type: 'array', items: P, minItems: 2, maxItems: 2 },
      radius: { type: 'number', exclusiveMinimum: 0 },
    },
    ['to', 'near', 'radius'],
  ),
  run(model, p, ctx) {
    const [a, b] = p.to.map((id) => draftOf(model, id)) as [DraftItem, DraftItem];
    sameOwner([a, b]);
    const [na, nb] = p.near as [Vec2, Vec2];
    const c = circleTTR(segmentNear(a, na), segmentNear(b, nb), p.radius, na, nb);
    if (!c) return fail('invalid', `Kružnice R ${p.radius} se nedá k oběma položkám přiložit`);
    return addAs(model, a, { kind: 'circle', center: c, radius: p.radius }, ctx);
  },
});

export const draftLineTangent = defineCommand<{ a: Id; b: Id; nearA: Vec2; nearB: Vec2 }>({
  name: 'draft.lineTangent',
  label: 'Úsečka tečná ke dvěma kružnicím',
  description:
    'Úsečka tečná ke dvěma kružnicím / obloukům a, b (AutoCAD úchop Tečna – Tečna): nearA, nearB = místa ' +
    'kliknutí; vyhraje vnější nebo vnitřní tečna s dotyky nejblíž. Vrací id úsečky.',
  group: 'Kresba 2D',
  params: S.object({ a: S.id, b: S.id, nearA: P, nearB: P }, ['a', 'b', 'nearA', 'nearB']),
  run(model, p, ctx) {
    const [a, b] = [draftOf(model, p.a), draftOf(model, p.b)];
    sameOwner([a, b]);
    const [sa, sb] = [segmentNear(a, p.nearA), segmentNear(b, p.nearB)];
    if (!isRound(sa) || !isRound(sb))
      return fail('invalid', 'Tečna – tečna potřebuje dvě kružnice nebo oblouky');
    const [ca, cb] = [arcData(sa), arcData(sb)];
    const t = lineTT({ c: ca.center, r: ca.radius }, { c: cb.center, r: cb.radius }, p.nearA, p.nearB);
    if (!t) return fail('invalid', 'Kružnice nemají společnou tečnu');
    return addAs(model, a, { kind: 'line', a: t[0], b: t[1] }, ctx);
  },
});

export const DRAFT_TANGENT_COMMANDS = [draftArcTangent, draftCircleTangent, draftLineTangent];
