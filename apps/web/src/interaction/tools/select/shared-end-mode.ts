// Tah konce společného dílu v hlavním půdorysu (A5d akceptační list 6 „v editoru i v hlavním půdorysu“,
// standard-rucni-kresleni 2.3–2.12): vybraný díl má na koncích úchopy; tah se promítne na osu sestavy
// (alongShared), přichytí k hranám kusů a lícům stěn (Alt vypne), číslo = odsazení, Enter / puštění potvrdí
// jediným příkazem assembly.updateSharedPart (jeden krok Zpět). Během tahu jen náhled příkazu (s.editor.preview).
import {
  alongShared,
  dragSharedEnd,
  sharedEndGrips,
  type Id,
  type Model,
  type SharedEndDrag,
} from '@bim-light/core';
import { flag } from '../../../flags.ts';
import type { Session } from '../../../session/session.ts';
import type { SlabGripView } from '../../hits.ts';
import { trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag } from './click-or-drag.ts';
import { SNAP_PX } from './cabinet-ops.ts';

/** Úchopy konců jediného vybraného společného dílu (jen s přepínačem editor-sestavy). */
export function sharedEndGripViews(s: Session): SlabGripView[] | null {
  const ids = s.selection.of('cabinetIds');
  if (!flag('editor-sestavy') || ids.length !== 1) return null;
  const grips = sharedEndGrips(s.model, ids[0] as Id);
  if (!grips.length) return null;
  return grips.map((g, index) => ({
    kind: 'sharedEnd' as const,
    id: ids[0] as Id,
    index,
    end: 'vertex' as const,
    at: s.viewport.toScreen(g.at),
  }));
}

export class SharedEndMode extends ClickOrDrag {
  readonly hint =
    'Táhni konec dílu, nebo na úchop klikni a veď ho myší. Číslo + Enter zadá odsazení, Esc zruší; Alt vypne přichytávání.';
  private r: SharedEndDrag | null = null;
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly id: Id,
    private readonly end: 'start' | 'end',
    start: PointerInfo,
  ) {
    super(s, start, true);
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const x = alongShared(this.s.model, this.id, p.world);
    const typed = this.typedValue();
    const exact = typed === null ? {} : { exact: { field: 'offset' as const, value: typed } };
    const tol = this.s.viewport.px(SNAP_PX);
    this.r =
      x === null ? null : dragSharedEnd(this.s.model, this.id, this.end, x, { tol, free: p.alt, ...exact });
    // Úchop zvednutý klikem (tlačítko puštěné bez tahu) vede náhled i bez držení myši.
    const ok = this.r && !this.r.error && (this.moved || !this.dragging || typed !== null);
    this.preview = ok && this.r ? this.s.editor.preview('assembly.updateSharedPart', this.r.params) : null;
  }

  protected finish() {
    this.done();
    this.preview = null;
    if (this.r && !this.r.error) this.s.run('assembly.updateSharedPart', this.r.params);
  }

  tracker(): TrackerField[] | null {
    if (!this.r) return null;
    const sgn = this.r.offset > 0 ? '+' : '';
    return [
      { label: 'Odsazení', value: sgn + trackerMm(this.r.offset), active: true },
      { label: 'Délka', value: trackerMm(this.r.length), active: false },
    ];
  }

  overlay(): Overlay {
    const g = this.r?.snap && sharedEndGrips(this.s.model, this.id).find((q) => q.end === this.end);
    const snap = g && this.r?.snap ? { point: g.at, label: this.r.snap.label } : null;
    return { previewModel: this.preview, snap };
  }
}
