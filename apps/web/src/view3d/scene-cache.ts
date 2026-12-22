// Obsah 3D okna s pamětí (nálezy 55-1, 56-1): z modelu a 3D pohledu složí tělesa, povrchy, spáry a šrafy a po změně
// přepočítá jen to, čeho se týká. Každý převod těles (úprava skupiny, ořezový kvádr, řez, barva povrchu) si pamatuje
// výsledek po tělesech: totéž těleso dá totéž těleso, takže ho grafická karta (gpu-scene.ts) nechá být.
import type { Id, Model, View3d } from '@bim-light/core';
import { clipSolids } from './clip.ts';
import { cutSolids, exactCut } from './clip-plane.ts';
import type { JointLines } from './joint-lines.ts';
import { editedSolids, revealSolids, unhiddenView, type RevealColors } from './reveal.ts';
import { keepSolids } from './item-mesh.ts';
import { sameList } from './same-data.ts';
import { FaceScene } from './scene-faces.ts';
import { RoomScene } from './scene-rooms.ts';
import { SolidScene } from './scene-solids.ts';
import type { Solid } from './solids.ts';
import { surfaceColorSolids } from './surface-colors-3d.ts';
import type { Sheet } from './surface-sheets.ts';

type Solids = readonly Solid[];

/** Převod těles po jednom s pamětí; `key` = na čem převod kromě tělesa závisí. */
class SolidMap {
  private key: readonly unknown[] = [];
  private done = new WeakMap<Solid, Solids>();
  private last: Solids = [];

  map(solids: Solids, key: readonly unknown[], convert: (one: Solids) => Solids): Solids {
    if (!sameList(this.key, key)) {
      this.key = key;
      this.done = new WeakMap();
    }
    const each = (s: Solid) => {
      const out = this.done.get(s) ?? convert([s]);
      this.done.set(s, out);
      return out;
    };
    return (this.last = keepSolids(this.last, solids.flatMap(each)));
  }
}

export interface SceneInput {
  readonly model: Model;
  readonly view: View3d;
  readonly openCabinets: boolean;
  /** Prvky upravované skupiny (ostatní šedou `grey`); null = skupina se neupravuje. */
  readonly edited: ReadonlySet<Id> | null;
  readonly grey: string;
  /** Zobrazit skryté prvky: barvy; null = vypnuto. */
  readonly reveal: RevealColors | null;
}

export interface SceneContent {
  /** Tělesa před ořezem (nabídka Ořez z nich bere rozměr). */
  readonly raw: Solids;
  readonly solids: Solids;
  readonly sheets: readonly Sheet[];
  readonly joints: readonly JointLines[];
}

export class SceneCache {
  private readonly scene = new SolidScene();
  private readonly rooms = new RoomScene();
  private readonly faces = new FaceScene();
  private readonly edit = new SolidMap();
  private readonly box = new SolidMap();
  private readonly cut = new SolidMap();
  private readonly color = new SolidMap();

  build(x: SceneInput): SceneContent {
    const { model, view } = x;
    const raw = this.raw(x);
    const solids = this.clipped(model, view, raw);
    if (x.reveal) return { raw, solids, sheets: [], joints: [] };
    const rooms = this.rooms.content(model, view, null, view.sectionBox);
    const faces = this.faces.content(model, view, solids, (id) => this.scene.tokens(id));
    return {
      raw,
      solids,
      sheets: [...rooms.sheets, ...faces.sheets],
      joints: [...rooms.joints, ...faces.lines],
    };
  }

  private raw(x: SceneInput): Solids {
    const { model, view, edited, openCabinets } = x;
    const storeys = view.storeyIds ? new Set(view.storeyIds) : null;
    // Zobrazit skryté prvky: tělesa i se skrytými, skryté červeně, ostatní bledě (reveal.ts).
    if (x.reveal) {
      const all = this.scene.solids(model, unhiddenView(view), { storeys, openCabinets });
      return revealSolids(model, view, all, x.reveal);
    }
    const all = this.scene.solids(model, view, { storeys, openCabinets });
    if (!edited) return all;
    return this.edit.map(all, [[...edited], x.grey], (s) => editedSolids(s, edited, x.grey));
  }

  private clipped(model: Model, view: View3d, raw: Solids): Solids {
    const { sectionBox: box, cutPlane: cut } = view;
    const boxed = box ? this.box.map(raw, [box], (s) => clipSolids(s, box)) : raw;
    const done = cut && exactCut(cut) ? this.cut.map(boxed, [cut], (s) => cutSolids(s, cut)) : boxed;
    // Barva plochy podle povrchu (navrh-povrchove-srafy Rozhodl Code 23).
    return this.color.map(done, [model.materials, model.display], (s) => surfaceColorSolids(model, s));
  }
}
