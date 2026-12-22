// Rovina, ve které se zadávají příkazy po bodech (Přesun, Kopie, Pole): půdorys, nebo okno řezu
// (interaction/section/command-space.ts). Určuje přichytávání a převod posunu na vektor modelu; kroky, čísla,
// Tab, Esc a příkazy jsou společné (base.ts).
import { sub, type SelectionIds, type SnapOptions, type SnapResult, type Vec2 } from '@bim-light/core';
import type { SnapRequest } from '../../../session/snap-cache.ts';
import type { Session } from '../../../session/session.ts';
import { polarSnap } from './polar.ts';

export interface CommandSpace {
  /** Půdorys: střed výběru, radiální pole a obrysy prvků; řez je nemá. */
  readonly plan: boolean;
  snap(raw: Vec2, o: SnapRequest): SnapResult;
  /** Volby pomocné čáry: kroky 15°, směry hran a úchyty výběru. */
  polar(sel: SelectionIds): Partial<SnapOptions>;
  /** Posun mezi dvěma body roviny jako vektor modelu. */
  vector(from: Vec2, to: Vec2): { x: number; y: number; z: number };
}

/** Nulový posun (druhý klik do základního bodu): kopie by ležela přesně na originálu. */
export const isStill = (v: { x: number; y: number; z: number }): boolean => Math.hypot(v.x, v.y, v.z) < 0.5;

export const planSpace = (s: Session): CommandSpace => ({
  plan: true,
  snap: (raw, o) => s.snap(raw, o),
  polar: (sel) => polarSnap(s.model, s.storeyId, sel),
  vector: (from, to) => ({ ...sub(to, from), z: 0 }),
});
