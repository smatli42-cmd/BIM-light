// Úrovně podlaží v okně řezu (správa podlaží 2026-12-01, vzor Revit Levels): stisk u značky na kterémkoli konci
// čáry a tažení změní úroveň podlaží (po 10 mm; podlaží nad se posunou, podlaží pod změní výšku – storey.update),
// klik na výšku ji dá přepsat v mm, dvojklik na název podlaží přejmenuje. Hledání značky je v jádře
// (sectionStoreyLevelAt).
import { parseNumber, sectionStoreyLevelAt, type Id, type StoreyLevelHit, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { renameStorey } from '../storeys/storey-actions.ts';

const STEP = 10;
const TOL_PX = 4;

interface Drag {
  readonly hit: StoreyLevelHit;
  readonly start: Vec2;
  z: number;
  moved: boolean;
}

export class SectionStoreyLevel {
  private drag: Drag | null = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  get active(): boolean {
    return !!this.drag;
  }

  private hit(p: Vec2): StoreyLevelHit | null {
    return sectionStoreyLevelAt(this.s.model, this.sectionId, p, this.v.px(TOL_PX));
  }

  /** Stisk na úrovni podlaží: začne tažení; true = zpracováno. */
  down(p: Vec2): boolean {
    const hit = this.hit(p);
    if (!hit) return false;
    this.drag = { hit, start: p, z: hit.z, moved: false };
    return true;
  }

  move(p: Vec2): boolean {
    const d = this.drag;
    if (!d) return false;
    d.moved ||= Math.abs(p.y - d.start.y) > this.v.px(3);
    d.z = Math.round((d.hit.z + p.y - d.start.y) / STEP) * STEP;
    return true;
  }

  up() {
    const d = this.drag;
    this.drag = null;
    if (d?.moved && d.z !== d.hit.z)
      this.s.run('storey.update', { storeyId: d.hit.storeyId, elevation: d.z });
    else if (d && !d.moved && d.hit.part === 'value') this.askElevation(d.hit);
  }

  /** Klik na výšku ve značce: nová úroveň podlaží v mm nad ±0,000 (jako okno Nastavení podlaží). */
  private askElevation(hit: StoreyLevelHit) {
    const st = this.s.model.storeys[hit.storeyId];
    const text = st && window.prompt(`Úroveň podlaží ${st.name} v mm nad ±0,000`, String(st.elevation));
    const z = text ? parseNumber(text) : Number.NaN;
    if (st && Number.isFinite(z) && z !== st.elevation)
      this.s.run('storey.update', { storeyId: st.id, elevation: z });
  }

  /** Dvojklik na název nebo praporek podlaží: přejmenovat (výšku řeší klik); true = zpracováno. */
  dbl(p: Vec2): boolean {
    const hit = this.hit(p);
    const st = hit && this.s.model.storeys[hit.storeyId];
    if (!st) return false;
    if (hit.part === 'value') return true;
    const name = window.prompt('Název podlaží', st.name);
    if (name !== null) renameStorey(this.s, st.id, name);
    return true;
  }

  /** Náhled tažené úrovně: čárkovaná čára a nová výška. */
  overlay(r: RenderContext) {
    const d = this.drag;
    if (!d?.moved) return;
    const src = { role: 'náhled úrovně podlaží' };
    const points = [
      { x: d.hit.x0, y: d.z },
      { x: d.hit.x1, y: d.z },
    ];
    const stroke = { pen: 1, color: AUX, lineType: 'dashed' } as const;
    drawPrimitive(r, { kind: 'line', points, closed: false, stroke, source: src }, AUX);
    const dz = d.z - d.hit.z;
    const text = `${dz > 0 ? '+' : ''}${dz} mm`;
    const at = { x: d.hit.x0, y: d.z };
    drawPrimitive(
      r,
      { kind: 'text', at, text, heightMm: 2.5, angle: 0, align: 'left', color: AUX, source: src },
      AUX,
    );
  }
}
