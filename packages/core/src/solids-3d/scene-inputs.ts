// Společné vstupy přírůstkové 3D scény (nálezy 55-1, 56-1, 56-2): co z modelu nemá na tvar stavby vliv, vzhled
// pohledu bez věcí, které tělesa nemění, a otvory podle hostitele.
import type { Id } from '../ids/global-id.ts';
import { hasBoxes } from '../beam-box/plain.ts';
import { groundPads } from '../footing/stair-pads.ts';
import { NOT_BUILT, ROOM_PARTS, sameRefs } from '../memo/model-parts.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { GraphicView } from '../view/types.ts';
import { sameData } from './same-data.ts';

export { NOT_BUILT, ROOM_PARTS, sameRefs };

type Key = keyof Model;

/** Schodiště: ze stavby na něm závisí jen deska, a to na jeho patkách (`builtInputs` je porovná hodnotou). */
export const STAIR_PARTS: readonly Key[] = ['stairs', 'stairTypes', 'stairRules'];

/** Části modelu kromě `skip`; stejné objekty = stejný vstup. */
export function partsWithout(m: Model, skip: readonly Key[]): readonly unknown[] {
  const no = new Set<string>(skip);
  return Object.entries(m)
    .filter(([k]) => !no.has(k))
    .flatMap(([k, v]): unknown[] =>
      // Těleso mají jen zařízení v podhledu; posun zásuvky scénu nemění.
      k === 'electroElements' ? Object.values(m.electroElements).filter((e) => e.inCeiling) : [v],
    );
}

/** Části, na kterých stěny a desky nezávisí; s kaslíkem na trám závisí i na místnostech a podhledech (wall/built-model.ts). */
export const unbuiltParts = (m: Model): readonly Key[] =>
  hasBoxes(m) ? NOT_BUILT : [...NOT_BUILT, ...ROOM_PARTS];

/** Vstupy stavby bez částí `skip`: změna schodiště ji přepočte, jen když se změní jeho patky v zemi. */
export const builtInputs = (m: Model, skip: readonly Key[]): readonly unknown[] => [
  ...partsWithout(m, [...skip, ...STAIR_PARTS]),
  JSON.stringify(groundPads(m)),
];

/** Vzhled pohledu, na kterém tělesa závisí; stejný obsah = stejný objekt (kamera, slunce, ořez ho nemění). */
export class ViewLook {
  private value: unknown = null;

  of(v: GraphicView): unknown {
    const { styleId, local, elementOverrides, phaseFilterId, layerCombinationId } = v;
    const next = { styleId, local, elementOverrides, phaseFilterId, layerCombinationId };
    return (this.value = sameData(this.value, next) ? this.value : next);
  }
}

const hosted = new WeakMap<object, ReadonlyMap<Id, readonly Opening[]>>();
const NONE: readonly Opening[] = [];

/** Otvory stěny v pořadí modelu; seznam podle hostitele se sestaví jednou pro tabulku otvorů (nález 56-2). */
export function openingsOn(m: Model, wallId: Id): readonly Opening[] {
  let map = hosted.get(m.openings);
  if (!map) {
    const lists = new Map<Id, Opening[]>();
    for (const o of Object.values(m.openings)) {
      const own = lists.get(o.hostId);
      if (own) own.push(o);
      else lists.set(o.hostId, [o]);
    }
    hosted.set(m.openings, (map = lists));
  }
  return map.get(wallId) ?? NONE;
}
