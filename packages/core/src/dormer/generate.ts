// Zápis dílů vikýře do modelu (základ 16, jako generátor krovu): díly se párují podle klíče – stejný klíč
// zachová id (okno v čele, kóty a výběr přežijí přepočet), zamčený (ručně upravený) díl se nepřepíše,
// smazaný klíč (`removed`) se znovu nevytvoří. Okna v čele zůstanou při změně šířky uprostřed. Když má
// hlavní střecha krov, dostane střecha vikýře vlastní krov s krokvemi (kusovník je počítá). Rohy čela
// a bočnic jsou uložená napojení (joins.ts), nadezdívka pod čelem v líci fasády dostane otvor (knee-gap.ts).
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { keepSame } from '../model/same.ts';
import { putElements, putOpenings, putSlabOpenings, removeOpenings } from '../model/update.ts';
import type { Opening } from '../opening/types.ts';
import { pathLength } from '../geometry/index.ts';
import { preFollowOffset } from '../opening/follow.ts';
import { findRoof } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { defaultFrameSettings } from '../roof-frame/defaults.ts';
import { frameOfRoof } from '../roof-frame/generate.ts';
import type { RoofFrame } from '../roof-frame/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { dormerGeometry } from './geometry.ts';
import { dormerParts } from './parts.ts';
import { withCornerJoins } from './joins.ts';
import { dormerGaps, kneeGaps } from './knee-gap.ts';
import type { DormerGeometry } from './geometry.ts';
import { DORMER_PARTS, type Dormer, type DormerPart } from './types.ts';

/** Prvky (stěny, střecha) vikýře. */
export const dormerElements = (m: Model, id: Id): Element[] =>
  Object.values(m.elements).filter((e) => e.generator?.generatorId === id);

/** Otvory v hlavní střeše patřící vikýři. */
export const dormerHoles = (m: Model, id: Id): SlabOpening[] =>
  Object.values(m.slabOpenings).filter((o) => o.generator?.generatorId === id);

/** Díl vikýře podle klíče. */
export function dormerPart(m: Model, d: Dormer, key: DormerPart): Element | SlabOpening | undefined {
  const all = [...dormerElements(m, d.id), ...dormerHoles(m, d.id)];
  return all.find((e) => e.generator?.key === key);
}

/** Vikýř, ke kterému prvek patří (díl vikýře), nebo undefined. */
export const dormerOf = (m: Model, elementId: Id): Dormer | undefined => {
  const g = (m.elements[elementId] ?? m.slabOpenings[elementId] ?? m.ceilings[elementId])?.generator;
  return g ? m.dormers?.[g.generatorId] : undefined;
};

/**
 * Okna v čele se při změně šířky vikýře rozloží poměrně (střed okna ve stejném poměru délky čela); zápis
 * počítá s tím, že společný přepočet otvorů (followOpenings) je potom převede na novou čáru.
 */
function recenter(m: Model, before: Wall | undefined, after: Wall): Model {
  if (!before) return m;
  const lb = pathLength(before.path);
  const la = pathLength(after.path);
  if (Math.abs(la - lb) < 0.05) return m;
  const ops = Object.values(m.openings)
    .filter((o) => o.hostId === after.id)
    .map((o) => {
      const target = ((o.offset + o.width / 2) * la) / lb - o.width / 2;
      return {
        ...o,
        offset: Math.round(preFollowOffset(target, before.path, after.path, o.width) * 10) / 10,
      };
    });
  return ops.length ? putOpenings(m, ops) : m;
}

/** Krov střechy vikýře (jen krokve), když má hlavní střecha krov. */
function withDormerFrame(m: Model, main: Roof, roof: Roof, newId: IdGenerator): Model {
  const mainFrame = frameOfRoof(m, main.id);
  if (!mainFrame || frameOfRoof(m, roof.id)) return m;
  const s = defaultFrameSettings(m, roof);
  const frame: RoofFrame = {
    id: newId(),
    roofId: roof.id,
    variant: roof.variant,
    settings: {
      ...s,
      rafterTypeId: mainFrame.settings.rafterTypeId,
      spacing: mainFrame.settings.spacing,
      collars: false,
      ridgePurlin: false,
      wallplates: false,
      hips: false,
      trusses: false,
      status: roof.status,
    },
    removed: [],
  };
  return { ...m, roofFrames: { ...m.roofFrames, [frame.id]: frame } };
}

