// Povrchy a spáry místností ve 3D okně s pamětí (nález 55-1): plochy místností se počítají znovu, jen když se
// změnila stavba, místnosti nebo vzhled pohledu (ne nábytek a anotace), a nezměněná plocha zůstane tímž objektem.
// Filtr (stěny, podlaží, výběr) a ořez kvádrem a řezem se dělají až nad výsledkem.
import { viewShows, type CutPlane3d, type Id, type Model, type View3d } from '@bim-light/core';
import type { Box3D } from './clip.ts';
import { boxPlanes, cutSegments } from './clip-mesh.ts';
import { cutTriangles, exactCut } from './clip-plane.ts';
import { clipTriangles } from './clip-triangles.ts';
import { roomJoints, type JointLines } from './joint-lines.ts';
import { keepItems, sameList } from './same-data.ts';
import { NOT_BUILT, partsWithout, sameRefs, ViewLook } from './scene-inputs.ts';
import { shownModel } from './scene-shown.ts';
import { roomSheets, wanted, type PlacedSheet, type Sheet, type SheetFilter } from './surface-sheets.ts';

/** Filtr povrchů 3D pohledu: zobrazené stěny, podlaží, výběr F4 nebo izolace. */
function sheetFilter(model: Model, view: View3d, only: ReadonlySet<Id> | null): SheetFilter {
  const t = view.temporary;
  const walls = new Set(
    shownModel(model, view)
      .walls.filter((w) => viewShows(model, view, w.id))
      .map((w) => w.id),
  );
  const storeys = view.storeyIds ? new Set(view.storeyIds) : null;
  const isolated = t?.mode === 'isolate' ? new Set(t.elementIds) : null;
  return { walls, storeys, only: only ?? isolated };
}

interface Cuts {
  readonly box: Box3D | null;
  readonly plane: CutPlane3d | null;
}

type Placed = Sheet | JointLines;

/** Ořez ploch a čar s pamětí po kusech; bez ořezu tytéž kusy. */
class PlacedClip {
  private cuts: Cuts = { box: null, plane: null };
  private done = new WeakMap<Placed, Placed>();

  setCuts(cuts: Cuts) {
    if (sameList([this.cuts], [cuts])) return;
    this.cuts = cuts;
    this.done = new WeakMap();
  }

  private triangles = (p: readonly number[]) => {
    const { box, plane } = this.cuts;
    const inBox = box ? clipTriangles(p, box) : [...p];
    return plane ? cutTriangles(inBox, plane) : inBox;
  };

  private lines = (p: readonly number[]) => {
    const { box, plane } = this.cuts;
    const planes = [...(box ? boxPlanes(box) : []), ...(plane ? [plane] : [])];
    return planes.reduce<number[]>((q, pl) => cutSegments(q, pl), [...p]);
  };

  private each<T extends Placed>(list: readonly T[], clip: (p: readonly number[]) => number[]): readonly T[] {
    if (!this.cuts.box && !this.cuts.plane) return list;
    return list
      .map((x) => {
        const old = this.done.get(x) as T | undefined;
        const out = old ?? { ...x, positions: clip(x.positions) };
        this.done.set(x, out);
        return out;
      })
      .filter((x) => x.positions.length > 0);
  }

  sheets = (list: readonly Sheet[]) => this.each(list, this.triangles);
  joints = (list: readonly JointLines[]) => this.each(list, this.lines);
}

interface RoomContent {
  readonly sheets: readonly PlacedSheet[];
  readonly joints: readonly JointLines[];
}

export class RoomScene {
  private readonly look = new ViewLook();
  private inputs: readonly unknown[] | undefined;
  private rooms = new Map<Id, RoomContent>();
  private readonly clip = new PlacedClip();

  /** Povrchy a spáry pohledu po filtru a ořezu. */
  content(model: Model, view: View3d, only: ReadonlySet<Id> | null, box: Box3D | null) {
    this.update(model, view);
    this.clip.setCuts({ box, plane: view.cutPlane && exactCut(view.cutPlane) ? view.cutPlane : null });
    const all = [...this.rooms.values()];
    const placed = all.flatMap((r) => r.sheets);
    // Filtr prochází stěny – jen když je co filtrovat.
    const filter = placed.length ? sheetFilter(model, view, only) : null;
    const shown = filter ? placed.filter((x) => wanted(x, filter)).map((x) => x.sheet) : [];
    const ids = new Set(shown.map((x) => x.id));
    const joints = all.flatMap((r) => r.joints).filter((j) => ids.has(j.id));
    return { sheets: this.clip.sheets(shown), joints: this.clip.joints(joints) };
  }

  private update(model: Model, view: View3d) {
    const inputs = [this.look.of(view), ...partsWithout(model, NOT_BUILT)];
    if (sameRefs(this.inputs, inputs)) return;
    this.inputs = inputs;
    const next = new Map<Id, RoomContent>();
    for (const r of Object.values(model.rooms)) {
      if (!r.coverings) continue;
      const old = this.rooms.get(r.id);
      next.set(r.id, {
        sheets: keepItems(old?.sheets, roomSheets(model, view, r)),
        joints: keepItems(old?.joints, roomJoints(model, view, r)),
      });
    }
    this.rooms = next;
  }
}
