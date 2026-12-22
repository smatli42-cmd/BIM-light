// Přesun (M) a Kopie (K) pro všechny prvky výběru (pravidla-interakce: Přesun a kopie s pomocnou čarou):
// základní bod → pomocná čára ke kurzoru (po 15°, rovnoběžně / kolmo k hranám, k úchytům i originálu) →
// cíl klikem, nebo napsaná vzdálenost (Tab úhel) a Enter. V půdorysu z = 0, v okně řezu rovina řezu. Kopie: režim zůstane, každý
// další klik / číslo = další kopie (od originálu, nebo od poslední kopie – volba v panelu), Esc končí.
// Každá operace = jeden příkaz selection.move / selection.copy (jeden krok Undo). Celé skupiny se kopírují
// jako nové instance (Propojená / Samostatná podle volby v panelu).
import type { Vec2 } from '@bim-light/core';
import type { Overlay } from '../../types.ts';
import { PointCommand } from './base.ts';
import { groupCopyParam } from '../../../session/groups.ts';
import { isStill } from './space.ts';

export class MoveTool extends PointCommand {
  readonly id: 'move' | 'copy' = 'move';
  protected override polar = true;
  protected readonly steps = [
    'Klikni základní bod přesunu (přichytí se ke středu výběru, rohům a hranám prvků). Esc ruší.',
    'Klikni na cíl, nebo napiš vzdálenost (Tab = úhel) a Enter. Pomocná čára drží 15° a hrany prvků.',
  ];

  protected override typedLabel() {
    return 'Vzdálenost';
  }

  /** Odkud i kam se přichytí ke středu výběru, středům prvků, rohům a hranám jako u Otočit. */
  protected override snapsToSelection() {
    return true;
  }

  /** Vektor posunu od základního bodu v rovině zadání (v půdorysu bez svislé složky). */
  protected vector(p: Vec2) {
    return this.space.vector(this.points[0] as Vec2, p);
  }

  protected click(p: Vec2) {
    if (!this.points[0]) return this.next(p);
    const vector = this.vector(p);
    if (isStill(vector)) return;
    if (this.s.run('selection.move', { ...this.sel, vector }).ok) this.s.setTool('select');
  }

  protected command(): 'selection.move' | 'selection.copy' {
    return 'selection.move';
  }

  protected preview(): Overlay {
    const from = this.from();
    if (!this.points[0] || !from || !this.cur) return {};
    const v = this.vector(this.cur);
    const params = {
      ...this.sel,
      vector: v,
      ...(this.command() === 'selection.copy' && groupCopyParam(this.s)),
    };
    const previewModel = isStill(v) ? null : this.s.editor.preview(this.command(), params);
    return { previewModel, lines: [[from, this.cur]] };
  }
}

export class CopyTool extends MoveTool {
  override readonly id = 'copy';
  private lastPoint: Vec2 | null = null;
  private copies = 0;
  protected override readonly steps = [
    'Klikni základní bod kopírování (přichytí se ke středu výběru, rohům a hranám prvků). Esc ruší.',
    'Klikni na cíl kopie, nebo napiš vzdálenost (Tab = úhel) a Enter. Další klik = další kopie, Esc končí.',
  ];

  /** Pomocná čára vede od základního bodu, nebo od poslední kopie (volba „Další kopie od“). */
  protected override from(): Vec2 | null {
    if (this.s.options.copyFrom === 'last' && this.lastPoint) return this.lastPoint;
    return this.points[0] ?? null;
  }

  protected override command(): 'selection.copy' {
    return 'selection.copy';
  }

  protected override click(p: Vec2) {
    if (!this.points[0]) return this.next(p);
    const vector = this.vector(p);
    if (isStill(vector)) return;
    if (!this.s.run('selection.copy', { ...this.sel, vector, ...groupCopyParam(this.s) }).ok) return;
    this.copies++;
    this.lastPoint = p;
    this.s.typed.len = '';
    this.s.typed.ang = '';
  }

  override escape(): boolean {
    if (this.copies) return (this.s.setTool('select'), true);
    return super.escape();
  }
}
