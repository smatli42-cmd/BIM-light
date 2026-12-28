// Společné vstupy přírůstkové 3D scény (nálezy 55-1, 56-1, 56-2): co z modelu nemá na tvar stavby vliv, vzhled
// pohledu bez věcí, které tělesa nemění, a otvory podle hostitele.
import type { Id } from '../ids/global-id.ts';
import { groundPads } from '../footing/stair-pads.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { GraphicView } from '../view/types.ts';
import { sameData } from './same-data.ts';

type Key = keyof Model;

/**
 * Části modelu, které tvar stěn, desek ani ploch místností nečtou: nábytek, anotace, pohledy, výkresy, knihovny
 * 2D. Změna v nich nechá stavbu bez přepočtu. Hlídá test (scene-inputs.test.ts) – výpočty se spustí nad
 * modelem, který čtení zapisuje.
 */
export const NOT_BUILT: readonly Key[] = [
  'cabinets',
  'cabinetTypes',
  'items',
  'itemTypes',
  'itemTemplates',
  'worktops',
  'furnitureAssemblies',
  'frontStyles',
  'profiles',
  'assets',
  'railings',
  'railingTypes',
  'railingRules',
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
  'groups',
  'groupTypes',
  'drafts',
  'sheets',
  'sheetFolders',
  'viewFolders',
  'pieceDrawings',
  'titleBlocks',
  'blocks',
  'symbols',
  'symbolCategories',
  'ceilingPresets',
  'atypLibrary',
  'atypCategories',
  'site',
];

/** Schodiště: ze stavby na něm závisí jen deska, a to na jeho patkách (`builtInputs` je porovná hodnotou). */
export const STAIR_PARTS: readonly Key[] = ['stairs', 'stairTypes', 'stairRules'];

/** Místnosti, jejich povrchy a podhledy (malba končí na podhledu): tvar stěn a desek na nich nezávisí. */
export const ROOM_PARTS: readonly Key[] = [
  'rooms',
  'roomCategories',
  'coveringTypes',
  'ceilings',
  'ceilingTypes',
  // Zařízení v podhledu (P7) dělá otvor v desce; ostatní elektro prvky těleso nemají.
  'electroElements',
  'electroTypes',
  'ceilingEdgeTypes',
];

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

/** Vstupy stavby bez částí `skip`: změna schodiště ji přepočte, jen když se změní jeho patky v zemi. */
export const builtInputs = (m: Model, skip: readonly Key[]): readonly unknown[] => [
  ...partsWithout(m, [...skip, ...STAIR_PARTS]),
  JSON.stringify(groundPads(m)),
];

/** Stejné vstupy jen podle totožnosti (velké tabulky se neporovnávají obsahem). */
export const sameRefs = (a: readonly unknown[] | undefined, b: readonly unknown[]): boolean =>
  !!a && a.length === b.length && a.every((x, i) => x === b[i]);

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
