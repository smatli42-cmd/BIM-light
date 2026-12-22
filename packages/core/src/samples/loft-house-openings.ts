// Okna a dveře domu s podkrovím: typy ze šablon (vlastní rozměry) a jejich poloha. Strana otvírání: „ref“ =
// západní / jižní líc příčky (u obvodové zdi vnitřní), „opp“ = východní / severní. Křídla se otvírají ke stěně.
import type { Id } from '../ids/index.ts';
import { at, H, LOFT, LOFT_X, LOFT_Y, storey, W, wallAt, X, Y } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

/** Typ okna nebo dveří: klíč, šablona, název, rozměr stavebního otvoru a parapet. */
const TYPES = [
  ['w150', 'okno-2k', 'Okno dvoukřídlé 1500 × 1500', { width: 1500, height: 1500, sill: 850 }],
  ['kitchen', 'okno-2k', 'Okno kuchyňské 1200 × 1200', { width: 1200, height: 1200, sill: 950 }],
  ['stair', 'okno-2k', 'Okno nad schodištěm 1200 × 800', { width: 1200, height: 800, sill: 1700 }],
  ['small', 'okno-1k', 'Okno 600 × 600', { width: 600, height: 600, sill: 1600 }],
  ['gable', 'okno-2k', 'Okno ve štítu 1500 × 1350', { width: 1500, height: 1350, sill: 850 }],
  ['bath', 'okno-1k', 'Okno koupelny 900 × 1250', { width: 900, height: 1250, sill: 950 }],
  ['terrace', 'hs-portal', 'HS portál na terasu 3000 × 2350', { width: 3000, height: 2350 }],
  ['entry', 'dvere-vchodove', 'Dveře vchodové 1450 × 2200', { width: 1450, height: 2200 }],
  ['door', 'dvere-1k', 'Dveře vnitřní 800', { width: 900, height: 2020 }],
  ['utility', 'dvere-1k', 'Dveře vnitřní 700', { width: 800, height: 2020 }],
  ['glass', 'dvere-sklo', 'Dveře prosklené 800', { width: 900, height: 2020 }],
] as const;

export type OpeningKey = (typeof TYPES)[number][0];

interface Placed {
  readonly type: OpeningKey;
  readonly at: readonly [number, number];
  readonly openSide?: 'ref' | 'opp';
  readonly mirror?: boolean;
}

/** 1.NP: vchod a okna v obvodu, dveře z haly (střední zeď a příčky). */
export const GROUND: readonly Placed[] = [
  { type: 'entry', at: [9900, H], openSide: 'ref' },
  { type: 'kitchen', at: [1700, H] },
  { type: 'stair', at: [5700, H] },
  { type: 'w150', at: [0, 2300] },
  { type: 'w150', at: [1300, 0] },
  { type: 'terrace', at: [4300, 0] },
  { type: 'w150', at: [8600, 0] },
  { type: 'small', at: [W, 3600] },
  { type: 'glass', at: [5550, Y.bearing[0]], openSide: 'ref', mirror: true },
  { type: 'door', at: [6880, Y.bearing[0]], openSide: 'ref', mirror: true },
  { type: 'utility', at: [7950, Y.bearing[0]], openSide: 'ref' },
  { type: 'door', at: [X.hall[0], 5140], openSide: 'opp' },
  { type: 'door', at: [X.hall[0], 7100], openSide: 'opp', mirror: true },
];

/** Podkroví: okna ve štítech a dveře z haly. */
export const UPPER: readonly Placed[] = [
  { type: 'gable', at: [0, 2300] },
  { type: 'bath', at: [0, 5580] },
  { type: 'gable', at: [W, 2300] },
  { type: 'door', at: [3950, LOFT_Y[0]], openSide: 'ref', mirror: true },
  { type: 'door', at: [5150, LOFT_Y[0]], openSide: 'ref' },
  { type: 'door', at: [8300, LOFT_Y[0]], openSide: 'ref' },
  { type: 'door', at: [LOFT_X.bath[0], 5275], openSide: 'ref', mirror: true },
  { type: 'door', at: [LOFT_X.closet[0], 5275], openSide: 'opp' },
];

/** Spodní hrana rámu nad předstěnou; popisky pak v půdorysu nestojí na obrysu zdi. */
const ROOF_SILL = 1765;
/**
 * Střešní okna: rovina (hrana střechy 0 = jih, 2 = sever) a poloha po okapu. `fit` = dorovnat mezi krokve;
 * dvojice jižně stojí přesně, protože v sousedních polích by se krokve po stranách oken překryly.
 */
const ROOF_WINDOWS = [
  { edge: 0, x: 2050, fit: true },
  { edge: 0, x: 5540, fit: false },
  { edge: 0, x: 6740, fit: false },
  { edge: 0, x: 9500, fit: true },
  { edge: 2, x: 1650, fit: true },
  { edge: 2, x: 5540, fit: false },
  { edge: 2, x: 7150, fit: false },
] as const;

export function loftOpenings(c: SampleContext, roofId: Id) {
  const ids = {} as Record<OpeningKey, Id>;
  for (const [key, template, name, size] of TYPES) {
    const [typeId = ''] = c.run('windowType.create', { template, name });
    c.run('windowType.update', { typeId, ...size });
    ids[key] = typeId;
  }
  const place = (storeyId: Id, list: readonly Placed[]) => {
    for (const { type, at: p, ...side } of list) {
      const center = at(...p);
      c.run('window.place', { wallId: wallAt(c, storeyId, center), typeId: ids[type], center, ...side });
    }
  };
  place(c.storeyId, GROUND);
  place(storey(c, LOFT), UPPER);
  // Kuchyně je do obývacího pokoje otevřená: probourání nosné zdi bez výplně.
  c.run('opening.create', {
    ...{ wallId: wallAt(c, c.storeyId, at(1950, Y.bearing[0])), center: at(1950, Y.bearing[0]) },
    ...{ width: 2300, height: 2400, sill: 0 },
  });
  for (const { edge, x, fit } of ROOF_WINDOWS) {
    const s = edge === 0 ? x + 315 : W + 315 - x;
    const template = 'stresni-kyvne-78x118';
    c.run('roofWindow.place', { roofId, edge, s, template, sill: ROOF_SILL, fitRafters: fit });
  }
}
