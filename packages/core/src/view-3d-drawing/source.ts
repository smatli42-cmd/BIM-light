// Kresba 3D pohledu pro výkres: počítá se jen po změně modelu nebo pohledu. Jádro ji spočítá rovnou (AI, most, testy);
// web si dosadí výpočet mimo hlavní vlákno (`setView3dDrawer`), který do hotova vrací poslední kresbu nebo nic.
import type { Drawing } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sameData } from '../solids-3d/same-data.ts';
import { partsWithout, sameRefs } from '../solids-3d/scene-inputs.ts';
import type { View3d } from '../view-3d/types.ts';
import { drawView3d } from './draw.ts';
import { paperScale, paperWidthOf } from './paper.ts';

/** Části modelu, které 3D pohled nekreslí: anotace, pohledy, výkresy, knihovny 2D. */
const NOT_IN_3D = [
  'dimensions',
  'views',
  'views3d',
  'sections',
  'roomElevations',
  'sectionPresets',
  'elevationsAround',
  'levelDims',
  'planLevelDims',
  'sectionDims',
  'compositionTags',
  'schedules',
  'wallTags',
  'electroGroups',
  'drafts',
  'sheets',
  'sheetFolders',
  'titleBlocks',
  'blocks',
  'symbols',
  'symbolCategories',
  'ceilingPresets',
  'tableStyles',
  'atypLibrary',
  'atypCategories',
] as const satisfies readonly (keyof Model)[];

/** Na čem kresba závisí; stejný obsah pohledu bez názvu, slunce a mřížky = stejná kresba. */
export interface DrawInputs {
  readonly parts: readonly unknown[];
  readonly view: unknown;
}

export function drawInputs(m: Model, v: View3d): DrawInputs {
  const { name: _n, sun: _s, grid: _g, inViews: _i, ...view } = v;
  return { parts: partsWithout(m, NOT_IN_3D), view };
}

export const sameInputs = (a: DrawInputs | undefined, b: DrawInputs): boolean =>
  !!a && sameRefs(a.parts, b.parts) && sameData(a.view, b.view);

export interface DrawnView3d {
  /** Poslední hotová kresba; null = ještě žádná není. */
  readonly drawing: Drawing | null;
  /** Kresba odpovídá modelu a pohledu; ne = počítá se nová. */
  readonly ready: boolean;
  /** Výpočet skončil chybou; `drawing` je poslední povedená. */
  readonly failed?: true;
}

export type View3dDrawer = (m: Model, v: View3d) => DrawnView3d;

/** Kolik kreseb se drží. */
const KEEP = 12;
const done = new Map<Id, { readonly inputs: DrawInputs; readonly drawn: DrawnView3d }>();

/** Už hotová kresba se stejným zadáním, nebo null. */
export function finishedView3d(id: Id, inputs: DrawInputs): DrawnView3d | null {
  const old = done.get(id);
  return old && sameInputs(old.inputs, inputs) ? old.drawn : null;
}

const drawNow: View3dDrawer = (m, v) => {
  const inputs = drawInputs(m, v);
  const drawn = finishedView3d(v.id, inputs) ?? { drawing: drawView3d(m, v), ready: true };
  done.delete(v.id);
  done.set(v.id, { inputs, drawn });
  for (const id of done.keys()) if (done.size > KEEP) done.delete(id);
  return drawn;
};

let drawer: View3dDrawer = drawNow;

/** Výpočet kreseb mimo jádro (web: vlastní vlákno); null = rovnou v jádře. */
export function setView3dDrawer(d: View3dDrawer | null): void {
  drawer = d ?? drawNow;
}

/**
 * Dotaz nebo příkaz, který potřebuje hotovou kresbu (obrázek pro AI, nejmenší formát listu): nečeká na vedlejší
 * vlákno, chybějící kresbu spočítá hned.
 */
export function exactDrawings<T>(run: () => T): T {
  const old = drawer;
  drawer = drawNow;
  try {
    return run();
  } finally {
    drawer = old;
  }
}

export function drawnView3d(m: Model, id: Id): DrawnView3d {
  const v = m.views3d[id];
  return v ? drawer(m, v) : { drawing: null, ready: true };
}

/** Rozsah kresby, která je jen podle kamery: rámeček perspektivy, u axonometrie obraz okna (do dopočítání). */
export function cameraFrame(v: View3d): { min: Vec2; max: Vec2 } {
  const aspect = v.camera?.aspect ?? 1.5;
  const perspective = v.projection === 'perspective';
  // Přiblížení na celý obsah nechává kolem něj volno, vlastní kresba bývá menší.
  const w = perspective ? paperWidthOf(v) : (v.camera?.height ?? 150 * paperScale(v)) * aspect * 0.75;
  const h = w / aspect;
  return { min: { x: -w / 2, y: -h / 2 }, max: { x: w / 2, y: h / 2 } };
}
