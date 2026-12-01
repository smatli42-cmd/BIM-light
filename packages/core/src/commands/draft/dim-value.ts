// Změna čísla délkové kóty 2D kresby (připomínka uživatele 2026-12-01): délka čáry / úseku řetězové čáry
// posune uchopený konec po směru úseku (základ 25), délka oblouku změní koncový úhel, poloměr a průměr
// změní poloměr oblouku a kružnice. Úsek oblouku v řetězové čáře se mění úchyty (Rozhodl Code 12).
import type { PathEnd, Vec2 } from '../../geometry/index.ts';
import { draftDimEdges } from '../../drafting/dim-points.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { LengthDimension, OutlineRef } from '../../dimension/types.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import { putDraft } from './shared.ts';

const along = (from: Vec2, to: Vec2, len: number): Vec2 => {
  const l = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: from.x + ((to.x - from.x) / l) * len, y: from.y + ((to.y - from.y) / l) * len };
};

function lineLength(s: DraftShape, edge: number, end: PathEnd, len: number): DraftShape {
  if (s.kind === 'line')
    return end === 'end' ? { ...s, b: along(s.a, s.b, len) } : { ...s, a: along(s.b, s.a, len) };
  if (s.kind !== 'polyline' && s.kind !== 'hatch') return s;
  const path = s.kind === 'polyline' ? s.path : s.boundary;
  const n = path.points.length;
  const i0 = edge % n;
  const i1 = (edge + 1) % n;
  const pts = [...path.points];
  const a = pts[i0] as Vec2;
  const b = pts[i1] as Vec2;
  if (end === 'end') pts[i1] = along(a, b, len);
  else pts[i0] = along(b, a, len);
  const next = { ...path, points: pts };
  return s.kind === 'polyline' ? { ...s, path: next } : { ...s, boundary: next };
}

function roundShape(s: DraftShape, measure: string, value: number): DraftShape {
  if (s.kind !== 'arc' && s.kind !== 'circle') fail('invalid', 'Oblouk v řetězové čáře se mění úchyty');
  if (measure === 'radius' || measure === 'diameter')
    return { ...s, radius: measure === 'diameter' ? value / 2 : value };
  if (s.kind !== 'arc' || measure !== 'arc') fail('invalid', 'Tětivu kružnice nejde zadat');
  if (value >= 2 * Math.PI * s.radius) fail('invalid', 'Oblouk by byl delší než celá kružnice');
  return { ...s, end: s.start + value / s.radius };
}

/** Nový tvar podle čísla délkové kóty 2D kresby. */
export function applyDraftLength(m: Model, d: LengthDimension, value: number, end: PathEnd = 'end'): Model {
  const ref = d.ref as OutlineRef;
  const item: DraftItem = m.drafts[ref.ownerId] ?? fail('not-found', '2D kresba kóty neexistuje');
  if (item.locked) fail('lock-violation', '2D kresba je zamčená');
  const seg = draftDimEdges(item)[ref.edge ?? 0];
  if (!seg) fail('not-found', 'Úsek 2D kresby neexistuje');
  if (!(value > 0)) fail('invalid', 'Rozměr musí být kladný');
  const measure = d.measure ?? 'arc';
  const straight = seg.kind === 'line' || Math.abs(seg.bulge) < 1e-9;
  if (straight && measure !== 'arc') fail('invalid', 'Úsečka nemá poloměr');
  const shape = straight
    ? lineLength(item.shape, ref.edge ?? 0, end, value)
    : roundShape(item.shape, measure, value);
  return putDraft(m, { ...item, shape });
}
