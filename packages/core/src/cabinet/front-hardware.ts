// Kování pohyblivých čel do výpisu (mezery z testu pult recepce přes MCP, 2026-12-18): nábytkové závěsy
// dvířek (počet podle výšky jako u skla, glazing.ts › hingeCount) a výsuvy zásuvek po párech podle délky
// výsuvu (korpus zásuvky = bočnice dlouhé jako výsuv). Celoskleněná dvířka mají vlastní závěs na sklo;
// posuvná křídla místo závěsů kolejnice, vozíky a vodítka.
import type { Model } from '../model/types.ts';
import { flapOf } from './door-types.ts';
import { boardBox } from './frame.ts';
import { frontCellOf } from './front-grid.ts';
import { frontStyleOf } from './front-style.ts';
import { hingeCount } from './glazing.ts';
import { isPullout } from './shelves-gen.ts';
import { isSlideWing } from './sliding.ts';
import type { Board, Cabinet } from './types.ts';

export interface HardwareRow {
  readonly name: string;
  readonly kind: 'hinge' | 'lift' | 'runner' | 'track' | 'roller' | 'guide' | 'frame';
  readonly length: number;
  readonly count: number;
}

/** Levá bočnice korpusu zásuvky (jedna na zásuvku) – generované id `drawer:<přihrádka>:<i>:bočnice levá`. */
const isDrawerSide = (gen?: string) => !!gen && gen.startsWith('drawer:') && gen.endsWith(':bočnice levá');

/** Páry výsuvů po délkách jako řádky výpisu. */
function runnerRows(lengths: readonly number[], what: string): HardwareRow[] {
  const by = new Map<number, number>();
  for (const l of lengths) by.set(l, (by.get(l) ?? 0) + 1);
  return [...by]
    .sort((a, b) => a[0] - b[0])
    .map(([length, count]) => ({ name: `Výsuv ${what} ${length} mm (pár)`, kind: 'runner', length, count }));
}

/** Integrované čelo nese spotřebič, skříň pro ně závěsy nemá (STAV-nabytek-spotrebice S2). */
const onAppliance = (c: Cabinet, b: Board) => frontCellOf(c, b)?.front === 'integrated';

/** Kování, které drží otevřený výklop nebo sklopená dvířka (jedna sada na čelo). */
const LIFT_NAMES = {
  top: 'Výklopné kování s tlumením (sada na čelo)',
  bottom: 'Vzpěra sklopných dvířek s brzdou (pár na čelo)',
} as const;

/** Závěsů na dvířkách: podle výšky, u výklopu a sklopných dvířek podle šířky. */
export const doorHingeCount = (b: Board): number => hingeCount(flapOf(b) ? boardBox(b).dx : boardBox(b).dz);

/** Závěsy dvířek (bez celoskleněných) a výsuvy zásuvek (pár na zásuvku, po délkách). */
export function frontHardware(c: Cabinet, model?: Model): HardwareRow[] {
  const hinges = c.boards.reduce(
    (n, b) =>
      n +
      (b.role === 'door' &&
      !isSlideWing(b) &&
      !onAppliance(c, b) &&
      frontStyleOf(model, c, b)?.kind !== 'glass'
        ? doorHingeCount(b)
        : 0),
    0,
  );
  const rows: HardwareRow[] = [];
  const flaps = c.boards.filter(
    (b) => b.role === 'door' && flapOf(b) && !isSlideWing(b) && !onAppliance(c, b),
  );
  if (hinges) rows.push({ name: 'Závěs nábytkový 110° s tlumením', kind: 'hinge', length: 0, count: hinges });
  for (const [side, name] of Object.entries(LIFT_NAMES)) {
    const count = flaps.filter((b) => flapOf(b) === side).length;
    if (count) rows.push({ name, kind: 'lift', length: 0, count });
  }
  const drawers = c.boards.filter((b) => b.role === 'drawerBox' && isDrawerSide(b.gen)).map((b) => b.length);
  const pulls = c.boards.filter(isPullout).map((b) => b.width);
  return [...rows, ...runnerRows(drawers, 'zásuvky'), ...runnerRows(pulls, 'police'), ...slidingRows(c)];
}

/**
 * Kování posuvných dveří (STAV-nabytek-atyp „Posuvné dveře“): nosná a vodicí kolejnice n-kolejná v šířce
 * otvoru, na křídlo pár vozíků a pár vodítek, u zrcadla a skla Al rám křídla.
 */
function slidingRows(c: Cabinet): HardwareRow[] {
  const sl = c.sliding;
  const wings = c.boards.filter(isSlideWing);
  if (!sl || wings.length === 0) return [];
  const x0 = Math.min(...wings.map((b) => b.x));
  const L = Math.round(Math.max(...wings.map((b) => b.x + b.length)) - x0);
  const [carry, guide] = sl.carrier === 'bottom' ? ['spodní', 'horní'] : ['horní', 'spodní'];
  const n = wings.length;
  const rows: HardwareRow[] = [
    {
      name: `Kolejnice ${carry} nosná ${sl.tracks}kolejná, délka ${L} mm`,
      kind: 'track',
      length: L,
      count: 1,
    },
    { name: `Profil ${guide} vodicí ${sl.tracks}kolejný, délka ${L} mm`, kind: 'track', length: L, count: 1 },
    { name: 'Vozík posuvných dveří (pár na křídlo)', kind: 'roller', length: 0, count: n },
    { name: `Vodítko ${guide} (pár na křídlo)`, kind: 'guide', length: 0, count: n },
  ];
  if (sl.fill !== 'board') {
    const w = wings[0] as Board;
    const what = sl.fill === 'mirror' ? 'zrcadlo' : 'sklo';
    const name = `Rám Al křídla pro ${what} ${Math.round(w.length)} × ${Math.round(w.width)} mm`;
    rows.push({ name, kind: 'frame', length: Math.round(w.width), count: n });
  }
  return rows;
}
