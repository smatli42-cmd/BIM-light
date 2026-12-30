// Náhled nástrojů okna řezu: vedle společných pomocných značek (Overlay) i primitiva kresby barvou náhledu
// (praporek kóty, popis skladby, těleso trámu, hrana taženého prvku).
import type { Model, Primitive, StoreyLevel, Vec2 } from '@bim-light/core';
import { AUX } from '../../render/overlay.ts';
import type { Overlay, Tool } from '../types.ts';

export interface SectionOverlay extends Overlay {
  /** Primitiva v souřadnicích výkresu řezu, kreslí se barvou náhledu. */
  readonly prims?: readonly Primitive[];
  /** Tažená úroveň podlaží v nové poloze. */
  readonly level?: StoreyLevel | null;
  /** Model s taženou vybranou 2D kresbou (kreslí se jen ta). */
  readonly draftModel?: Model | null;
}

/** Nástroj okna řezu. */
export interface SectionTool extends Tool {
  overlay(): SectionOverlay;
  /** Co nástroj pod kurzorem ukazuje; beze změny se okno při pohybu myši nepřekreslí. Bez metody vždy. */
  look?(): readonly unknown[] | null;
}

export function lineOf(points: readonly Vec2[], role: string, dashed = false, closed = false): Primitive {
  return {
    kind: 'line',
    points: [...points],
    closed,
    stroke: { pen: 1, color: AUX, lineType: dashed ? 'dashed' : 'solid' },
    source: { role },
  };
}
