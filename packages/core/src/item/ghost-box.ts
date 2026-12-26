// Obrys kusu pro náhled pod kurzorem a výběr v editoru: zadní a přední (u ležícího spodní a horní) čtyřúhelník
// v prostoru. Na ploše otočený stejně jako hotový kus, takže náhled a výsledek leží na sobě.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { faceFrame } from './face-frame.ts';
import { spotPoint } from './face-spot.ts';
import { itemFrame, itemShape, itemTemplateOf, itemToPlan, ownShape } from './frame.ts';
import { faceOf, isUpright, type FaceMount } from './mount-types.ts';
import { panelRing } from './panel-area.ts';
import { backMounted } from './pose.ts';
import { mirroredU } from './side-face.ts';
import { softLift } from './soft-lift.ts';
import type { Item } from './types.ts';

export interface GhostBox {
  /** U plochy hostitele (u volného kusu zadní strana). */
  readonly back: readonly Vec3[];
  readonly front: readonly Vec3[];
}

function onFace(m: Model, it: Item, mount: FaceMount): GhostBox | null {
  const f = faceFrame(m, mount.host, mount.side, mount.u);
  const s = ownShape(m, it);
  const t = itemTemplateOf(m, it);
  if (!f || !s || !t) return null;
  const up = isUpright(mount.side);
  const flat = !up && !backMounted(t);
  const [w, h, thick] = flat ? [s.width, s.depth, s.height] : [s.width, s.height, s.depth];
  const angle = up && mirroredU(f) ? -mount.angle : mount.angle;
  const ring = panelRing({ u: mount.u, v: mount.v, angle }, w, h);
  const at = (out: number) => ring.map((p) => spotPoint(f, mount.side, p.x, p.y, out));
  const foam = softLift(m, it, mount);
  return { back: at(foam), front: at(foam + thick) };
}

/** Kvádr kusu v prostoru; null = kus nemá tvar nebo jeho plocha zanikla. */
export function ghostBox(m: Model, it: Item): GhostBox | null {
  const face = faceOf(it);
  if (face) return onFace(m, it, face);
  const s = itemShape(m, it);
  if (!s) return null;
  const f = itemFrame(m, it, s.width);
  const at = (y: number) =>
    (
      [
        [0, 0],
        [s.width, 0],
        [s.width, s.height],
        [0, s.height],
      ] as const
    ).map(([x, z]) => ({ ...itemToPlan(f, x, y), z: f.z0 + z }));
  return { back: at(0), front: at(s.depth) };
}
