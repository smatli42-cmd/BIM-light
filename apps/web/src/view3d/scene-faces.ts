// Barvy přetřených ploch a povrchové šrafy prvků ve 3D okně s pamětí po prvcích (nález 55-1). Počítají se z už
// oříznutých těles prvku; znovu jen, když se liší tělesa, vstupy prvku, materiály nebo vzhled.
import type { Id, Model, View3d } from '@bim-light/core';
import type { JointLines } from './joint-lines.ts';
import { keepItems } from './same-data.ts';
import { sameRefs, ViewLook } from './scene-inputs.ts';
import type { Solid } from './solids.ts';
import { paintedFaceSheets } from './surface-colors-3d.ts';
import { surfacePatternLines } from './surface-pattern-lines.ts';
import type { Sheet } from './surface-sheets.ts';

interface Faces {
  readonly key: readonly unknown[];
  readonly sheets: readonly Sheet[];
  readonly lines: readonly JointLines[];
}

/** Tělesa stavebních prvků po prvcích (nábytek a výplně otvorů přetírané plochy ani šrafy nemají). */
function byElement(model: Model, solids: readonly Solid[]): Map<Id, Solid[]> {
  const out = new Map<Id, Solid[]>();
  for (const s of solids) {
    if (!model.elements[s.elementId]) continue;
    const own = out.get(s.elementId);
    if (own) own.push(s);
    else out.set(s.elementId, [s]);
  }
  return out;
}

export class FaceScene {
  private readonly look = new ViewLook();
  private faces = new Map<Id, Faces>();

  /** Plochy přetření a čáry šraf; `tokens` = vstupy prvku (SolidScene.tokens). */
  content(
    model: Model,
    view: View3d,
    solids: readonly Solid[],
    tokens: (id: Id) => readonly unknown[],
  ): { sheets: Sheet[]; lines: JointLines[] } {
    const look = this.look.of(view);
    const next = new Map<Id, Faces>();
    for (const [id, own] of byElement(model, solids)) {
      const key = [look, model.elements[id], model.materials, model.display, ...tokens(id), ...own];
      const old = this.faces.get(id);
      next.set(
        id,
        old && sameRefs(old.key, key)
          ? old
          : {
              key,
              sheets: keepItems(old?.sheets, paintedFaceSheets(model, own)),
              lines: keepItems(old?.lines, surfacePatternLines(model, view, own)),
            },
      );
    }
    this.faces = next;
    const all = [...next.values()];
    return { sheets: all.flatMap((f) => f.sheets), lines: all.flatMap((f) => f.lines) };
  }
}
