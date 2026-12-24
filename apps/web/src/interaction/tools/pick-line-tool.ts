// Stěna z čáry (pravidla-interakce: kontrolní seznam „vybrat čáru → stěna“; Revit „Vybrat čáry“):
// klik na líc existující stěny nebo na úsek 2D čáry (základ 22: čára, oblouk, řetězová čára, obrys šrafy)
// vytvoří novou stěnu po této čáře.
import { newWallParams } from '../../session/new-wall-height.ts';
import {
  draftSegmentAt,
  edgePath,
  pickFace,
  selectableWallGeometry,
  tessellate,
  type FaceHit,
  type Path,
} from '@bim-light/core';
import { FACE_PX, type Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';

export class PickLineTool implements Tool {
  readonly id = 'pickline';
  private hover: FaceHit | null = null;
  private line: Path | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni na čáru (líc stěny nebo 2D čáru); vznikne po ní nová stěna. Mezerník přehodí stranu, Esc končí.';
  }

  private face(p: PointerInfo) {
    return pickFace(selectableWallGeometry(this.s.model, this.s.view), p.world, this.s.viewport.px(FACE_PX));
  }

  /** Úsek 2D kresby podlaží pod kurzorem (když tam není líc stěny). */
  private draft(p: PointerInfo): Path | null {
    const owner = { kind: 'storey' as const, storeyId: this.s.view.storeyId };
    return draftSegmentAt(this.s.model, this.s.view, owner, p.world, this.s.viewport.px(FACE_PX));
  }

  move(p: PointerInfo) {
    this.hover = this.face(p);
    this.line = this.hover ? null : this.draft(p);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return this.s.setTool('select');
    const f = this.face(p);
    const g = f && selectableWallGeometry(this.s.model, this.s.view).find((x) => x.wallId === f.wallId);
    const path = f && g ? edgePath(g, f.face) : this.draft(p);
    if (!path) return;
    const s = this.s;
    s.run('wall.create', {
      storeyId: s.storeyId,
      typeId: s.wallTypeId,
      path,
      status: s.options.newStatus,
      side: s.wallSide,
      referenceLine: s.wallRefLine,
      autoCross: true,
      ...newWallParams(s),
    });
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    this.s.wallSide = this.s.wallSide === 'left' ? 'right' : 'left';
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const pts = this.line ? tessellate(this.line) : [];
    const lines = pts.slice(1).map((b, i) => [pts[i], b] as [typeof b, typeof b]);
    return { faces: this.hover ? [{ wallId: this.hover.wallId, face: this.hover.face }] : [], lines };
  }

  tracker() {
    return null;
  }
}
