// Soustava předmětu: vkládací bod = střed zadní hrany, osa x po šířce, osa y od zad k čelu (při natočení 0
// míří čelo k −y projektu), zrcadlení obrátí osu x. Tvar ze šablony podle parametrů kusu.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { faceOf } from './mount-types.ts';
import { seatedShape } from './seating/shape.ts';
import { typeTemplate } from './template-for.ts';
import { posedShape, poseOf } from './pose.ts';
import { TEMPLATES } from './templates/index.ts';
import type { ItemTemplate } from './templates/spec.ts';
import type { Item, ItemShape, ItemType } from './types.ts';

export interface ItemFrame {
  readonly origin: Vec2;
  /** Jednotkový směr osy x (šířka, se zrcadlením). */
  readonly ex: Vec2;
  /** Jednotkový směr osy y (od zad k čelu). */
  readonly ey: Vec2;
  readonly width: number;
  /** Výška spodku nad ±0 (podlaží + elevation). */
  readonly z0: number;
}

export const itemTypeOf = (m: Model, it: Item): ItemType | undefined => m.itemTypes?.[it.typeId];

/**
 * Tvar kusu ze šablony typu a parametrů kusu; null = typ chybí. Kus, který po změně vlastní šablony neprošel
 * kontrolou (`stale`), drží stará tělesa (navrh-p2b-sablony 4.4). Kus ležící na ploše má tvar podle osazení typu
 * (item/seating): otvor, výšku líce a u kusu pod deskou i tělesa; panel a kus na svislé ploše je podle uložení
 * položený nebo otočený (pose.ts).
 */
export function itemShape(m: Model, it: Item): ItemShape | null {
  const tpl = itemTemplateOf(m, it);
  const s = ownShape(m, it, tpl);
  return s && tpl ? posedShape(s, poseOf(tpl, it)) : s;
}

/** Šablona kusu; neznámá šablona (poškozený soubor) = bez tvaru, celistvost ji ohlásí. */
export function itemTemplateOf(m: Model, it: Item): ItemTemplate | undefined {
  const t = itemTypeOf(m, it);
  return t && ('custom' in t.source || TEMPLATES[t.source.template]) ? typeTemplate(m, t) : undefined;
}

/** Kus uvolněný z uložení: zůstane na místě tak, jak na něm ležel nebo byl otočený. */
export function freeItem(m: Model, it: Item): Item {
  const { mount, ...free } = it;
  const tpl = itemTemplateOf(m, it);
  const laid = mount && tpl && poseOf(tpl, it);
  return laid ? { ...free, laid } : free;
}

/** Tvar, jak ho kreslí šablona (panel stojí zády k ploše) – bez položení a otočení podle uložení. */
export function ownShape(m: Model, it: Item, tpl = itemTemplateOf(m, it)): ItemShape | null {
  if (it.stale) return it.stale.shape;
  const t = itemTypeOf(m, it);
  if (!t || !tpl) return null;
  if (tpl.front) return posedShape(tpl.build(it.params), { kind: 'up' });
  return faceOf(it)?.side === 'top' ? seatedShape(tpl, t, it.params) : tpl.build(it.params);
}

export function itemFrame(m: Model, it: Item, width: number): ItemFrame {
  const a = (it.rotation * Math.PI) / 180;
  const ey = { x: Math.sin(a), y: -Math.cos(a) };
  const right = { x: Math.cos(a), y: Math.sin(a) };
  const ex = it.mirrored ? { x: -right.x, y: -right.y } : right;
  return { origin: it.point, ex, ey, width, z0: (m.storeys[it.storeyId]?.elevation ?? 0) + it.elevation };
}

/** Bod soustavy předmětu (x od levého kraje, y od zad) v půdorysu. */
export const itemToPlan = (f: ItemFrame, x: number, y: number): Vec2 => ({
  x: f.origin.x + f.ex.x * (x - f.width / 2) + f.ey.x * y,
  y: f.origin.y + f.ex.y * (x - f.width / 2) + f.ey.y * y,
});

/** Obrys kusu v půdorysu (obdélník š × h). */
export function itemOutline(m: Model, it: Item): Vec2[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const f = itemFrame(m, it, s.width);
  return [
    itemToPlan(f, 0, 0),
    itemToPlan(f, s.width, 0),
    itemToPlan(f, s.width, s.depth),
    itemToPlan(f, 0, s.depth),
  ];
}
