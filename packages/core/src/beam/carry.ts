// Umístění trámu na hostiteli (pozednice na zdi, vaznice pod krokvemi, pásek, kleština, výměna) při pohybu
// celé sestavy: pohnou-li se všichni hostitelé s trámem, vazba zůstane; jinak je pohyb ruční úprava a zruší ji.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { BeamPlace } from './types.ts';

/** Shodnost v prostoru: půdorys, posun výšky a zrcadlení. */
export interface PlaceTurn {
  readonly at: (p: Vec2) => Vec2;
  readonly dz: number;
  readonly mirrored: boolean;
}

/** Prvky, na kterých umístění stojí. */
export function placeHosts(p: BeamPlace): readonly Id[] {
  if (p.kind === 'wall') return [p.wallId];
  if (p.kind === 'underRoof') return [p.roofId];
  return p.kind === 'brace' ? [p.postId, p.purlinId] : p.rafterIds;
}

/** Umístění po shodnosti (hostitelé jedou s trámem): výšky nad podlažím, místo výměny a strana kleštiny. */
export function turnedPlace(p: BeamPlace, t: PlaceTurn): BeamPlace {
  if (p.kind === 'brace') return { ...p, footHeight: p.footHeight + t.dz };
  if (p.kind === 'trimmer') return { ...p, at: t.at(p.at) };
  // Strana páru se měří vlevo od spojnice krokví, zrcadlení ji prohodí.
  if (p.kind === 'collar') return { ...p, z: p.z + t.dz, side: t.mirrored ? (p.side > 0 ? -1 : 1) : p.side };
  return p;
}
