// Úrovně podlaží v okně řezu (správa podlaží 2026-12-01, vzor Revit Levels): stisk na čáře úrovně u praporku
// vlevo a tažení změní úroveň podlaží (po 10 mm; podlaží nad se posunou, podlaží pod změní výšku – storey.update),
// dvojklik na praporek podlaží přejmenuje. Hledání čáry je v jádře (sectionStoreyLevelAt).
import { sectionStoreyLevelAt, type Id, type StoreyLevelHit, type Vec2 } from '@bim-light/core';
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
  }

  /** Dvojklik na praporek podlaží: přejmenovat; true = zpracováno. */
  dbl(p: Vec2): boolean {
    const hit = this.hit(p);
    const st = hit && this.s.model.storeys[hit.storeyId];
    if (!st) return false;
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
