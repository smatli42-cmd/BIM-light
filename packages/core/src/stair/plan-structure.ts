// Konstrukce schodiště v půdorysu (připomínka uživatele 2026-12-02, ČSN 01 3420, katalog-schodiste 24):
// boční schodnice (stringers) jsou vidět – dvě čáry po vnitřním líci podél ramen; schodnice pod stupni
// (carriage) jsou zakryté – skrytou čarou (střední a jemná podrobnost); monolit a konzolové nic navíc.
// Úsek u stupně nad rovinou řezu je „nad“ (čárkovaně / skrytý podle volby Zobrazit), jako hrany stupňů.
import { add, leftNormal, mul, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';
import type { StairGeometry } from './geometry.ts';
import { stationsOn } from './plan-winders.ts';
import { subPolyline } from './polyline.ts';

export interface StructureLine {
  readonly points: readonly Vec2[];
  readonly part: 'below' | 'above';
  /** Zakrytá konstrukce pod stupni (skrytá čára). */
  readonly hidden: boolean;
  readonly role: string;
}

/** Boční polohy čar konstrukce (mm od osy ramene) a zda jsou zakryté. */
function lateral(g: StairGeometry, width: number): { lats: number[]; hidden: boolean } {
  const s = g.type.stringers;
  const half = width / 2;
  if (g.type.structure === 'stringers') {
    const inner = half - s.inset - s.width;
    return { lats: [-inner, inner, -(half - s.inset), half - s.inset], hidden: false };
  }
  if (g.type.structure !== 'carriage') return { lats: [], hidden: false };
  const c = half - s.inset - s.width / 2;
  const centers = s.layout === 'center' ? [0] : [-c, c];
  return { lats: centers.flatMap((x) => [x - s.width / 2, x + s.width / 2]), hidden: true };
}

/** Čáry konstrukce po stupních (cutZ null = celé pod rovinou). */
export function structureLines(g: StairGeometry, width: number, cutZ: number | null): StructureLine[] {
  const { lats, hidden } = lateral(g, width);
  const role = hidden ? 'schodnice pod stupni' : 'boční schodnice';
  const b = g.steps.tread;
  const partOf = (z: number) => (cutZ !== null && z > cutZ ? ('above' as const) : ('below' as const));
  return g.layout.runs.flatMap((run) => {
    if (run.winders) {
      // Zabíhavé rameno: čáry po ose ramene posunuté o boční polohy, po stupních mezi hranami.
      const center = offsetPolyline(run.left, -width / 2);
      return lats.flatMap((lat) => {
        const line = offsetPolyline(center, lat);
        const st = stationsOn(run, line);
        return st.slice(1).map((s1, i) => ({
          points: subPolyline(line, st[i] as number, s1),
          part: partOf(run.zStart + (i + 1) * g.steps.riser),
          hidden,
          role,
        }));
      });
    }
    const n = leftNormal(run.dir);
    return lats.flatMap((lat) =>
      Array.from({ length: run.treads }, (_, i) => {
        const z = run.zStart + (i + 1) * g.steps.riser;
        const a = add(add(run.start, mul(run.dir, i * b)), mul(n, lat));
        const points = [a, add(a, mul(run.dir, b))];
        return {
          points,
          part: cutZ !== null && z > cutZ ? ('above' as const) : ('below' as const),
          hidden,
          role,
        };
      }),
    );
  });
}
