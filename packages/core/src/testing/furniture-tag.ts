// Pomůcky testů popisky nábytku v kolečku (tag.test.ts, tag-follow.test.ts).
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { type Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { type Fixture } from './fixture.ts';
import { drawView } from '../view/draw-view.ts';
import type { TagShape } from '../furniture/tag.ts';
import { pieceFootprint } from '../furniture/facts.ts';

export type Line = Extract<Primitive, { kind: 'line' }>;
export type Text = Extract<Primitive, { kind: 'text' }>;

export const cab = (f: Fixture, x: number, y = 300, extra: Record<string, unknown> = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, y),
    ...{ width: 800, height: 2000, depth: 600, doors: 2 },
    ...extra,
  })[0] as Id;
export const add = (f: Fixture, id: Id, sectionId?: Id) =>
  f.run('label.add', { elementIds: [id], ...(sectionId && { sectionId }) })[0] as Id;
export const shape = (f: Fixture, id: Id) => f.model.drafts[id]?.shape as TagShape;
export const center = (f: Fixture, id: Id) => pieceFootprint(f.model, id)?.center as Vec2;
/** Kolečko s údaji vedle jako vlastní typ popisky. */
export function beside(f: Fixture, l: Id, ...fields: string[]) {
  const rows = ['{Označení}', ...fields.map((text) => ({ text, place: 'beside' }))];
  const [typeId] = f.run('labelType.create', { name: 'Vedle', rows });
  f.run('label.setType', { labelIds: [l], typeId });
}
export const change = (f: Fixture, p: Record<string, unknown>) =>
  f.run('labelType.update', { target: 'furniture', ...p });
export const move = (f: Fixture, sel: Record<string, unknown>, x: number, y: number, z = 0) =>
  f.run('selection.move', { ...sel, vector: { x, y, z } });

/** Co se z popisky opravdu nakreslí. */
export function drawn(f: Fixture, id: Id, sectionId?: Id) {
  const d = sectionId ? drawSection(f.model, sectionId) : drawView(f.model, f.viewId);
  const own = d.primitives.filter((p) => p.source.elementId === id);
  const role = (r: string) => own.filter((p): p is Line => p.kind === 'line' && p.source.role === r);
  return {
    ring: role('kolečko popisky')[0] as Line,
    leader: role('odkazová čára')[0],
    texts: own.filter((p): p is Text => p.kind === 'text'),
    all: own,
    scale: d.scale,
  };
}
export const radius = (ring: Line) => {
  const xs = ring.points.map((p) => p.x);
  return (Math.max(...xs) - Math.min(...xs)) / 2;
};
/** Vzdálenost bodu od obrysu (po hranách). */
export const offOutline = (p: Vec2, o: readonly Vec2[]) =>
  Math.min(
    ...o.map((a, i) => {
      const b = o[(i + 1) % o.length] as Vec2;
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l / l));
      return Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
    }),
  );
