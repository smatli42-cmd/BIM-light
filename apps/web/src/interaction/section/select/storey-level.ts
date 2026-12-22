// Úrovně podlaží v okně řezu (pokyn uživatele 2026-12-19, vzor Revit Levels): modré pomocné značky jen na
// obrazovce (render/storey-level.ts). Tažení šipky na konci do strany posune ten konec čáry i se značkou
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
import { headPartAt, levelHead, type HeadPart, type LevelSide } from '../../../render/storey-level.ts';
import type { Session } from '../../../session/session.ts';
import { renameStorey } from '../../../ui/storeys/storey-actions.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import type { SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

const STEP = 10;
const snap = (n: number) => Math.round(n / STEP) * STEP;

interface Hit {
  readonly level: StoreyLevel;
  readonly side: LevelSide;
  readonly part: HeadPart;
}

const cache = new WeakMap<Model, Map<Id, StoreyLevel[]>>();

/** Úrovně řezu – přepočet jen po změně modelu (ne při každém pohybu myši). */
export function storeyLevels(sp: SectionSpace): StoreyLevel[] {
  const model = sp.s.model;
  const byId = cache.get(model) ?? new Map<Id, StoreyLevel[]>();
  cache.set(model, byId);
  const hit = byId.get(sp.sectionId) ?? sectionStoreyLevels(model, sp.sectionId);
  byId.set(sp.sectionId, hit);
  return hit;
}

export function levelHeadAt(sp: SectionSpace, screen: Vec2): Hit | null {
  for (const level of [...storeyLevels(sp)].reverse())
    for (const side of ['left', 'right'] as const) {
      const part = headPartAt(levelHead(sp.v, level, side), screen);
      if (part) return { level, side, part };
    }
  return null;
}

/** Klik na výšku ve značce: nová úroveň podlaží v mm nad ±0,000 (jako okno Nastavení podlaží). */
function askElevation(s: Session, id: Id) {
  const st = s.model.storeys[id];
  const text = st && window.prompt(`Úroveň podlaží ${st.name} v mm nad ±0,000`, String(st.elevation));
  const z = text ? parseNumber(text) : Number.NaN;
  if (st && Number.isFinite(z) && z !== st.elevation) s.run('storey.update', { storeyId: id, elevation: z });
}

/** Dvojklik na název podlaží: přejmenovat (výšku řeší klik); true = zpracováno. */
export function renameLevelAt(sp: SectionSpace, screen: Vec2): boolean {
  const { s } = sp;
  const hit = levelHeadAt(sp, screen);
  const st = hit && s.model.storeys[hit.level.storeyId];
  if (!st) return false;
  if (hit.part !== 'name') return true;
  const name = window.prompt('Název podlaží', st.name);
  if (name !== null) renameStorey(s, st.id, name);
  return true;
}

export class StoreyLevelMode implements Mode {
  active = true;
  private moved = false;
  /** Nová poloha: x konce čáry, nebo úroveň z. */
  private to: number;

  constructor(
    private readonly sp: SectionSpace,
    private readonly hit: Hit,
    private readonly start: PointerInfo,
  ) {
    this.to = this.from;
  }

  private get from(): number {
    const { level, side, part } = this.hit;
    if (part !== 'end') return level.z;
    return side === 'left' ? level.x0 : level.x1;
  }

  move(p: PointerInfo) {
    const { screen, world } = this.start;
    this.moved ||= Math.hypot(p.screen.x - screen.x, p.screen.y - screen.y) > DRAG_PX;
    const d = this.hit.part === 'end' ? p.world.x - world.x : p.world.y - world.y;
    this.to = snap(this.from + d);
  }

  up() {
    this.active = false;
    const { s, sectionId } = this.sp;
    const { level, side, part } = this.hit;
    const { storeyId } = level;
    if (!this.moved) return void (part === 'value' && askElevation(s, storeyId));
    if (part === 'end') s.run('section.setStoreyLevelExtent', { sectionId, storeyId, end: side, x: this.to });
    else if (this.to !== level.z) s.run('storey.update', { storeyId, elevation: this.to });
  }

  down(): boolean {
    return true;
  }

  escape() {
    this.active = false;
  }

  /** Úroveň během tažení: posunutý konec, nebo nová výška. */
  overlay(): SectionOverlay {
    const { level: l, side, part } = this.hit;
    if (!this.moved) return { level: l };
    if (part !== 'end') return { level: { ...l, z: this.to, value: elevationText(this.to) } };
    return { level: side === 'left' ? { ...l, x0: this.to } : { ...l, x1: this.to } };
  }
}
