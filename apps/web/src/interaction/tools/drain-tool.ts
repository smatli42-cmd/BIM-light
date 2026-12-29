// Nástroj Vpusť (plocha-strecha P1): klik do desky s funkcí Střecha
// na aktivním podlaží osadí vpusť příkazem drain.place; spádová vrstva se hned přepočte (obrácené jehlany
// k vpustem). Nástroj zůstane aktivní pro další vpusti, Esc ukončí.
import { allSlabs, pointInSlab, type Slab, type Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { modelPoint } from '../../session/snap-cache.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class DrainTool implements Tool {
  readonly id = 'drain';
  private at: Vec2 | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni do ploché střechy (deska s funkcí Střecha), kam má přijít vpusť. Spád se přepočte sám. Esc ukončí.';
  }

  /** Nejvyšší deska s funkcí Střecha na aktivním podlaží pod bodem. */
  private roofAt(p: Vec2): Slab | null {
    const hit = allSlabs(this.s.model).filter(
      (x) => x.storeyId === this.s.storeyId && x.slabFunction === 'roof' && pointInSlab(x, p),
    );
    return hit.sort((a, b) => b.topOffset - a.topOffset)[0] ?? null;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const slab = this.roofAt(p.world);
    if (!slab) {
      this.s.toast('Klikni do ploché střechy (deska s funkcí Střecha)', 'bad');
      return;
    }
    this.s.run('drain.place', { slabId: slab.id, points: [modelPoint(this.s, p)] });
  }

  move(p: PointerInfo) {
    this.at = modelPoint(this.s, p);
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const slab = this.at ? this.roofAt(this.at) : null;
    if (!slab) return {};
    const previewModel = this.s.editor.preview('drain.place', { slabId: slab.id, points: [this.at] });
    return { previewModel, tempDims: newElementTempViews(this.s, previewModel) };
  }

  tracker(): readonly TrackerField[] | null {
    if (!this.at) return null;
    const ok = !!this.roofAt(this.at);
    return [{ label: 'Vpusť', value: ok ? 'klik osadí' : 'mimo plochou střechu', active: ok }];
  }
}
