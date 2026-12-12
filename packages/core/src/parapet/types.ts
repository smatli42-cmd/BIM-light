// Atika a oplechování ploché střechy (návrh plocha-strecha P2, STAV-plocha-strecha P2). Atika je obyčejná
// stěna, na kterou je navázaná hrana desky s funkcí Střecha (uložený vztah SlabEdgeLink, základ 24). Koruna
// atiky nese oplechování (`Wall.coping`) se spádem do střechy; hydroizolace střechy se vytáhne po líci atiky
// do výšky z typu desky (`SlabType.upturn`). IFC: oplechování IfcCovering COPING.
import type { Id } from '../ids/index.ts';

/** Oplechování koruny stěny (atika, zídka). Přesahy za líce v mm, spád koruny ve stupních. */
export interface WallCoping {
  readonly materialId: Id;
  /** Přesah za vnější líc (strana od střechy), mm. */
  readonly outside: number;
  /** Přesah za vnitřní líc (strana ke střeše), mm. */
  readonly inside: number;
  /** Spád koruny do střechy (°): vnitřní hrana je níž. */
  readonly slope: number;
}

/** Výchozí přesahy a spád oplechování (návrh P2: 50 / 50 mm, 3°). */
export const DEFAULT_COPING_OVERHANG = 50;
export const DEFAULT_COPING_SLOPE = 3;
export const MAX_COPING_SLOPE = 45;
export const MAX_COPING_OVERHANG = 500;

/** Tloušťka plechu a výška okapního nosu (mm, Rozhodl Code P2-3: pevné). */
export const COPING_SHEET = 1;
export const COPING_DRIP = 40;

/** Výchozí vytažení hydroizolace nad povrch střechy (mm, návrh 3: aspoň 150). */
export const DEFAULT_UPTURN = 150;

/** Pochozí střecha: atika nebo zábradlí aspoň tak vysoko nad povrchem (mm, návrh 3). */
export const FALL_GUARD_HEIGHT = 1000;
