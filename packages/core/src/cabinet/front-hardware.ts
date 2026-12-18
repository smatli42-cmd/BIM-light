// Kování pohyblivých čel do výpisu (mezery z testu pult recepce přes MCP, 2026-12-18): nábytkové závěsy
// dvířek (počet podle výšky jako u skla, glazing.ts › hingeCount) a výsuvy zásuvek po párech podle délky
// výsuvu (korpus zásuvky = bočnice dlouhé jako výsuv). Celoskleněná dvířka mají vlastní závěs na sklo.
import type { Model } from '../model/types.ts';
import { boardBox } from './frame.ts';
import { frontStyleOf } from './front-style.ts';
import { hingeCount } from './glazing.ts';
import { isPullout } from './shelves-gen.ts';
import type { Cabinet } from './types.ts';

export interface HardwareRow {
  readonly name: string;
  readonly kind: 'hinge' | 'runner';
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

/** Závěsy dvířek (bez celoskleněných) a výsuvy zásuvek (pár na zásuvku, po délkách). */
export function frontHardware(c: Cabinet, model?: Model): HardwareRow[] {
  const hinges = c.boards.reduce(
    (n, b) =>
      n + (b.role === 'door' && frontStyleOf(model, c, b)?.kind !== 'glass' ? hingeCount(boardBox(b).dz) : 0),
    0,
  );
  const rows: HardwareRow[] = [];
  if (hinges) rows.push({ name: 'Závěs nábytkový 110° s tlumením', kind: 'hinge', length: 0, count: hinges });
  const drawers = c.boards.filter((b) => b.role === 'drawerBox' && isDrawerSide(b.gen)).map((b) => b.length);
  const pulls = c.boards.filter(isPullout).map((b) => b.width);
  return [...rows, ...runnerRows(drawers, 'zásuvky'), ...runnerRows(pulls, 'police')];
}
