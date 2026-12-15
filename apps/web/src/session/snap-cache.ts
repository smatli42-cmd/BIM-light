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
  ROUND_STEP,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import { traceSnapId } from './screen.ts';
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

  get(model: Model, storeyId: Id, exclude?: ReadonlySet<Id>, traceId: Id | null = null): SnapData {
    const key = `${storeyId}|${traceId ?? ''}|${exclude ? [...exclude].sort().join(',') : ''}`;
    if (!this.last || this.last.model !== model || this.last.key !== key) {
      const data = {
        geoms: snapGeometry(model, storeyId, exclude),
        options: {
          outlines: snapOutlines(model, storeyId, exclude),
          trace: traceId ? snapTrace(model, traceId) : null,
          drafts: snapDrafts(model, { kind: 'storey', storeyId }, exclude),
        },
      };
      this.last = { model, key, data };
    }
    return this.last.data;
  }
}

export type SnapRequest = Partial<SnapOptions> & { alt?: boolean };

/** Přichytí bod podle voleb sezení (vyčleněno ze session.ts); `tolerance` je v mm modelu. */
export function snapPoint(
  s: Session,
  cache: SnapCache,
  raw: Vec2,
  o: SnapRequest,
  tolerance: number,
): SnapResult {
  const c = cache.get(s.model, s.storeyId, o.exclude, traceSnapId(s));
  const r = resolveSnap(c.geoms, raw, {
    ...c.options,
    ...gridOptions(s, tolerance),
    ...o,
    // Ortho F8 obrací Shift (AutoCAD), polární úhly F10 (ED2).
    orthoOnly: (o.orthoOnly ?? false) !== s.screen.ortho,
    polar: s.screen.polar,
    tolerance,
    // Přichytávání vypnuté ve spodní liště = jako trvale držený Alt (krok kurzoru zůstává).
    disabled: (o.alt ?? o.disabled ?? false) || (!s.screen.snap && !flag('ed2')),
    // ED2: F3 vypne jen úchop objektů, krok rastru F9 platí dál.
    ...(flag('ed2') && !s.screen.snap && { noObjects: true }),
    cycle: s.snapCycle,
  });
  return s.screen.guides ? r : { ...r, guides: [] };
}

/** Rozteč rastru půdorysu po F9, když rastr nemá rozteč (mm). */
const GRID_SNAP_DEFAULT = 100;

/**
 * Rastr a krok kurzoru (standard ručního kreslení 2.10). S ed2 přichytává k rastru jen krok rastru F9 (zobrazení
 * F7 ne); bez F9 se volný bod zaokrouhlí jen pod hranicí viditelnosti (`cursorStep`). Bez ed2 dnešní chování.
 */
function gridOptions(s: Session, tolerance: number): Partial<SnapOptions> {
  if (!flag('ed2')) return { grid: s.options.grid || s.screen.step || null };
  const roundStep = cursorStep(ROUND_STEP, SNAP_PX / tolerance);
  if (!s.screen.gridSnap) return { grid: null, roundStep };
  return { grid: s.options.grid || s.screen.step || GRID_SNAP_DEFAULT, gridLock: true, roundStep };
}
