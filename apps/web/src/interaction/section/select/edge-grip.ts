// Úchopy hran v okně řezu (pokyn uživatele 2026-11-27; základ 25, Revit „shape handles“, Archicad horké body):
// vybraná stěna, deska, otvor a střecha mají úchop na horní a spodní hraně. Tažení (nebo klik a druhý klik)
// posune jen uchopenou hranu; přichytí se k úrovním podlaží a hranám ostatních prvků (Alt vypne), číslo
// v trackeru jde napsat (Enter), Esc zruší. Model mění jen příkaz element.setEdgeLevel (stejně jako AI).
import {
  edgeMeasure,
  roundTo,
  sectionGrips,
  sectionSnapLevels,
  snapLevel,
  type Id,
  type Model,
  type Primitive,
  type SectionGrip,
  type SnapLevel,
  type Vec2,
} from '@bim-light/core';
import { AUX } from '../../../render/overlay.ts';
import { sectionDrawing } from '../../../render/drawings.ts';
import { objectSnapOn } from '../../../session/osnap.ts';
import { isNumberKey } from '../../../session/ui-state.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, PointerInfo, TrackerField } from '../../types.ts';
import { lineOf, type SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

const GRIP_PX = 6;
const SNAP_PX = 8;
/** Nad tolik vybraných prvků se úchopy neukazují. */
const MAX_IDS = 30;

let cache: { model: Model; key: string; grips: SectionGrip[] } | null = null;

/** Úchopy vybraných prvků (stěny, desky, otvory, ref. čára střechy), které řez ukazuje. */
export function edgeGrips(sp: SectionSpace): SectionGrip[] {
  const { s, sec } = sp;
  const sel = s.selection;
  const ids: Id[] = [...sel.walls, ...sel.slabs, ...sel.openings, ...sel.roofs];
  if (!sec || !ids.length || ids.length > MAX_IDS) return [];
  const key = `${sec.id}|${ids.join()}`;
  if (cache?.model !== s.model || cache.key !== key)
    cache = { model: s.model, key, grips: sectionGrips(s.model, sec, ids) };
  return cache.grips;
}

export function edgeGripAt(sp: SectionSpace, p: Vec2): SectionGrip | null {
  const tol = sp.px(GRIP_PX);
  return edgeGrips(sp).find((g) => Math.abs(g.u - p.x) <= tol && Math.abs(g.z - p.y) <= tol) ?? null;
}

/** Trojúhelník úchopu: horní hrana hrotem nahoru, spodní dolů (směr tažení). */
export function edgeGripMark(sp: SectionSpace, g: SectionGrip): Primitive {
  const h = sp.px(GRIP_PX);
  const dir = g.edge === 'top' ? 1 : -1;
  return {
    kind: 'fill',
    polygon: [
      { x: g.u - h, y: g.z },
      { x: g.u + h, y: g.z },
      { x: g.u, y: g.z + dir * h * 1.4 },
    ],
    color: AUX,
    transparency: 0,
    source: { role: 'úchop', elementId: g.elementId },
  };
}

export class EdgeGripMode implements Mode {
  active = true;
  readonly hint = 'Táhni hranu na novou výšku, nebo napiš číslo a Enter. Alt vypne přichytávání, Esc zruší.';
  private readonly levels: SnapLevel[];
  private z: number;
  private snap: SnapLevel | null = null;
  private moved = false;
  /** Úchop zůstal po kliku bez tažení: další klik nebo Enter dokončí. */
  private clicked = false;
  private typed = '';
  private ghost: { z: number; model: Model; prims: Primitive[] } | null = null;

  constructor(
    private readonly sp: SectionSpace,
    private readonly grip: SectionGrip,
    private readonly start: PointerInfo,
  ) {
    this.z = grip.z;
    this.levels = sp.sec ? sectionSnapLevels(sp.s.model, sp.sec, grip.elementId) : [];
  }

  move(p: PointerInfo) {
    const { screen: a } = this.start;
    this.moved ||= Math.hypot(p.screen.x - a.x, p.screen.y - a.y) > DRAG_PX;
    if (!this.moved && !this.clicked) return;
    const on = !p.alt && objectSnapOn(this.sp.s);
    this.snap = on ? snapLevel(this.levels, p.world.y, this.sp.px(SNAP_PX)) : null;
    this.z = this.snap ? this.snap.z : roundTo(p.world.y);
  }

  up() {
    if (this.moved) this.finish();
    else this.clicked = true;
  }

  down(p: PointerInfo): boolean {
    if (p.button === 2) this.escape();
    else if (p.button === 0 && this.clicked) this.finish();
    return true;
  }

  private get measure() {
    return edgeMeasure(this.sp.s.model, this.grip.elementId, this.grip.edge);
  }

  /** Výška z napsaného čísla (hodnota trackeru: výška, parapet, odsazení…), jinak z myši. */
  private get target(): number {
    const n = Number(this.typed.replace(',', '.'));
    if (this.typed === '' || this.typed === '-' || !Number.isFinite(n)) return this.z;
    return this.measure.ref + n;
  }

  private get params() {
    return { elementId: this.grip.elementId, edge: this.grip.edge, z: this.target };
  }

  private finish() {
    this.active = false;
    const p = this.params;
    if (Math.abs(p.z - this.grip.z) > 0.5) this.sp.s.run('element.setEdgeLevel', p);
  }

  key(k: KeyInfo): boolean {
    if (k.ctrl) return false;
    if (k.key === 'Enter') this.finish();
    else if (isNumberKey(k.key)) this.typed += k.key;
    else if (k.key === 'Backspace') this.typed = this.typed.slice(0, -1);
    else return false;
    return true;
  }

  escape() {
    this.active = false;
  }

  private get shown(): boolean {
    return this.moved || this.clicked || this.typed !== '';
  }

  tracker(): TrackerField[] | null {
    if (!this.shown) return null;
    const { label, ref } = this.measure;
    const value = this.typed !== '' ? `${this.typed}▏` : String(Math.round(this.z - ref));
    return [{ label: this.snap ? `${label} (${this.snap.label})` : label, value, active: true }];
  }

  /** Čáry taženého prvku z modelu po příkazu (zkušební běh). */
  private preview(): Primitive[] {
    const { s, sectionId } = this.sp;
    const z = this.target;
    if (this.ghost?.z === z && this.ghost.model === s.model) return this.ghost.prims;
    const m = s.editor.preview('element.setEdgeLevel', this.params);
    const all = m ? sectionDrawing(s, m, sectionId).primitives : [];
    const prims = all.filter((p) => p.kind === 'line' && p.source.elementId === this.grip.elementId);
    this.ghost = { z, model: s.model, prims };
    return prims;
  }

  overlay(): SectionOverlay {
    const { sp } = this;
    const rest = edgeGrips(sp).filter((g) => g !== this.grip);
    const marks = rest.map((g) => edgeGripMark(sp, g));
    if (!this.shown) return { prims: marks };
    // Čárkovaná úroveň přichycení přes celý výkres.
    const x = (px: number) => sp.v.toWorld({ x: px, y: 0 }).x;
    const z = this.snap?.z;
    const level =
      z === undefined
        ? []
        : [
            lineOf(
              [
                { x: x(0), y: z },
                { x: x(sp.v.width), y: z },
              ],
              'náhled',
              true,
            ),
          ];
    return { prims: [...this.preview(), ...level, ...marks] };
  }
}
