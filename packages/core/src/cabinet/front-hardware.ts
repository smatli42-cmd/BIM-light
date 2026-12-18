// Kování pohyblivých čel do výpisu (mezery z testu pult recepce přes MCP, 2026-12-18): nábytkové závěsy
// dvířek (počet podle výšky jako u skla, glazing.ts › hingeCount) a výsuvy zásuvek po párech podle délky
// výsuvu (korpus zásuvky = bočnice dlouhé jako výsuv). Celoskleněná dvířka mají vlastní závěs na sklo.
import type { Model } from '../model/types.ts';
import { boardBox } from './frame.ts';
import { frontStyleOf } from './front-style.ts';
import { hingeCount } from './glazing.ts';
import type { Cabinet } from './types.ts';

export interface HardwareRow {
  readonly name: string;
  readonly kind: 'hinge' | 'runner';
  readonly length: number;
  readonly count: number;
}

/** Levá bočnice korpusu zásuvky (jedna na zásuvku) – generované id `drawer:<přihrádka>:<i>:bočnice levá`. */
const isDrawerSide = (gen?: string) => !!gen && gen.startsWith('drawer:') && gen.endsWith(':bočnice levá');

/** Závěsy dvířek (bez celoskleněných) a výsuvy zásuvek (pár na zásuvku, po délkách). */
export function frontHardware(c: Cabinet, model?: Model): HardwareRow[] {
  const hinges = c.boards.reduce(
    (n, b) =>
      n + (b.role === 'door' && frontStyleOf(model, c, b)?.kind !== 'glass' ? hingeCount(boardBox(b).dz) : 0),
    0,
  );
  const rows: HardwareRow[] = [];
  if (hinges) rows.push({ name: 'Závěs nábytkový 110° s tlumením', kind: 'hinge', length: 0, count: hinges });
  const runners = new Map<number, number>();
  for (const b of c.boards)
    if (b.role === 'drawerBox' && isDrawerSide(b.gen))
      runners.set(b.length, (runners.get(b.length) ?? 0) + 1);
  for (const [length, count] of [...runners].sort((a, b) => a[0] - b[0]))
    rows.push({ name: `Výsuv zásuvky ${length} mm (pár)`, kind: 'runner', length, count });
  return rows;
}
