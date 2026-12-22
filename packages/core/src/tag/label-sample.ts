// Značka stěny na zkoušku (docs/maketa-editor-popisek.md, náhled v Editoru typů): typ na zvolené stěně bez zápisu
// do modelu, stejnou cestou jako výkres. Projekt bez stěn má vzorovou stěnu v malém projektu (jako okna a dveře).
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { LabelSample, LabelSubject } from '../furniture/label-sample.ts';
import { add, dist, mul, norm, pointAt, sub, type Vec2 } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { labelValues } from '../label/fields.ts';
import type { PieceOutline } from '../label/leader.ts';
import type { LabelType } from '../label/types.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { View } from '../view/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { findWall } from '../wall/queries.ts';
import { openingLabelView } from '../window/label-sample.ts';
import { tagFacts, wallLabelPrims } from './draw.ts';
import { wallLabel } from './label.ts';
import type { WallTag } from './types.ts';

export interface WallLabelSubject extends LabelSubject {
  /** Projekt, ve kterém stěna je: otevřený, nebo vzorový. */
  readonly model: Model;
  /** Značka stěny, nebo dočasná uprostřed stěny, která značku nemá. */
  readonly tag: WallTag;
}

/** Kolik stěny na každou stranu od značky náhled ukáže (mm); celá dlouhá stěna by značku zmenšila. */
const PIECE = 500;

let built: { model: Model; wallId: Id } | null = null;
function sampleWall() {
  if (built) return built;
  const newId = sequentialIds(9);
  const base = createEmptyProject(newId, 'Vzorová stěna');
  const ed = new Editor(base, { registry: createCoreRegistry(), newId });
  const types = Object.values(base.wallTypes);
  const r = ed.execute('wall.create', {
    storeyId: Object.keys(base.storeys)[0],
    typeId: (types.find((t) => t.name === 'Zdivo 300') ?? types[0])?.id,
    path: { kind: 'line', start: { x: -3000, y: 0 }, end: { x: 3000, y: 0 } },
  });
  if (!r.ok) throw new Error(`Vzorová stěna: ${r.error.message}`);
  built = { model: ed.model, wallId: r.created[0] as Id };
  return built;
}

/** Výsek stěny kolem značky. */
function pieceOf(m: Model, t: WallTag): PieceOutline | null {
  const w = findWall(m, t.wallId);
  if (!w) return null;
  const { faces } = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  const [a, b, center] = [faces.ref, faces.opp, faces.axis].map((f) => pointAt(f, t.position)) as [
    Vec2,
    Vec2,
    Vec2,
  ];
  const across = dist(a, b) > 0 ? norm(sub(b, a)) : { x: 0, y: 1 };
  const along = mul({ x: -across.y, y: across.x }, PIECE);
  return { outline: [sub(a, along), add(a, along), add(b, along), sub(b, along)], center };
}

function subjectOf(m: Model, wallId: Id, elementId: Id | null): WallLabelSubject | null {
  const w = findWall(m, wallId);
  const values = w && labelValues(m, 'wall', w.id);
  if (!w || !values) return null;
  const tag = Object.values(m.wallTags).find((t) => t.wallId === w.id) ?? {
    ...{ id: 'label-sample', storeyId: w.storeyId, annotationLayerId: '', wallId: w.id },
    ...({ position: 0.5, side: 'ref' } as const),
  };
  const piece = pieceOf(m, tag);
  return piece && { elementId, model: m, tag, values, piece };
}

/** Stěna `wallId` jako předloha náhledu; null nebo neznámá = vzorová. */
export function wallLabelSubject(m: Model, wallId: Id | null): WallLabelSubject {
  const own = wallId ? subjectOf(m, wallId, wallId) : null;
  if (own) return own;
  const s = sampleWall();
  const sample = subjectOf(s.model, s.wallId, null);
  if (!sample) throw new Error('Vzorová stěna chybí');
  return sample;
}

/** Značka typu `type` u stěny na jejím místě. */
export function wallLabelSample(
  m: Model,
  view: View,
  o: { type: LabelType; subject: WallLabelSubject; scale: number },
): LabelSample {
  const { type, subject, scale } = o;
  const at = openingLabelView(m, subject, view);
  const label = wallLabel(at.model, subject.tag, scale, type);
  if (!label) throw new Error('Značka: stěna v projektu není');
  const g = resolveGraphics(m.display, at.view, tagFacts(at.model, subject.tag, type)).effect;
  return {
    lines: label.lines,
    layout: label.layout,
    primitives: wallLabelPrims(subject.tag.id, label, scale, g),
    pen: g.projectionPen,
  };
}

/** Kresba bez značky stěny `tagId` (v náhledu ji nahradí popiska na zkoušku). */
export const withoutWallTag = (prims: readonly Primitive[], tagId: Id): Primitive[] =>
  prims.filter((p) => p.source.elementId !== tagId);
