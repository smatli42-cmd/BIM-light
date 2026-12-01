// Nástroj Schodiště (katalog-schodiste 45, Archicad schodiště základní čarou, Ardit nástroj Schodiště).
// Metoda Výstupní čárou: klik nástup, kliky lomy (podesta / zabíhavé podle „V zalomení“); jakmile se všechny
// stupně do čáry vejdou, schodiště se vytvoří samo (Enter / dvojklik dřív). Metoda Předvolba: klik nástup,
// druhý klik směr výstupu. Náhled = model po stejném příkazu (stair.create / stair.createPreset); tracker
// ukazuje stupně a kolik čáry chybí. Přichytávání, Shift = pravé úhly, Tab / čísla = délka a úhel.
import {
  allStairs,
  dist,
  stairGeometry,
  stepsLabel,
  trackerPoint,
  type Model,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { stairDefaults, stairLineParams, stairPresetParams } from '../../session/stair-defaults.ts';
import type { Session } from '../../session/session.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { lengthAngleFields } from './slab-tool-parts.ts';
import { snapLabel } from './wall-chain.ts';

const deg = (a: Vec2, b: Vec2) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/** Nové schodiště v náhledovém modelu (poslední podle id, které v původním modelu není). */
function newStair(before: Model, after: Model) {
  return allStairs(after).find((x) => !before.stairs[x.id]);
}

export class StairTool implements Tool {
  readonly id = 'stair';
  private pts: Vec2[] = [];
  private end: Vec2 | null = null;
  private snapRes: SnapResult | null = null;
  private last: PointerInfo | null = null;
  private length = 0;
  private angle = 0;
  private cache: { key: string; model: Model | null } | null = null;

  constructor(private readonly s: Session) {}

  private get preset() {
    return stairDefaults(this.s).method === 'preset';
  }

  hint(): string {
    if (this.preset)
      return this.pts.length
        ? 'Klikni směr výstupu prvního ramene (Shift pravé úhly). Esc zruší.'
        : 'Klikni nástup schodiště (střed první podstupnice). Tvar, otočení a šířku nastav v info boxu.';
    return this.pts.length
      ? 'Klikni lom nebo konec čáry; schodiště se vytvoří, až se stupně vejdou (Enter / dvojklik dřív, Backspace ubere bod, Esc zruší).'
      : 'Klikni nástup schodiště – začátek čáry (poloha čáry vlevo / osa / vpravo v info boxu).';
  }

  move(p: PointerInfo) {
    this.last = p;
    const from = this.pts[this.pts.length - 1] ?? null;
    this.snapRes = this.s.snap(p.world, { from, orthoOnly: p.shift, alt: p.alt });
    let e = this.snapRes.point;
    if (from) {
      const tr = trackerPoint(from, e, null, { length: this.s.typed.len, angle: this.s.typed.ang });
      this.length = tr.length;
      this.angle = tr.angleDeg;
      e = tr.point;
    }
    this.end = e;
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    this.move(p);
    this.place();
  }

  private place() {
    const e = this.end;
    if (!e) return;
    const last = this.pts[this.pts.length - 1];
    if (last && dist(last, e) < 10) return;
    clearTyped(this.s.typed);
    if (this.preset) {
      if (!last) return void (this.pts = [e]);
      this.finish(this.command());
      return;
    }
    this.pts.push(e);
    // Archicad: když se všechny stupně vejdou, schodiště je hotové.
    const g = this.previewGeometry(this.pts);
    if (this.pts.length >= 2 && g && g.layout.overflow === 0) this.finish(this.command(this.pts));
  }

  private finish(cmd: { name: string; params: unknown } | null) {
    if (!cmd) return;
    const r = this.s.run(cmd.name, cmd.params);
    if (r.ok) this.pts = [];
  }

  /** Příkaz pro dané body (výstupní čára) nebo nástup + kurzor (předvolba). */
  private command(points?: Vec2[]): { name: string; params: unknown } | null {
    if (this.preset) {
      const o = this.pts[0];
      if (!o || !this.end || dist(o, this.end) < 10) return null;
      return { name: 'stair.createPreset', params: stairPresetParams(this.s, o, deg(o, this.end)) };
    }
    const pts = points ?? (this.end ? [...this.pts, this.end] : this.pts);
    return pts.length >= 2 ? { name: 'stair.create', params: stairLineParams(this.s, pts) } : null;
  }

  private previewModel(cmd = this.command()): Model | null {
    if (!cmd) return null;
    const key = JSON.stringify(cmd);
    if (this.cache?.key !== key) this.cache = { key, model: this.s.editor.preview(cmd.name, cmd.params) };
    return this.cache.model;
  }

  private previewGeometry(points?: Vec2[]) {
    const m = this.previewModel(points ? this.command(points) : this.command());
    const st = m && newStair(this.s.model, m);
    const g = st && m ? stairGeometry(m, st) : null;
    return g && typeof g !== 'string' ? g : null;
  }

  up() {}

  dblclick() {
    if (!this.preset && this.pts.length >= 2) this.finish(this.command(this.pts));
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter' && this.pts.length) {
      if (this.preset || this.pts.length < 2) this.place();
      else this.finish(this.command(this.pts));
      return true;
    }
    if (k.key === 'Backspace' && this.pts.length) {
      this.pts.pop();
      return true;
    }
    if (this.pts.length && editTyped(this.s.typed, k.key, true)) {
      if (this.last) this.move(this.last);
      return true;
    }
    return false;
  }

  escape(): boolean {
    if (!this.pts.length) return false;
    this.pts = [];
    clearTyped(this.s.typed);
    return true;
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const snap = r?.snap && this.end ? { point: this.end, label: snapLabel(r) } : null;
    const chain = this.end ? [...this.pts, this.end] : this.pts;
    const lines = chain.slice(1).map((q, i) => [chain[i] as Vec2, q] as [Vec2, Vec2]);
    return { snap, guides: r?.guides ?? [], lines, markers: this.pts, previewModel: this.previewModel() };
  }

  tracker(): TrackerField[] | null {
    const from = this.pts[this.pts.length - 1];
    if (!from || !this.end) return null;
    const g = this.previewGeometry();
    const steps = g ? stepsLabel(g.steps.risers, g.steps.riser, g.steps.tread) : '–';
    const short = g ? Math.round(g.layout.overflow * g.steps.tread) : 0;
    const extra: TrackerField[] = [
      { label: 'Stupně', value: steps, active: false },
      ...(this.preset
        ? []
        : [{ label: 'Chybí', value: short > 0 ? `${short} mm` : 'nic', active: short === 0 }]),
    ];
    return [...lengthAngleFields(from, this.end, this.s.typed, this.length, this.angle), ...extra];
  }
}
