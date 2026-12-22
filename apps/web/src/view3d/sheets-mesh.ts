// Sítě povrchů místností (view3d/surface-sheets.ts): jedna síť na plochu, materiál podle barvy
// a průhlednosti (sdílený s tělesy, takže platí i rovina řezu). Barvy povrchů jen v režimu Materiály –
// bílý model, skica, skryté hrany a čárový je nekreslí. Plochy nejdou vybrat kliknutím (výběr trefí stěnu).
// Po změně modelu se síť plochy vymění, jen když se liší její tvar (nález 55-1).
import { BufferGeometry, Float32BufferAttribute, Group, LineSegments, type Material, Mesh } from 'three';
import type { RenderMode3d } from '@bim-light/core';
import type { JointLines } from './joint-lines.ts';
import { MM, type Materials } from './mesh.ts';
import { sameData } from './same-data.ts';
import type { Sheet } from './surface-sheets.ts';

interface Placed {
  readonly id: string;
  readonly positions: readonly number[];
}

type Drawn = Mesh<BufferGeometry, Material> | LineSegments<BufferGeometry, Material>;

/** Skupina sítí podle id plochy: co se nezměnilo, zůstane; co zmizelo, uvolní se. */
class PlacedLayer<T extends Placed> {
  readonly group = new Group();
  private items = new Map<string, { positions: readonly number[]; object: Drawn }>();

  constructor(
    private readonly make: (geo: BufferGeometry) => Drawn,
    private readonly dress: (object: Drawn, x: T, mats: Materials) => void,
  ) {}

  update(list: readonly T[], mats: Materials) {
    const next = new Map<string, { positions: readonly number[]; object: Drawn }>();
    for (const x of list) {
      const key = next.has(x.id) ? `${x.id}~${next.size}` : x.id;
      const old = this.items.get(key);
      const hit = old && sameData(old.positions, x.positions) ? old : null;
      const item = hit ?? { positions: x.positions, object: this.make(this.geometry(x.positions)) };
      this.dress(item.object, x, mats);
      next.set(key, item);
    }
    for (const [key, x] of this.items) if (next.get(key) !== x) x.object.geometry.dispose();
    this.items = next;
    this.group.clear();
    for (const x of next.values()) this.group.add(x.object);
  }

  private geometry(positions: readonly number[]): BufferGeometry {
    const geo = new BufferGeometry();
    const pos = Float32Array.from(positions, (v) => v * MM);
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return geo;
  }

  get objects(): readonly Drawn[] {
    return [...this.items.values()].map((x) => x.object);
  }
}

export class SheetLayer extends PlacedLayer<Sheet> {
  constructor() {
    super(
      (geo) => {
        geo.computeVertexNormals();
        return new Mesh<BufferGeometry, Material>(geo);
      },
      (mesh, s, mats) => {
        mesh.material = mats.face(s.color, s.opacity, true);
        mesh.userData = { sheet: s.id, roomId: s.roomId };
        mesh.receiveShadow = mats.look.shadows;
      },
    );
    this.group.userData = { sheets: true };
  }

  override update(sheets: readonly Sheet[], mats: Materials) {
    super.update(mats.look.mode === 'materials' ? sheets : [], mats);
  }
}

/** Režimy se spárami: materiály, bílý model, skryté hrany (Revit kreslí modelové šrafy i ve skrytých
 *  čarách); čárový by spáry ukazoval i skrz stěny a skica má vlastní kreslené hrany. */
export const JOINT_MODES: readonly RenderMode3d[] = ['materials', 'white', 'hidden-lines'];

/** Spáry obkladů a dlažeb: jedna síť úseček na plochu (view3d/joint-lines.ts), nejdou vybrat kliknutím. */
export class JointLayer extends PlacedLayer<JointLines> {
  constructor() {
    super(
      (geo) => {
        const lines = new LineSegments<BufferGeometry, Material>(geo);
        lines.raycast = () => {};
        return lines;
      },
      (lines, j, mats) => {
        lines.material = mats.joint(j.color);
        lines.userData = { joint: j.id, roomId: j.roomId, count: j.count };
      },
    );
    this.group.userData = { joints: true };
  }

  override update(joints: readonly JointLines[], mats: Materials) {
    super.update(JOINT_MODES.includes(mats.look.mode) ? joints : [], mats);
  }
}
