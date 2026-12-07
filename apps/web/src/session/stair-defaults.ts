// Výchozí nastavení nového schodiště (nástroj Schodiště, katalog-schodiste 9a – Ardit „Výchozí nastavení
// nových prvků“): metoda, tvar, poloha čáry, zalomení, šířka, úroveň, výška, zábradlí po nakreslení. Stav
// rozhraní mimo model, jeden na session. Typ se nastavuje v typu (stairType.update).
import type { StairCorner, StairLineAt, StairRailings, StairShape, WinderMethod } from '@bim-light/core';
import type { Session } from './session.ts';

export type StairMethod = 'line' | 'preset';

export interface StairDefaults {
  method: StairMethod;
  shape: StairShape;
  turn: 'left' | 'right';
  gap: number;
  /** Točité (K4a): vnitřní poloměr (mm) a středový úhel (°; null = z počtu stupňů). */
  radius: number;
  sweep: number | null;
  /** Typ schodiště ('' = výchozí, zkopíruje se s prvním schodištěm). */
  typeId: string;
  lineAt: StairLineAt;
  corner: StairCorner;
  winderMethod: WinderMethod;
  width: number;
  baseOffset: number;
  /** Celková výška (mm); null = do podlaží nad (Ardit „prázdné = podlaží“). */
  height: number | null;
  railings: StairRailings;
}

const states = new WeakMap<Session, StairDefaults>();

export function stairDefaults(s: Session): StairDefaults {
  let d = states.get(s);
  if (!d) {
    d = {
      method: 'line',
      shape: 'straight',
      turn: 'left',
      gap: 0,
      radius: 500,
      sweep: null,
      typeId: '',
      lineAt: 'center',
      corner: 'landing',
      winderMethod: 'proportional',
      width: 1000,
      baseOffset: 0,
      height: null,
      // Revit: zábradlí po nakreslení na obou stranách (Rozhodl Code S3).
      railings: 'both',
    };
    states.set(s, d);
  }
  return d;
}

/** Společné parametry stair.create / stair.createPreset z výchozích hodnot. */
function common(s: Session) {
  const d = stairDefaults(s);
  return {
    storeyId: s.storeyId,
    width: d.width,
    baseOffset: d.baseOffset,
    height: d.height,
    railings: d.railings,
    winderMethod: d.winderMethod,
    status: s.options.newStatus,
    ...(s.model.stairTypes[d.typeId] && { typeId: d.typeId }),
  };
}

/** stair.create z bodů čáry (zalomení podle výchozího „V zalomení“). */
export function stairLineParams(s: Session, points: readonly { x: number; y: number }[]) {
  const d = stairDefaults(s);
  return {
    ...common(s),
    points: points.map((p) => ({ x: p.x, y: p.y })),
    lineAt: d.lineAt,
    corners: points.slice(2).map(() => d.corner),
  };
}

/** stair.createPreset z nástupu a směru (°). */
export function stairPresetParams(s: Session, origin: { x: number; y: number }, direction: number) {
  const d = stairDefaults(s);
  return {
    ...common(s),
    shape: d.shape,
    origin: { x: origin.x, y: origin.y },
    direction,
    turn: d.turn,
    gap: d.gap,
    ...(d.shape === 'curved' && { radius: d.radius, sweep: d.sweep }),
    // Vřetenové: vnitřní poloměr = poloměr vřetena typu, šířka z typu ramene (stair.createPreset).
    ...(d.shape === 'spiral' && { sweep: d.sweep }),
    // Hotové schodiště má stopu ze zón (úchopy okrajů), ne čáru (rozhodnutí C1).
    footprintFrom: 'zones' as const,
  };
}

/** stair.create se stopou ze zón (nástroj kreslí čárou, ukládá zóny – rozhodnutí C1). */
export function stairZoneParams(s: Session, footprint: readonly unknown[]) {
  return { ...common(s), footprint };
}
