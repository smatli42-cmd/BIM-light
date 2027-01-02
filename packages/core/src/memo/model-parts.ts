// Mezipaměť podle částí modelu (fronta 11-2, 32-2): model po příkazu je nový objekt, ale tabulky, kterých se
// příkaz nedotkl, sdílí s předchozím. Výpočet, který některé tabulky nečte (výška stěny nečte kóty ani nábytek),
// dá nad oběma modely totéž. `sameParts` proto k modelu najde dřívější model se stejnými ostatními částmi a
// mezipaměti podle modelu v něm výsledek najdou hotový. Co výpočet nečte, tvrdí seznam a hlídá test, který
// čtení modelu zapisuje; nová část modelu se porovnává sama, dokud ji někdo do seznamu nepřidá.
import type { Model } from '../model/types.ts';
import { MODEL_MEMO_LIMIT } from './model-memo.ts';

type Key = keyof Model;

/**
 * Části modelu, které tvar stěn, desek ani ploch místností nečtou: nábytek, anotace, pohledy, výkresy, knihovny
 * 2D. Změna v nich nechá stavbu bez přepočtu. Hlídá test (view3d/scene-inputs.test.ts) – výpočty se spustí nad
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
  'tableStyles',
  'atypLibrary',
  'atypCategories',
  'site',
  'setHidden',
];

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

/**
 * Kóty, popisky, 2D kresba, výkresy a seznamy pohledů: plochy prvků v řezu, na které se kliká a přichytává, na
 * nich nezávisí (řez sám dostane výpočet zvlášť). Hlídá test (section/shapes-memo.test.ts).
 */
export const DRAWN_PARTS: readonly Key[] = [
  'dimensions',
  'views',
  'views3d',
  'sections',
  'roomElevations',
  'elevationsAround',
  'levelDims',
  'planLevelDims',
  'sectionDims',
  'compositionTags',
  'schedules',
  'wallTags',
  'drafts',
  'sheets',
  'sheetFolders',
  'viewFolders',
  'titleBlocks',
];

/** Stejné vstupy jen podle totožnosti (velké tabulky se neporovnávají obsahem). */
export const sameRefs = (a: readonly unknown[] | undefined, b: readonly unknown[]): boolean =>
  !!a && a.length === b.length && a.every((x, i) => x === b[i]);

/** Modely, které zapisují, co z nich výpočet čte (solids-3d/scene-track.ts): porovnání částí by přečetlo všechno. */
const watched = new WeakSet<Model>();
export const watchReads = (m: Model): Model => (watched.add(m), m);
/** Kopie modelu, který zapisuje čtení, ho zapisuje taky. */
export const watchLike = (from: Model, copy: Model): Model => (watched.has(from) ? watchReads(copy) : copy);

/** Kopie modelu se změněnými částmi `parts`; ostatní části jen převezme, u zapisovaného modelu je nečte. */
export function withParts(m: Model, parts: Partial<Model>): Model {
  if (!watched.has(m)) return { ...m, ...parts };
  const own = Object.getOwnPropertyDescriptors({ ...parts });
  return watchReads(Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(m), ...own }) as Model);
}

interface Known {
  readonly model: Model;
  readonly parts: readonly unknown[];
}

/**
 * Funkce, která k modelu vrátí model se stejnými částmi kromě `skip` – první z posledních `limit`, který takový
 * byl, jinak model sám. `mark` = co o modelu platí mimo jeho data a výsledek mění.
 */
export function sameParts(
  skip: readonly Key[],
  mark: (m: Model) => unknown = () => null,
  limit = MODEL_MEMO_LIMIT,
): (m: Model) => Model {
  const no = new Set<string>(skip);
  const found = new WeakMap<Model, Model>();
  const last: Known[] = [];
  return (model) => {
    const hit = found.get(model);
    if (hit) return hit;
    if (watched.has(model)) return model;
    const parts = [mark(model), ...Object.entries(model).flatMap(([k, v]) => (no.has(k) ? [] : [k, v]))];
    const i = last.findIndex((x) => sameRefs(x.parts, parts));
    const own = i < 0 ? { model, parts } : (last[i] as Known);
    // Naposledy použitý jde na konec, vypadává se od začátku.
    if (i >= 0) last.splice(i, 1);
    last.push(own);
    if (last.length > limit) last.shift();
    found.set(model, own.model);
    return own.model;
  };
}
