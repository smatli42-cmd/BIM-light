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
} from '@bim-light/core';
import { traceSnapId } from './screen.ts';
import type { Session } from './session.ts';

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
    grid: s.options.grid || s.screen.step || null,
    ...o,
    // Ortho F8 obrací Shift (AutoCAD), polární úhly F10 (ED2).
    orthoOnly: (o.orthoOnly ?? false) !== s.screen.ortho,
    polar: s.screen.polar,
    tolerance,
    // Přichytávání vypnuté ve spodní liště = jako trvale držený Alt (krok kurzoru zůstává).
    disabled: (o.alt ?? o.disabled ?? false) || !s.screen.snap,
    cycle: s.snapCycle,
  });
  return s.screen.guides ? r : { ...r, guides: [] };
}
