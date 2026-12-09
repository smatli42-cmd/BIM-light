// Navázání hrany desky na zvolenou stěnu (místní nabídka hrany › Navázat na stěnu…): klik na stěnu hranu
// naváže (slab.setEdgeLink), náhled ukazuje, kam se přesune. Esc nebo pravé tlačítko zruší.
import { edgePolylines, findSlab, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { wallsUnder } from './under.ts';

export class SlabEdgePickMode implements Mode {
  active = true;
  readonly hint = 'Klikni na stěnu, ke které se má hrana desky navázat. Esc zruší.';
  private wall: Id | null = null;

  constructor(
    private readonly s: Session,
    private readonly slabId: Id,
    private readonly edge: number,
  ) {}

  private params(wallId: Id) {
    return { slabId: this.slabId, edge: this.edge, wallId };
  }

  move(p: PointerInfo) {
    this.wall = wallsUnder(this.s, p)[0] ?? null;
  }

  down(p: PointerInfo): boolean {
    if (p.button !== 0) {
      this.escape();
      return true;
    }
    this.move(p);
    if (!this.wall) this.s.toast('Tady není stěna – klikni na stěnu, nebo Esc.', 'bad');
    else if (this.s.run('slab.setEdgeLink', this.params(this.wall)).ok) this.active = false;
    return true;
  }

  up() {}

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    const slab = findSlab(this.s.model, this.slabId);
    const pts = slab ? (edgePolylines(slab)[this.edge] ?? []) : [];
    const lines = pts.slice(1).map((b, i): [Vec2, Vec2] => [pts[i] as Vec2, b]);
    if (!this.wall) return { lines };
    const previewModel = this.s.editor.preview('slab.setEdgeLink', this.params(this.wall));
    return { lines, hover: [this.wall], previewModel };
  }
}
