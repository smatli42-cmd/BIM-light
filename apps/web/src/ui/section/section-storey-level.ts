// Úrovně podlaží v okně řezu (pokyn uživatele 2026-12-19, vzor Revit Levels): modré pomocné značky jen na
// obrazovce (storey-level-paint.ts). Tažení šipky na konci do strany posune ten konec čáry i se značkou
// (section.setStoreyLevelExtent, jen tento pohled); tažení textu nahoru / dolů změní úroveň podlaží po 10 mm
// (storey.update); klik na výšku ji dá přepsat v mm, dvojklik na název podlaží přejmenuje. Jen příkazy, jako AI.
import {
  elevationText,
  parseNumber,
  sectionStoreyLevels,
  type Id,
  type Model,
  type StoreyLevel,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { renameStorey } from '../storeys/storey-actions.ts';
import { headPartAt, levelHead, paintLevel, type HeadPart, type LevelSide } from './storey-level-paint.ts';

const STEP = 10;

interface Hit {
  readonly level: StoreyLevel;
  readonly side: LevelSide;
  readonly part: HeadPart;
}

interface Drag extends Hit {
  readonly start: Vec2;
  /** Nová poloha: x konce (part end) nebo úroveň z (název / výška). */
  to: number;
  moved: boolean;
}

const snap = (n: number) => Math.round(n / STEP) * STEP;

export class SectionStoreyLevel {
  private drag: Drag | null = null;
  private cache: { model: Model; levels: StoreyLevel[] } | null = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  get active(): boolean {
    return !!this.drag;
  }

  /** Úrovně řezu – přepočet jen po změně modelu (ne při každém pohybu myši). */
  private levels(): StoreyLevel[] {
    const model = this.s.model;
    if (this.cache?.model !== model)
      this.cache = { model, levels: sectionStoreyLevels(model, this.sectionId) };
    return this.cache.levels;
  }

  /** Konce úrovní v souřadnicích kresby (přiblížení na celou kresbu). */
  ends(): Vec2[] {
    return this.levels().flatMap((l) => [
      { x: l.x0, y: l.z },
      { x: l.x1, y: l.z },
    ]);
  }

  private hit(p: Vec2): Hit | null {
    const sp = this.v.toScreen(p);
    for (const level of [...this.levels()].reverse())
      for (const side of ['left', 'right'] as const) {
        const part = headPartAt(levelHead(this.v, level, side), sp);
        if (part) return { level, side, part };
      }
    return null;
  }

  /** Stisk na značce úrovně: začne tažení; true = zpracováno. */
  down(p: Vec2): boolean {
    const hit = this.hit(p);
    if (!hit) return false;
    const to = hit.part === 'end' ? (hit.side === 'left' ? hit.level.x0 : hit.level.x1) : hit.level.z;
    this.drag = { ...hit, start: p, to, moved: false };
    return true;
  }

  move(p: Vec2): boolean {
    const d = this.drag;
    if (!d) return false;
    d.moved ||= Math.hypot(p.x - d.start.x, p.y - d.start.y) > this.v.px(3);
    if (d.part === 'end') d.to = snap((d.side === 'left' ? d.level.x0 : d.level.x1) + p.x - d.start.x);
    else d.to = snap(d.level.z + p.y - d.start.y);
    return true;
  }

  up() {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    const { storeyId } = d.level;
    if (d.moved && d.part === 'end')
      this.s.run('section.setStoreyLevelExtent', {
        sectionId: this.sectionId,
        storeyId,
        end: d.side,
        x: d.to,
      });
    else if (d.moved && d.to !== d.level.z) this.s.run('storey.update', { storeyId, elevation: d.to });
    else if (!d.moved && d.part === 'value') this.askElevation(storeyId);
  }

  /** Klik na výšku ve značce: nová úroveň podlaží v mm nad ±0,000 (jako okno Nastavení podlaží). */
  private askElevation(id: Id) {
    const st = this.s.model.storeys[id];
    const text = st && window.prompt(`Úroveň podlaží ${st.name} v mm nad ±0,000`, String(st.elevation));
    const z = text ? parseNumber(text) : Number.NaN;
    if (st && Number.isFinite(z) && z !== st.elevation)
      this.s.run('storey.update', { storeyId: id, elevation: z });
  }

  /** Dvojklik na název podlaží: přejmenovat (výšku řeší klik); true = zpracováno. */
  dbl(p: Vec2): boolean {
    const hit = this.hit(p);
    const st = hit && this.s.model.storeys[hit.level.storeyId];
    if (!st) return false;
    if (hit.part !== 'name') return true;
    const name = window.prompt('Název podlaží', st.name);
    if (name !== null) renameStorey(this.s, st.id, name);
    return true;
  }

  /** Úroveň během tažení: posunutý konec, nebo nová výška. */
  private dragged(l: StoreyLevel): StoreyLevel {
    const d = this.drag;
    if (!d?.moved || d.level.storeyId !== l.storeyId) return l;
    if (d.part !== 'end') return { ...l, z: d.to, value: elevationText(d.to) };
    return d.side === 'left' ? { ...l, x0: d.to } : { ...l, x1: d.to };
  }

  /** Modré úrovně podlaží (vždy, i bez nástroje); tažená silněji. */
  overlay(r: RenderContext) {
    for (const l of this.levels())
      paintLevel(r.ctx, this.v, this.dragged(l), this.drag?.level.storeyId === l.storeyId);
  }
}
