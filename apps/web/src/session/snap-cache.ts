// Mezipaměť pro přichytávání (výkon při pohybu myši): geometrie stěn a obrysy desek a otvorů podlaží,
// i 2D kresba; přepočítá se jen po změně modelu, podlaží nebo vyloučených prvků. S trasováním i prvky odkazu (jiné podlaží).
import {
  resolveSnap,
  snapGeometry,
  snapDrafts,
  snapOutlines,
  snapTrace,
  type SnapTrace,
  type Id,
  type Model,
  type SnapDraft,
  type SnapOptions,
  type SnapOutline,
  type SnapResult,
  type Vec2,
  type WallGeometry,
  cursorStep,
  footingSnapOutlines,
  furnitureSnap,
  type SnapFurniture,
  type View,
  ROUND_STEP,
  roundTo,
} from '@bim-light/core';
import { directionReach } from './direction-reach.ts';
import { planTextRows } from './plan-text-snap.ts';
import { traceSnapId } from './screen.ts';
import { objectSnapOn, osnapOption } from './osnap.ts';
import { SNAP_PX, type Session } from './session.ts';

export interface SnapData {
  readonly geoms: WallGeometry[];
  /** Volby pro resolveSnap: obrysy desek, střech a trámů podlaží a odkaz trasování (null = bez odkazu). */
  readonly options: {
    readonly outlines: SnapOutline[];
    readonly trace: SnapTrace | null;
    /** 2D kresba podlaží (základ 22). */
    readonly drafts: SnapDraft[];
  };
}

export class SnapCache {
  private last: { model: Model; key: string; data: SnapData } | null = null;

  get(
    model: Model,
    storeyId: Id,
    exclude?: ReadonlySet<Id>,
    traceId: Id | null = null,
    footings = false,
  ): SnapData {
    const key = `${footings}|${storeyId}|${traceId ?? ''}|${exclude ? [...exclude].sort().join(',') : ''}`;
    if (!this.last || this.last.model !== model || this.last.key !== key) {
      const data = {
        geoms: snapGeometry(model, storeyId, exclude),
        options: {
          outlines: [
            ...snapOutlines(model, storeyId, exclude),
            ...(footings ? footingSnapOutlines(model, storeyId, exclude) : []),
          ],
          trace: traceId ? snapTrace(model, traceId) : null,
          drafts: snapDrafts(model, { kind: 'storey', storeyId }, exclude),
        },
      };
      this.last = { model, key, data };
    }
    return this.last.data;
  }

  private pieces: { model: Model; view: View; key: string; list: SnapFurniture[] } | null = null;

  /** Nábytek viditelný v pohledu; přepočítá se po změně modelu, pohledu nebo vyloučených prvků. */
  furniture(model: Model, view: View, exclude?: ReadonlySet<Id>): SnapFurniture[] {
    const key = exclude ? [...exclude].sort().join(',') : '';
    const p = this.pieces;
    if (p && p.model === model && p.view === view && p.key === key) return p.list;
    const list = furnitureSnap(model, view, exclude);
    this.pieces = { model, view, key, list };
    return list;
  }
}

/** Základy chytají, kde jsou vidět: v jejich půdorysu a při kreslení základů (tam jsou čárkovaně). */
const snapsFootings = (s: Session): boolean =>
  s.view.kind === 'foundation' ||
  s.tool.id === 'footing' ||
  s.tool.id === 'footingPad' ||
  s.tool.id === 'footingOpening';

export type SnapRequest = Partial<SnapOptions> & {
  alt?: boolean;
  /** Výška vkládaného nebo taženého textu (mm papíru): bod se chytá i účařím (plan-text-snap.ts). */
  textHeight?: number | undefined;
  /** Napsané číslo je vzdálenost od původního místa úchopu, ne délka od `from`: dosah směru platí i při psaní. */
  typedFromGrip?: boolean;
};

/** Přichytí bod podle voleb sezení (vyčleněno ze session.ts); `tolerance` je v mm modelu. */
export function snapPoint(
  s: Session,
  cache: SnapCache,
  raw: Vec2,
  o: SnapRequest,
  tolerance: number,
): SnapResult {
  const c = cache.get(s.model, s.storeyId, o.exclude, traceSnapId(s), snapsFootings(s));
  const r = resolveSnap(c.geoms, raw, {
    ...c.options,
    furniture: cache.furniture(s.model, s.view, o.exclude),
    ...gridOptions(s, tolerance),
    ...o,
    ...(o.textHeight !== undefined && planTextRows(s, c, raw, o.textHeight, tolerance, o.exclude)),
    // Ortho F8 obrací Shift (AutoCAD), polární úhly F10 (ED2).
    orthoOnly: (o.orthoOnly ?? false) !== s.screen.ortho,
    polar: s.screen.polar,
    directionReach: directionReach(o.typedFromGrip ? undefined : s.typed, tolerance / SNAP_PX),
    tolerance,
    // Přichytávání vypnuté ve spodní liště = jako trvale držený Alt (krok kurzoru zůstává).
    disabled: o.alt ?? o.disabled ?? false,
    // F3 vypne jen úchop objektů, krok rastru F9 platí dál; sada úchopů F3 (osnap.ts).
    ...(!objectSnapOn(s) && { noObjects: true }),
    ...osnapOption(s),
    cycle: s.snapCycle,
  });
  return s.screen.guides ? r : { ...r, guides: [] };
}

/** Rozteč rastru půdorysu po F9, když rastr nemá rozteč (mm). */
const GRID_SNAP_DEFAULT = 100;

/**
 * Rastr a krok kurzoru (standard ručního kreslení 2.10). Přichytává k rastru jen krok rastru F9 (zobrazení F7
 * ne); bez F9 se volný bod zaokrouhlí jen pod hranicí viditelnosti (`cursorStep`).
 */
export function gridOptions(s: Session, tolerance: number): Partial<SnapOptions> {
  const roundStep = cursorStep(ROUND_STEP, SNAP_PX / tolerance);
  if (!s.screen.gridSnap) return { grid: null, roundStep };
  return { grid: s.options.grid || s.screen.step || GRID_SNAP_DEFAULT, gridLock: true, roundStep };
}

/** Krok polohy myši na modelu (mm) v přiblížení půdorysu: 10 mm, při velkém zvětšení jemnější. */
export const modelStep = (s: Session): number => cursorStep(ROUND_STEP, 1 / s.viewport.px(1));

/** Bod vkládaného kusu bez přichycení (vpusť, přepad, střešní okno, vikýř) na krok myši; Alt = přesně pod kurzorem. */
export function modelPoint(s: Session, p: { readonly world: Vec2; readonly alt: boolean }): Vec2 {
  if (p.alt) return p.world;
  const step = modelStep(s);
  return { x: roundTo(p.world.x, step), y: roundTo(p.world.y, step) };
}
