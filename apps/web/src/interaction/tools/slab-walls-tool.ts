// Nástroj Deska, metoda „podle stěn“ (D2; Revit „Podlaha – Vybrat stěny“): klik na stěnu ji přidá do
// obrysu (znovu = ubere), Enter / dvojklik do volna / pravé tlačítko desku vytvoří. Shift+klik na stěnu =
// deska po celém obvodu prostoru u kliknuté strany (návrh deska-sleduje-stěny 3.3 bod 2, kouzelná hůlka).
// Čára stěny a odsazení z info boxu; obrys počítá jádro (slab.create s walls).
import {
  selectableWallGeometry,
  wallLoop,
  wallsAt,
  type Id,
  type Model,
  type Slab,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { slabCreateParams } from '../../session/slab-defaults.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class SlabWallsTool implements Tool {
  readonly id = 'slab';
  private picked: Id[] = [];
  private hover: Id | null = null;
  /** Bod pod kurzorem, když je stisknutý Shift (náhled celého obvodu). */
  private around: Vec2 | null = null;
  private aroundOf: Id | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return this.picked.length < 2
      ? 'Klikni na stěny kolem desky (znovu klik stěnu ubere). Shift+klik na stěnu = celý obvod.'
      : 'Klikni další stěnu; Enter, dvojklik do volna nebo pravé tlačítko vytvoří desku. Esc zruší výběr stěn.';
  }

  private wallAt(p: PointerInfo): Id | null {
    const s = this.s;
    return wallsAt(selectableWallGeometry(s.model, s.view), p.world, s.viewport.px(2))[0] ?? null;
  }

  private params(walls: Record<string, unknown>) {
    const { reference, offset } = this.s.slab;
    return { ...slabCreateParams(this.s), walls: { ...walls, reference, offset } };
  }

  /** Model s novou deskou (náhled), nebo null, když stěny obrys netvoří. */
  private preview(): { model: Model; slab: Slab } | null {
    const walls =
      this.around && this.hover
        ? { loopOf: this.hover, point: this.around }
        : this.picked.length >= 2
          ? { wallIds: this.picked }
          : null;
    if (!walls) return null;
    const m = this.s.editor.preview('slab.create', this.params(walls));
    const slab = m && Object.values(m.elements).find((e) => !this.s.model.elements[e.id]);
    return m && slab?.category === 'slab' ? { model: m, slab } : null;
  }

  private create() {
    if (this.picked.length < 2) return;
    if (this.s.run('slab.create', this.params({ wallIds: this.picked })).ok) this.picked = [];
  }

  /** Bod obvodu se drží, dokud vede ke stejnému obvodu: náhled desky se nepočítá při každém pohybu (DS2-2). */
  private steady(wallId: Id, p: Vec2): Vec2 {
    const { model, storeyId, editor, options } = this.s;
    // Stav nových prvků a varianta editoru – stejně hledá obvod příkaz slab.create.
    const loop = (q: Vec2) => wallLoop(model, storeyId, options.newStatus, editor.variant, wallId, q);
    const was = this.around;
    return was && this.aroundOf === wallId && loop(was) === loop(p) ? was : ((this.aroundOf = wallId), p);
  }

  move(p: PointerInfo) {
    this.hover = this.wallAt(p);
    this.around = p.shift && this.hover ? this.steady(this.hover, p.world) : null;
  }

  down(p: PointerInfo) {
    if (p.button === 2) return this.create();
    if (p.button !== 0) return;
    const id = this.wallAt(p);
    if (!id) return;
    if (p.shift) {
      if (this.s.run('slab.create', this.params({ loopOf: id, point: p.world })).ok) this.picked = [];
      return;
    }
    this.picked = this.picked.includes(id) ? this.picked.filter((w) => w !== id) : [...this.picked, id];
  }

  up() {}

  dblclick() {
    this.create();
  }

  key(k: KeyInfo): boolean {
    if (k.key !== 'Enter' || !this.picked.length) return false;
    this.create();
    return true;
  }

  escape(): boolean {
    if (!this.picked.length) return false;
    this.picked = [];
    return true;
  }

  overlay(): Overlay {
    const pv = this.preview();
    const hover = this.hover && !this.picked.includes(this.hover) ? [this.hover] : [];
    return { hover, ghosts: pv ? [pv.slab.outline] : [], selected: this.picked };
  }

  tracker(): readonly TrackerField[] | null {
    if (this.around && this.hover)
      return [{ label: 'Obvod', value: this.preview() ? 'celý' : 'neuzavírá prostor', active: false }];
    if (!this.picked.length) return null;
    const ok = this.preview() !== null;
    return [
      { label: 'Stěny', value: String(this.picked.length), active: false },
      ...(this.picked.length >= 2 && !ok ? [{ label: '', value: 'obrys se neuzavře', active: false }] : []),
    ];
  }
}
