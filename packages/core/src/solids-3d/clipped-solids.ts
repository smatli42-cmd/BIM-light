// Ořez a barva povrchů nad tělesy pohledu s pamětí (nálezy 55-1, 56-1): ořezový kvádr, rovina řezu a barva plochy
// podle povrchu. Každý převod si pamatuje výsledek po tělesech – totéž těleso dá totéž těleso.
import type { Model } from '../model/types.ts';
import type { View3d } from '../view-3d/types.ts';
import { cutSolids, exactCut } from './clip-plane.ts';
import { clipSolids } from './clip.ts';
import { keepSolids } from './item-mesh.ts';
import { sameList } from './same-data.ts';
import type { Solid } from './solids.ts';
import { surfaceColorSolids } from './surface-colors-3d.ts';

export type Solids = readonly Solid[];

/** Převod těles po jednom s pamětí; `key` = na čem převod kromě tělesa závisí. */
export class SolidMap {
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

export class ClippedSolids {
  private readonly box = new SolidMap();
  private readonly cut = new SolidMap();
  private readonly color = new SolidMap();

  of(model: Model, view: View3d, raw: Solids): Solids {
    const { sectionBox: box, cutPlane: cut } = view;
    const boxed = box ? this.box.map(raw, [box], (s) => clipSolids(s, box)) : raw;
    const done = cut && exactCut(cut) ? this.cut.map(boxed, [cut], (s) => cutSolids(s, cut)) : boxed;
    // Barva plochy podle povrchu (navrh-povrchove-srafy Rozhodl Code 23).
    return this.color.map(done, [model.materials, model.display], (s) => surfaceColorSolids(model, s));
  }
}
