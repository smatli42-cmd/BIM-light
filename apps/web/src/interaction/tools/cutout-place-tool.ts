// Umístění nového výřezu pracovní desky kliknutím (připomínka uživatele 2026-12-13 / 2, druhé kolo): info box
// desky › Přidat výřez zapne nástroj; u kurzoru je náhled obdélníku s výchozím rozměrem, přichytí se k hranám
// desky, bokům a osám skříněk a hranám jiných výřezů (Alt vypne). Klik do desky = cutout.add a výřez je zvolený
// (dočasné kóty k hranám), klik mimo desku nic nepoloží a řekne proč; Esc konec beze změny.
import { cutoutSnap, type Cutout, type Model, type Vec2 } from '@bim-light/core';
import { cutoutPlacing, pickCutout } from '../../session/cutout-pick.ts';
import type { Session } from '../../session/session.ts';
import { SNAP_PX } from '../../session/session.ts';
import type { Overlay, PointerInfo, Tool } from '../types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export class CutoutPlaceTool implements Tool {
  readonly id = 'cutoutPlace';
  private at: Vec2 | null = null;
  private label: string | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni do desky, kam má výřez přijít; přichytí se k hranám desky, osám skříněk a jiným výřezům (Alt volně). Esc konec.';
  }

  private params(at: Vec2) {
    const p = cutoutPlacing();
    return (
      p && {
        worktopId: p.worktopId,
        x: r1(at.x),
        y: r1(at.y),
        width: p.width,
        depth: p.depth,
        radius: p.radius,
      }
    );
  }

  move(p: PointerInfo) {
    const q = this.params(p.world);
    if (!q) return;
    const ghost: Cutout = {
      id: '~nový',
      shape: 'rect',
      x: q.x,
      y: q.y,
      width: q.width,
      depth: q.depth,
      radius: q.radius,
      angle: 0,
    };
    const tol = p.alt ? 0 : this.s.viewport.px(SNAP_PX);
    const snap = cutoutSnap(this.s.model, { worktopId: q.worktopId }, ghost, { x: 0, y: 0 }, tol);
    this.at = { x: q.x + snap.delta.x, y: q.y + snap.delta.y };
    this.label = snap.label;
  }

  /** Náhled po umístění – počítá se jen pro nové místo nebo nový model (ne při každém překreslení). */
  private cache: { key: string; model: Model; out: Model | null } | null = null;

  private preview(): Model | null {
    const q = this.at && this.params(this.at);
    if (!q) return null;
    const key = `${q.x},${q.y}`;
    if (this.cache?.key !== key || this.cache.model !== this.s.model)
      this.cache = { key, model: this.s.model, out: this.s.editor.preview('cutout.add', q) };
    return this.cache.out;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return this.s.setTool('select');
    this.move(p);
    const q = this.at && this.params(this.at);
    if (!q) return this.s.setTool('select');
    if (!this.preview()) return this.s.toast('Výřez musí ležet v desce – klikni do desky.', 'bad');
    const before = new Set((this.s.model.worktops[q.worktopId]?.cutouts ?? []).map((c) => c.id));
    this.s.run('cutout.add', q);
    const added = this.s.model.worktops[q.worktopId]?.cutouts?.find((c) => !before.has(c.id));
    this.s.setTool('select');
    this.s.selection.only('worktopIds', [q.worktopId]);
    if (added) pickCutout(this.s, q.worktopId, added.id);
  }

  up() {}

  key(): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const m = this.preview();
    const snap = this.at && this.label ? { point: this.at, label: this.label } : null;
    return { previewModel: m, snap, markers: this.at ? [this.at] : [] };
  }

  tracker() {
    return null;
  }
}
