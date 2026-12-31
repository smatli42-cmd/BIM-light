// Vybourat úsek stěny (plán stěn Z10): první klik na stěnu = začátek úseku, druhý = konec; úsek mezi
// nimi dostane stav „bourání“ (příkaz wall.demolishPart, stejně jako AI). Body se přichytávají, délku úseku
// podél stěny jde napsat a potvrdit Enterem (zkušební stavby 4-2).
import {
  findWall,
  type Id,
  nearestOnPath,
  paramOf,
  pathLength,
  pointAt,
  selectableWallGeometry,
  type Vec2,
  wallsAt,
} from '@bim-light/core';
import type { KeyInfo, Overlay } from '../../types.ts';
import { clearTyped } from '../../../session/ui-state.ts';
import type { TypedField } from '../../../session/typed-check.ts';
import { PointCommand } from './base.ts';

export class DemolishTool extends PointCommand {
  readonly id = 'demolish';
  private first: { wallId: Id; at: Vec2 } | null = null;
  protected readonly steps = [
    'Klikni na stěnu na začátku úseku, který se bude bourat.',
    'Klikni na konec úseku na téže stěně, nebo napiš délku a Enter. Esc zruší.',
  ];

  override hint() {
    return this.steps[this.first ? 1 : 0] ?? '';
  }

  protected override typedLabel() {
    return this.first ? 'Délka' : null;
  }

  override typedFields(): readonly TypedField[] | null {
    return this.first ? [{ name: 'Délka', rule: 'nonzero' }] : null;
  }

  /** Konec úseku na stěně: u myši, nebo v napsané délce od začátku směrem k myši. */
  private end(p: Vec2): Vec2 | null {
    const w = this.first && findWall(this.s.model, this.first.wallId);
    if (!w || !this.first) return null;
    const at = nearestOnPath(w.path, p).point;
    const typed = this.typedNumber();
    if (typed === null) return at;
    const from = paramOf(w.path, this.first.at);
    const step = typed / pathLength(w.path);
    const t = paramOf(w.path, at) < from ? from - step : from + step;
    return t < -1e-6 || t > 1 + 1e-6 ? null : pointAt(w.path, t);
  }

  protected override liveValue(): string {
    const w = this.first && findWall(this.s.model, this.first.wallId);
    const to = this.cur && this.end(this.cur);
    if (!w || !this.first || !to) return '';
    return String(
      Math.round(Math.abs(paramOf(w.path, to) - paramOf(w.path, this.first.at)) * pathLength(w.path)),
    );
  }

  private wallUnder(p: Vec2): Id | null {
    const raw = this.last?.world ?? p;
    return wallsAt(selectableWallGeometry(this.s.model, this.s.view), raw, this.s.viewport.px(6))[0] ?? null;
  }

  protected click(p: Vec2) {
    const id = this.first?.wallId ?? this.wallUnder(p);
    const w = findWall(this.s.model, id);
    if (!w) return;
    if (!this.first) {
      const at = nearestOnPath(w.path, p).point;
      this.first = { wallId: w.id, at };
      this.points = [at];
      return;
    }
    const to = this.end(p);
    if (!to) return void this.s.toast('Úsek přesahuje konec stěny – napiš menší délku.', 'bad');
    if (this.s.run('wall.demolishPart', { wallId: w.id, from: this.first.at, to }).ok) this.escape();
  }

  override drawing = () => !!this.first;

  /** Backspace mimo psaní vrátí začátek úseku (standard ručního kreslení 2.12). */
  override key(k: KeyInfo): boolean {
    if (k.key === 'Backspace' && this.s.typed.len === '') return this.escape();
    return super.key(k);
  }

  override escape(): boolean {
    if (!this.first) return false;
    this.first = null;
    this.points = [];
    clearTyped(this.s.typed);
    return true;
  }

  protected preview(): Overlay {
    if (!this.first) return {};
    const to = this.cur && this.end(this.cur);
    return { hover: [this.first.wallId], markers: to ? [this.first.at, to] : [this.first.at] };
  }
}
