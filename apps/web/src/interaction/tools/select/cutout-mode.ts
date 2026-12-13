// Tažení výřezu pracovní desky v půdorysu (připomínka uživatele 2026-12-13 / 2, vzor Revit / Archicad): stisk
// do ručního výřezu vybrané desky ho zvolí (dočasné kóty od hran), tažení ho posune s přichycením na hrany
// desky, boky a osy skříněk a hrany jiných výřezů (Alt vypne); puštění = cutout.update (jeden krok Zpět).
import { cutoutSnap, type Model, type Vec2 } from '@bim-light/core';
import { cutoutAt, pickCutout, pickedCutout } from '../../../session/cutout-pick.ts';
import type { Session } from '../../../session/session.ts';
import { SNAP_PX } from '../../../session/session.ts';
import { flag } from '../../../flags.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

class CutoutDragMode implements Mode {
  active = true;
  readonly hint = 'Táhni výřez; přichytí se k hranám desky, osám skříněk a jiným výřezům (Alt vypne)';
  private dragging = false;
  private delta: Vec2 = { x: 0, y: 0 };
  private label: string | null = null;

  constructor(
    private readonly s: Session,
    private readonly worktopId: string,
    private readonly cutoutId: string,
    private readonly start: PointerInfo,
  ) {}

  private cutout() {
    return pickedCutout(this.s)?.c ?? null;
  }

  move(p: PointerInfo) {
    const far = Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX;
    if (!this.dragging && far) this.dragging = true;
    const c = this.cutout();
    if (!this.dragging || !c) return;
    const raw = { x: p.world.x - this.start.world.x, y: p.world.y - this.start.world.y };
    const tol = p.alt ? 0 : this.s.viewport.px(SNAP_PX);
    const snap = cutoutSnap(this.s.model, { worktopId: this.worktopId }, c, raw, tol);
    this.delta = snap.delta;
    this.label = snap.label;
  }

  private params() {
    const c = this.cutout();
    if (!c) return null;
    const at = { x: r1(c.x + this.delta.x), y: r1(c.y + this.delta.y) };
    return { worktopId: this.worktopId, cutoutId: this.cutoutId, ...at };
  }

  up() {
    this.active = false;
    const q = this.params();
    if (this.dragging && q && Math.hypot(this.delta.x, this.delta.y) > 0.05) this.s.run('cutout.update', q);
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    const q = this.dragging ? this.params() : null;
    if (!q) return {};
    const m: Model | null = this.s.editor.preview('cutout.update', q);
    const snap = this.label ? { point: { x: q.x, y: q.y }, label: this.label } : null;
    return { previewModel: m, snap };
  }
}

/**
 * Stisk do výřezu vybrané desky: zvolí ho a vrátí tažení; jinde zvolený výřez zruší (undefined) – kromě stisku
 * na čáru kóty (`onLine`), ta se táhne a výřez zůstane zvolený.
 */
export function pressCutout(s: Session, p: PointerInfo, onLine = false): Mode | undefined {
  if (!flag('e4e')) return undefined;
  const hit = cutoutAt(s, p.world);
  if (!hit) {
    if (!onLine && pickedCutout(s)) pickCutout(s, '', null);
    return undefined;
  }
  pickCutout(s, hit.worktopId, hit.c.id);
  return new CutoutDragMode(s, hit.worktopId, hit.c.id, p);
}
