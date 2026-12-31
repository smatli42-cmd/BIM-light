// Nástroj Dělicí čára spádu (plocha-strecha P3, akceptační list 8; Revit Add Split Line, ale spádem): dva
// klikny do ploché střechy na aktivním podlaží → slab.addDrainageLine s druhem vybraným v sekci Spád
// (úžlabí, kontraspád, hřbet). Přichytí se k vpustem a k bodům modelu. Esc zruší rozpracovanou čáru.
import {
  allSlabs,
  dist,
  pointInSlab,
  slabDrains,
  type DrainageLineKind,
  type Slab,
  type Vec2,
} from '@bim-light/core';
import { SNAP_PX, type Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

const NAMES: Record<DrainageLineKind, string> = {
  valley: 'Úžlabí',
  counter: 'Kontraspád',
  ridge: 'Hřbet',
};

let nextKind: DrainageLineKind = 'valley';
/** Druh čáry pro příští spuštění nástroje (volí sekce Spád). */
export const setDrainageLineKind = (k: DrainageLineKind) => {
  nextKind = k;
};

export class DrainageLineTool implements Tool {
  readonly id = 'drainageLine';
  private readonly kind = nextKind;
  private first: { slab: Slab; p: Vec2 } | null = null;
  private at: Vec2 | null = null;
  private snapped: { point: Vec2; label: string } | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return this.first
      ? `${NAMES[this.kind]}: klikni na druhý konec čáry. Esc zruší.`
      : `${NAMES[this.kind]}: klikni na první konec čáry v ploché střeše (přichytí se k vpusti). Esc ukončí.`;
  }

  private roofAt(p: Vec2): Slab | null {
    return (
      allSlabs(this.s.model).find(
        (x) => x.storeyId === this.s.storeyId && x.slabFunction === 'roof' && pointInSlab(x, p),
      ) ?? null
    );
  }

  /** Bod s přichycením: nejdřív vpusti střechy, pak body modelu; Alt = volně, Shift = pravé úhly. */
  private point({ world: raw, alt, shift }: PointerInfo): Vec2 {
    const tol = this.s.viewport.px(SNAP_PX);
    const slab = this.first?.slab ?? this.roofAt(raw);
    const drain = !alt && slab && slabDrains(this.s.model, slab.id).find((d) => dist(d.point, raw) <= tol);
    if (drain) {
      this.snapped = { point: drain.point, label: 'vpusť' };
      return drain.point;
    }
    const r = this.s.snap(raw, { from: this.first?.p ?? null, orthoOnly: shift, alt });
    this.snapped = r.snap ? { point: r.point, label: r.snap.label ?? '' } : null;
    return r.point;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const q = this.point(p);
    if (!this.first) {
      const slab = this.roofAt(q);
      if (!slab) this.s.toast('Klikni do ploché střechy (deska s funkcí Střecha)', 'bad');
      else this.first = { slab, p: q };
      return;
    }
    const { slab, p: a } = this.first;
    this.first = null;
    this.s.run('slab.addDrainageLine', { slabId: slab.id, kind: this.kind, a, b: q });
  }

  move(p: PointerInfo) {
    this.at = this.point(p);
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  drawing = () => !!this.first;

  escape(): boolean {
    if (!this.first) return false;
    this.first = null;
    return true;
  }

  overlay(): Overlay {
    const lines = this.first && this.at ? [[this.first.p, this.at] as const] : [];
    return { lines, snap: this.snapped };
  }

  tracker(): readonly TrackerField[] | null {
    if (!this.first || !this.at) return null;
    return [
      { label: NAMES[this.kind], value: `${Math.round(dist(this.first.p, this.at))} mm`, active: true },
    ];
  }
}