/** Přerušení nadezdívky pod čelem: nové a změněné otvory, zaniklé pryč (zamčené a smazané se nemění). */
function withKneeGaps(m: Model, d: Dormer, g: DormerGeometry, storeyId: string, newId: IdGenerator): Model {
  const old = new Map(dormerGaps(m, d.id).map((o) => [o.generator?.key ?? '', o]));
  const removed = new Set(d.removed);
  const built = kneeGaps(m, d, g, storeyId, (key) => old.get(key)?.id ?? newId());
  const keys = new Set(built.map((o) => o.generator?.key));
  const fresh = built.filter((o) => {
    const key = o.generator?.key ?? '';
    return !removed.has(key) && !old.get(key)?.generator?.locked;
  });
  const gone = [...old.values()].filter((o) => !keys.has(o.generator?.key) && !o.generator?.locked);
  const merged: Opening[] = fresh.map((o) => {
    const was = old.get(o.generator?.key ?? '');
    return keepSame(was, { ...(was ?? {}), ...o });
  });
  return putOpenings(
    removeOpenings(
      m,
      gone.map((o) => o.id),
    ),
    merged,
  );
}

/** Kam generátor zapisuje; beze změny ve všech = model zůstane týmž objektem. */
const WRITES = ['elements', 'openings', 'slabOpenings', 'relations', 'roofFrames'] as const;

/** Přepočítá díly vikýře (hlavní střecha chybí nebo geometrie nevychází = model beze změny). */
export function generateDormer(model: Model, d: Dormer, newId: IdGenerator): Model {
  const main = findRoof(model, d.roofId);
  if (!main) return model;
  const g = dormerGeometry(model, main, d);
  if (typeof g === 'string') return model;
  const old = new Map<DormerPart, Element | SlabOpening>();
  for (const key of DORMER_PARTS) {
    const p = dormerPart(model, d, key);
    if (p) old.set(key, p);
  }
  const ids = Object.fromEntries(DORMER_PARTS.map((k) => [k, old.get(k)?.id ?? newId()])) as Record<
    DormerPart,
    Id
  >;
  const built = dormerParts(main, d, g, ids);
  const removed = new Set(d.removed);
  const fresh = (key: DormerPart) => !removed.has(key) && !old.get(key)?.generator?.locked;
  // Díl, který vyšel stejně, zůstane týmž objektem (fronta 23-1).
  const merge = <T extends object>(key: DormerPart, el: T): T => {
    const was = old.get(key) as T | undefined;
    return keepSame(was, { ...(was ?? {}), ...el });
  };
  const walls = built.walls.filter((w) => fresh(w.generator?.key as DormerPart));
  const els: Element[] = walls.map((w) => merge(w.generator?.key as DormerPart, w));
  if (fresh('roof')) {
    // Okap „jako typ střechy“ pole nemá: nesmí zůstat z minula.
    const { hollowEave: _old, ...was } = (old.get('roof') ?? {}) as Partial<Roof>;
    els.push(keepSame(old.get('roof') as Roof | undefined, { ...was, ...built.roof }));
  }
  let m = putElements(model, els);
  if (fresh('hole')) m = putSlabOpenings(m, [merge('hole', built.hole)]);
  const front = walls.find((w) => w.generator?.key === 'front');
  if (front) m = recenter(m, old.get('front') as Wall | undefined, front);
  const part = (k: DormerPart) => (m.elements[ids[k]] ? ids[k] : undefined);
  m = withCornerJoins(m, { front: part('front'), cheekA: part('cheekA'), cheekB: part('cheekB') }, newId);
  m = withKneeGaps(m, d, g, main.storeyId, newId);
  const roof = m.elements[ids.roof];
  const out = roof?.category === 'roof' ? withDormerFrame(m, main, roof, newId) : m;
  return WRITES.every((k) => out[k] === model[k]) ? model : out;
}
