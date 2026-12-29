// Otočit (R), Zrcadlit (F) (pravidla-interakce: Příkazy nad výběrem; základ 25: pohne se vybrané, navazující
// stěny se natáhnou). Všechny druhy prvků přes selection.transform; celé skupiny = umístění instance nebo
// nová instance Propojená / Samostatná (Skupiny prvků 4). Samotné otvory zrcadlí opening.mirror.
// Přesun a Kopie pro všechny prvky: move-copy-tools.ts.
import { add, dot, mul, norm, rotate, sub, type Vec2 } from '@bim-light/core';
import type { Overlay, PointerInfo } from '../../types.ts';
import { PointCommand } from './base.ts';
import { turnAngle } from './rotate-center.ts';
import { groupCopyParam } from '../../../session/groups.ts';
import type { Session } from '../../../session/session.ts';
import type { SelectionIds } from '@bim-light/core';

type Shape = { rotate: { center: Vec2; angleDeg: number } } | { mirror: { a: Vec2; b: Vec2 } };

/** Parametry selection.transform pro celý výběr (i volba kopie skupin). */
const params = (s: Session, sel: SelectionIds, t: Shape, copy: boolean) => ({
  ...sel,
  ...t,
  copy,
  ...(copy && groupCopyParam(s)),
});

const DEG = 180 / Math.PI;

/**
 * Otočení: střed, výchozí směr, koncový směr (nebo napsaný úhel). Kopie = volba nebo Ctrl. Střed se přichytí
 * ke středu výběru a bodům vybraných prvků, úhel po kroku z nastavení přichytávání (pokyn 2026-12-12).
 */
export class RotateTool extends PointCommand {
  readonly id = 'rotate';
  protected get steps(): readonly string[] {
    return [
      'Klikni střed otáčení (přichytí se ke středu výběru, rohům a hranám prvků).',
      'Klikni výchozí směr, nebo napiš úhel (kladný = proti směru hodin) a Enter.',
      `Klikni koncový směr (po ${this.s.screen.rotateStep}°, Shift = volně), nebo napiš úhel a Enter. ` +
        'Ctrl / volba Kopie = otočit kopii.',
    ];
  }

  protected override typedLabel() {
    return 'Úhel';
  }

  protected override rotating() {
    return true;
  }

  private angle(): number {
    const typed = this.typedNumber();
    if (typed !== null) return typed;
    const [c, r] = this.points;
    if (!c || !r || !this.cur) return 0;
    return turnAngle(this.s, c, r, this.cur, this.last);
  }

  protected override liveValue() {
    return `${String(this.angle()).replace('.', ',')}°`;
  }

  protected click(p: Vec2, info: PointerInfo) {
    const typed = this.typedNumber();
    if (!this.points.length) return this.next(p);
    if (this.points.length === 1 && typed === null) return this.next(p);
    this.apply(info.ctrl);
  }

  private apply(ctrl: boolean) {
    const center = this.points[0] as Vec2;
    const angleDeg = this.angle();
    const copy = this.s.options.copy || ctrl;
    const turn = Math.abs(angleDeg) > 1e-6;
    if (turn)
      this.s.run('selection.transform', params(this.s, this.sel, { rotate: { center, angleDeg } }, copy));
    this.s.setTool('select');
  }

  protected preview(): Overlay {
    const c = this.points[0];
    if (!c || !this.cur) return {};
    const lines: [Vec2, Vec2][] = [[c, this.cur]];
    if (this.points[1]) lines.push([c, this.points[1]]);
    if (this.points.length < 2 && this.typedNumber() === null) return { lines };
    const a = this.angle() / DEG;
    const t = { rotate: { center: c, angleDeg: this.angle() } };
    const previewModel = this.s.editor.preview('selection.transform', params(this.s, this.sel, t, false));
    return { lines, ghosts: this.ghosts((q) => rotate(q, c, a)), previewModel };
  }
}

/** Zrcadlení podle osy ze dvou bodů; vznikne kopie, Shift+klik původní stěny nahradí. */
export class MirrorTool extends PointCommand {
  readonly id = 'mirror';
  protected readonly steps = [
    'Klikni první bod osy zrcadlení (přichytí se ke středu výběru, rohům a hranám prvků).',
    'Klikni druhý bod osy. Vznikne zrcadlená kopie všeho vybraného; Shift+klik originál nahradí.',
  ];

  /** Osa se nejčastěji vede hranou nebo středem vybraného kusu – stejné body jako u Přesunu a Kopie. */
  protected override snapsToSelection() {
    return true;
  }

  private get onlyOpenings() {
    return this.openingIds.length > 0 && Object.keys(this.sel).join() === 'openingIds';
  }

  protected click(p: Vec2, info: PointerInfo) {
    const a = this.points[0];
    if (!a) return this.next(p);
    // Druhý klik na stejné místo osu nedá: příkaz čeká na jiný bod.
    if (Math.hypot(p.x - a.x, p.y - a.y) < 0.5) return;
    if (this.onlyOpenings)
      this.s.run('opening.mirror', { openingIds: this.openingIds, a, b: p, copy: !info.shift });
    else this.s.run('selection.transform', params(this.s, this.sel, { mirror: { a, b: p } }, !info.shift));
    this.s.setTool('select');
  }

  protected preview(): Overlay {
    const a = this.points[0];
    if (!a || !this.cur) return {};
    const d = norm(sub(this.cur, a));
    const m = (q: Vec2) => add(a, sub(mul(d, 2 * dot(sub(q, a), d)), sub(q, a)));
    // Jedno Zrcadlit pro celý výběr (osnap, ED 46): náhled celého výsledku včetně 2D kresby, jako Otočit.
    if (!this.onlyOpenings && Math.hypot(this.cur.x - a.x, this.cur.y - a.y) > 0.5) {
      const t = { mirror: { a, b: this.cur } };
      const previewModel = this.s.editor.preview('selection.transform', params(this.s, this.sel, t, true));
      return { lines: [[a, this.cur]], previewModel };
    }
    return { lines: [[a, this.cur]], ghosts: this.ghosts(m) };
  }
}
