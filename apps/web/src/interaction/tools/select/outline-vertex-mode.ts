// Úchyty uzlů stěny z obrysu (STAV-steny-tvar, jako uzly obrysu desky): tažení uzlu posune bod obrysu,
// oblouky úseků zůstanou (bulge). Klik nebo puštění potvrdí příkaz wall.setOutline (přichytává se, Alt vypne).
import { findWall, outlineAbsolute, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { SlabGripView } from '../../hits.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { ClickOrDrag } from './click-or-drag.ts';

/** Uzly obrysu jediné vybrané stěny z obrysu. */
export function wallOutlineGrips(s: Session): SlabGripView[] {
  const w = findWall(s.model, s.selection.single);
  if (!w?.outline || s.tool.id !== 'select') return [];
  return outlineAbsolute({ ...w, outline: w.outline }).points.map((p, index) => ({
    kind: 'wallOutline' as const,
    id: w.id,
    index,
    end: 'vertex' as const,
    at: s.viewport.toScreen(p),
  }));
}

export class WallOutlineVertexMode extends ClickOrDrag {
  readonly hint = 'Táhni uzel obrysu stěny; klik nebo puštění potvrdí. Alt vypne přichytávání.';
  private point: Vec2;
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly wallId: Id,
    private readonly index: number,
    start: PointerInfo,
  ) {
    super(s, start, true);
    this.point = start.world;
  }

  private params() {
    const w = findWall(this.s.model, this.wallId);
    if (!w?.outline) return null;
    const abs = outlineAbsolute({ ...w, outline: w.outline });
    const points = abs.points.map((p, i) => (i === this.index ? this.point : p));
    return { wallId: this.wallId, outline: { points, bulges: [...abs.bulges] } };
  }

  protected update(p: PointerInfo) {
    this.last = p;
    this.point = this.s.snap(p.world, { alt: p.alt, exclude: new Set([this.wallId]) }).point;
    const params = this.params();
    this.preview = params && this.moved ? this.s.editor.preview('wall.setOutline', params) : null;
  }

  protected finish() {
    this.done();
    this.preview = null;
    const params = this.params();
    if (params) this.s.run('wall.setOutline', params);
  }

  overlay(): Overlay {
    return this.preview ? { previewModel: this.preview, markers: [this.point] } : { markers: [this.point] };
  }
}
