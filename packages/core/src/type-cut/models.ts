// Malé stavby pro náhled typu v editoru typů (docs/editor-typu-skladby.md): stěna, deska, plochá střecha s atikou
// a sedlová střecha se zdmi. Postaví se jednou z příkazů (základ 6), upravovaný typ se do kopie jen vloží,
// takže náhled kreslí stejné generátory jako výkres (základ 4). Nic se neukládá.
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import type { SampleContext } from '../samples/types.ts';

/** Id staveb mají jiný první bajt než projekty a obrázky voleb – sloučení materiálů nekoliduje. */
const ID_PREFIX = 0xa8;

/** Obvodová stěna okolí (vnější líc = vrstva 2). */
const OUTER = 'Obvodová zateplená 465';

export type CutScene = 'wall' | 'slab' | 'flat' | 'roof';

const typeOf = (list: Readonly<Record<Id, { id: Id }>>): Id => Object.keys(list)[0] ?? '';
const height = (c: SampleContext, value: number, baseOffset = 0) => ({
  baseStoreyId: c.storeyId,
  baseOffset,
  top: { kind: 'height', value },
});

/** Rozpětí ploché střechy: vpust uprostřed, atika na x = FLAT.half. */
export const FLAT = { half: 6000, side: 4000, slope: 2, below: 300 } as const;
/** Sedlová střecha: půdorys (hřeben podél x), přesahy a sklon vzoru. */
export const GABLE = { length: 9000, span: 8000, slope: 35, eave: 600, gable: 400, ref: 3000 } as const;

const SCENES: Record<CutScene, (c: SampleContext) => void> = {
  // Stěna kreslená vnitřním lícem po ose x, vnější líc směrem +y; otvor doplní pohled (půdorys).
  wall: (c) => {
    const path = { kind: 'line', start: vec(0, 0), end: vec(4000, 0) };
    const [wallId = ''] = c.run('wall.create', { storeyId: c.storeyId, typeId: c.type(OUTER), path });
    c.run('opening.create', { wallId, offset: 1000, width: 600, height: 1500, sill: 900 });
  },
  slab: (c) => {
    const rect = { a: vec(0, 0), b: vec(3000, 2000) };
    c.run('slab.create', { storeyId: c.storeyId, typeId: typeOf(c.model.slabTypes), rect, topOffset: 0 });
  },
  flat: (c) => {
    const [a, b] = [vec(-FLAT.half, -FLAT.side), vec(FLAT.half, FLAT.side)];
    const wallIds = c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type(OUTER),
      a,
      b,
      height: height(c, 2000, -FLAT.below),
    });
    const [typeId = ''] = c.run('slabType.load', { key: 'flat-warm-tapered' });
    const [slabId = ''] = c.run('slab.create', {
      storeyId: c.storeyId,
      typeId,
      walls: { wallIds },
      topOffset: 400,
    });
    c.run('drain.place', { slabId, points: [vec(0, 0)] });
    c.run('slab.setDrainage', { slabIds: [slabId], mode: 'drains', slope: FLAT.slope });
  },
  roof: (c) => {
    const [a, b] = [vec(0, 0), vec(GABLE.length, GABLE.span)];
    const wallIds = c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type(OUTER),
      a: vec(465, 465),
      b: vec(GABLE.length - 465, GABLE.span - 465),
      height: height(c, GABLE.ref),
    });
    const edge = (gable: boolean) => ({
      kind: gable ? 'gable' : 'slope',
      slope: GABLE.slope,
      overhang: gable ? GABLE.gable : GABLE.eave,
    });
    const [roofId = ''] = c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: typeOf(c.model.roofTypes),
      rect: { a, b },
      edges: [edge(false), edge(true), edge(false), edge(true)],
      refOffset: GABLE.ref,
    });
    c.run('wall.attachRoof', { wallIds, roofId });
  },
};

const built = new Map<CutScene, Model>();

export function cutScene(key: CutScene): Model {
  let m = built.get(key);
  if (!m) {
    const sample = {
      key,
      title: '',
      description: '',
      kind: 'scena' as const,
      date: '',
      build: SCENES[key],
    };
    built.set(key, (m = buildSample(sample, sequentialIds(ID_PREFIX))));
  }
  return m;
}

/** Stavba s materiály a skladbami projektu (typ do ní vloží volající). */
export function sceneWith(key: CutScene, project: Model): Model {
  const m = cutScene(key);
  return {
    ...m,
    materials: { ...m.materials, ...project.materials },
    compositions: { ...m.compositions, ...project.compositions },
  };
}

/** Jediný (první) prvek stavby. */
export function only<T>(list: readonly T[], what: string): T {
  const x = list[0];
  if (!x) throw new Error(`Náhled typu: stavba nemá ${what}`);
  return x;
}
