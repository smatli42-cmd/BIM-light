// Vložit ze schránky (Ctrl+V, Ctrl+D): náhled se nese na myši, klik vloží. Stěny přes wall.paste, výběr
// všech druhů a skupiny přes selection.copy (skupina = nová instance Propojená / Samostatná). Obojí vkládá
// do podlaží aktivního pohledu (revize 50-1: selection.copy dostane storeyId).
import { add, leftNormal, mul, norm, pickIdsOf, sub, type Vec2 } from '@bim-light/core';
import type { Overlay } from '../../types.ts';
import { typeThickness } from '../wall-links.ts';
import { PointCommand } from './base.ts';
import { groupUi, selectIds } from '../../../session/groups.ts';

export class PasteTool extends PointCommand {
  readonly id = 'paste';
  protected readonly steps = ['Klikni na místo vložení (přichytává se). Esc ruší.'];

  protected click(p: Vec2) {
    const c = this.s.clipboard;
    if (!c) return this.s.setTool('select');
    if (c.sel) {
      const r = this.s.run('selection.copy', this.selParams(p));
      this.s.setTool('select');
      if (r.ok) selectIds(this.s, r.created);
      return;
    }
    const r = this.s.run('wall.paste', {
      storeyId: this.s.storeyId,
      walls: c.walls,
      connections: c.connections,
      vector: sub(p, c.base),
    });
    this.s.setTool('select');
    if (r.ok) this.s.selection.only('wallIds', pickIdsOf(this.s.model, r.created).wallIds ?? []);
  }

  private selParams(p: Vec2) {
    const c = this.s.clipboard;
    const groups = groupUi(this.s).linked ? 'linked' : 'independent';
    return { ...c?.sel, vector: c ? sub(p, c.base) : { x: 0, y: 0 }, groups, storeyId: this.s.storeyId };
  }

  protected preview(): Overlay {
    const c = this.s.clipboard;
    if (!c || !this.cur) return {};
    if (c.sel) return { previewModel: this.s.editor.preview('selection.copy', this.selParams(this.cur)) };
    const v = sub(this.cur, c.base);
    const ghosts = c.walls.map((w) => {
      const a = add(w.path.start, v);
      const b = add(w.path.end, v);
      const t = typeThickness(this.s.model, w.typeId) * (w.side === 'left' ? 1 : -1);
      const n = mul(leftNormal(norm(sub(b, a))), t);
      return [a, b, add(b, n), add(a, n)];
    });
    return { ghosts };
  }
}
