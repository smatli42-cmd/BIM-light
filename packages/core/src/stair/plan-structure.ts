// Konstrukce schodiště v půdorysu (připomínka uživatele 2026-12-02, ČSN 01 3420, katalog-schodiste 24):
// boční schodnice (stringers) jsou vidět – dvě čáry po vnitřním líci podél ramen; schodnice pod stupni
// (carriage) jsou zakryté – skrytou čarou (střední a jemná podrobnost); monolit a konzolové nic navíc.
// Úsek u stupně nad rovinou řezu je „nad“ (čárkovaně / skrytý podle volby Zobrazit), jako hrany stupňů.
// Typ se skladbou (K2) kreslí čáry svých dílů (parts/plan.ts) i s podrobnostmi, ve kterých jsou; vřeteno
// ramene po oblouku (K4b) jako obrys kruhu.
import type { Vec2 } from '../geometry/index.ts';
import type { Detail } from '../style/types.ts';
import { spindleOutline, spindlesOn } from './parts/member.ts';
import { partPlanLines } from './parts/plan.ts';
import { offsetPolyline } from '../railing/offset.ts';
import type { StairGeometry } from './geometry.ts';
import { stationsOn } from './plan-winders.ts';
import { subPolyline } from './polyline.ts';
import { runPoint, treadSpan, treadTop } from './run-steps.ts';

export interface StructureLine {
  readonly points: readonly Vec2[];
  readonly part: 'below' | 'above';
  /** Zakrytá konstrukce pod stupni (skrytá čára). */
  readonly hidden: boolean;
  readonly role: string;
  /** Jen v těchto podrobnostech (díly skladby, parts/plan.ts); chybí = zakrytá ne v hrubé. */
  readonly levels?: readonly Detail[];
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

/** Čáry konstrukce po stupních (cutZ null = celé pod rovinou); boční polohy od okrajů ramene z kostry (šířka
 * ramene, ne schodiště), výška a poloha stupňů z kostry (nálezy K1a-1, K1a-2). */
export function structureLines(g: StairGeometry, cutZ: number | null): StructureLine[] {
  const partOf = (z: number) => (cutZ !== null && z > cutZ ? ('above' as const) : ('below' as const));
  return g.layout.runs.flatMap((run) => {
    const width = run.width;
    const { lats, hidden } = lateral(g, width);
    const role = hidden ? 'schodnice pod stupni' : 'boční schodnice';
    if (run.winders) {
      // Vřeteno (K4b) stojí přes rovinu řezu – obrys kruhu plně (pod rovinou řezu viditelný).
      const spindles = spindlesOn(g.type.assembly?.parts ?? [], run).map((p) => {
        const ring = spindleOutline(run.arc?.center ?? run.start, p.diameter);
        return { points: [...ring, ring[0] as Vec2], part: 'below' as const, hidden: false, role: 'vřeteno' };
      });
      // Zabíhavé rameno: čáry po ose ramene posunuté o boční polohy, po stupních mezi hranami.
      const center = offsetPolyline(run.left, -width / 2);
      const lines = lats.flatMap((lat) => {
        const line = offsetPolyline(center, lat);
        const st = stationsOn(run, line);
        return st.slice(1).map((s1, i) => ({
          points: subPolyline(line, st[i] as number, s1),
          part: partOf(treadTop(g, run, i + 1)),
          hidden,
          role,
        }));
      });
      return [...spindles, ...lines];
    }
    const asm = g.type.assembly;
    if (asm?.parts.length)
      return partPlanLines(asm, run).flatMap((l) =>
        Array.from({ length: run.treads }, (_, i) => {
          const [u0, u1] = treadSpan(run, i + 1);
          const points = [runPoint(run, u0 - (l.nosing ?? 0), l.lat), runPoint(run, u1, l.lat)];
          const part = partOf(treadTop(g, run, i + 1));
          return { points, part, hidden: l.hidden, role: l.role, ...(l.levels ? { levels: l.levels } : {}) };
        }),
      );
    return lats.flatMap((lat) =>
      Array.from({ length: run.treads }, (_, i) => {
        const [u0, u1] = treadSpan(run, i + 1);
        const points = [runPoint(run, u0, lat), runPoint(run, u1, lat)];
        return { points, part: partOf(treadTop(g, run, i + 1)), hidden, role };
      }),
    );
  });
}
