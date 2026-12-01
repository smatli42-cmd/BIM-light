// Mezipaměť pro přichytávání (výkon při pohybu myši): geometrie stěn a obrysy desek a otvorů podlaží,
// i 2D kresba; přepočítá se jen po změně modelu, podlaží nebo vyloučených prvků. S trasováním i prvky odkazu (jiné podlaží).
import {
  snapGeometry,
  snapDrafts,
  snapOutlines,
  snapTrace,
  type SnapTrace,
  type Id,
  type Model,
  type SnapDraft,
  type SnapOutline,
  type WallGeometry,
} from '@bim-light/core';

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
