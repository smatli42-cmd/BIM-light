// Pole (P): lineární (základní bod → poloha první kopie / poslední kopie, nebo napsaná vzdálenost) nebo
// radiální (střed → výchozí směr → úhel mezi kopiemi). Počet, druh pole a rozteč / celková délka se
// nastavují v panelu. Lineární pole jde pro všechny druhy prvků přes společný příkaz selection.copyArray
// (pravidla-interakce: přesun a kopie 5, např. 6 × 4200 podél pomocné čáry); radiální jen se stěnami.
import { rotate, type Vec2, type WallTransform } from '@bim-light/core';
import type { Overlay } from '../../types.ts';
import { PointCommand } from './base.ts';
import { turnAngle } from './rotate-center.ts';
import { groupCopyParam } from '../../../session/groups.ts';
import { isStill } from './space.ts';

const DEG = 180 / Math.PI;

export class ArrayTool extends PointCommand {
  readonly id = 'array';
  protected override polar = true;

  /** Druh pole z panelu; v okně řezu jen lineární (radiální otáčí v půdorysu). */
  private get radialMode(): boolean {
    return this.s.options.arrayRadial && this.space.plan;
  }

  protected override get steps(): readonly string[] {
    return this.radialMode
      ? [
          'Radiální pole: klikni střed. Počet nastav v panelu vpravo.',
          'Klikni výchozí směr.',
          'Klikni směr první kopie, nebo napiš úhel mezi kopiemi a Enter.',
        ]
      : [
          'Klikni základní bod pole. Počet a rozteč / celkovou délku nastav v panelu vpravo.',
          this.s.options.arrayMode === 'distribute'
            ? 'Klikni na polohu poslední kopie, nebo napiš celkovou délku (Tab = úhel) a Enter.'
            : 'Klikni na polohu první kopie, nebo napiš rozteč (Tab = úhel) a Enter.',
        ];
  }

  protected override typedLabel() {
    return this.radialMode ? 'Úhel' : 'Vzdálenost';
  }

  /** Otočení kopií radiálního pole (jen stěny). */
  private transforms(): WallTransform[] | null {
    const n = Math.max(2, Math.round(this.s.options.arrayCount));
    const out: WallTransform[] = [];
    const step = this.radialStep();
    const center = this.points[0];
    if (step === null || !center) return null;
    for (let i = 1; i < n; i++) out.push({ kind: 'rotate', center, angleDeg: step * i });
    return out;
  }

  private radialStep(): number | null {
    const typed = this.typedNumber();
    if (typed !== null && this.points.length >= 1) return typed;
    const [c, r] = this.points;
    if (!c || !r || !this.cur) return null;
    return turnAngle(this.s, c, r, this.cur, this.last);
  }

  /** Radiální pole: střed se přichytí jako u Otočit (pokyn uživatele 2026-12-12). */
  protected override rotating() {
    return this.radialMode;
  }

  protected override liveValue() {
    if (!this.radialMode) return super.liveValue();
    return `${String(this.radialStep() ?? 0).replace('.', ',')}°`;
  }

  /** Lineární pole přes obecný příkaz: vektor rozteče (nebo celé délky) a počet kopií. */
  private arrayParams() {
    const base = this.points[0];
    if (!base || !this.cur || this.radialMode) return null;
    const count = Math.max(2, Math.round(this.s.options.arrayCount)) - 1;
    return {
      ...this.sel,
      vector: this.space.vector(base, this.cur),
      count,
      mode: this.s.options.arrayMode,
      ...groupCopyParam(this.s),
    };
  }

  /** Radiální pole umí jen stěny (wall.copy s otočením). */
  private get radial() {
    return this.radialMode && this.ids.length > 0;
  }

  protected click(p: Vec2) {
    const need = this.radialMode ? 2 : 1;
    const typed = this.typedNumber() !== null || this.typedNumber('ang') !== null;
    if (this.points.length < need && !(typed && this.points.length >= 1)) return this.next(p);
    if (this.radialMode && !this.radial) this.s.toast('Radiální pole jde zatím jen se stěnami.', 'bad');
    else if (this.radial) {
      const transforms = this.transforms();
      if (transforms?.length) this.s.run('wall.copy', { wallIds: this.ids, transforms });
    } else {
      const params = this.arrayParams();
      if (params && isStill(params.vector)) return;
      if (params) this.s.run('selection.copyArray', params);
    }
    this.s.setTool('select');
  }

  protected preview(): Overlay {
    const params = this.arrayParams();
    const base = this.points[0];
    const line: [Vec2, Vec2][] = base && this.cur ? [[base, this.cur]] : [];
    if (params) return { previewModel: this.s.editor.preview('selection.copyArray', params), lines: line };
    const ts = this.points.length < 2 && this.typedNumber() === null ? null : this.transforms();
    if (!ts || !this.radial) return {};
    const ghosts = ts.flatMap((t) =>
      this.ghosts((q) => (t.kind === 'rotate' ? rotate(q, t.center, t.angleDeg / DEG) : q)),
    );
    return { ghosts };
  }
}
