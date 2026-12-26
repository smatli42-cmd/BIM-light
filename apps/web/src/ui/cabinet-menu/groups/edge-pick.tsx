// Úsek obrysu vodorovné desky vybraný klikem do jejího obrázku: první klik začne, druhý úsek natáhne po obrysu. Podle něj jde
// ohýbaná deska a může začít i skončit uprostřed hrany.
import { boardOutlineEdges, type Board, type OutlineEdge, type PartPathFollow } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import { Note } from '../parts.tsx';

const [W, H, PAD] = [200, 96, 10];
export type EdgeRange = Pick<PartPathFollow, 'from' | 'to' | 'offset' | 'fromLength' | 'toLength'>;

/** Leží hrana v úseku from…to po obrysu? */
const inRange = (i: number, r: EdgeRange, n: number) => (i - r.from + n) % n <= (r.to - r.from + n) % n;

/** Další úsek po kliknutí: z jedné hrany se natáhne, hotový začne znovu. */
const next = (r: EdgeRange, i: number): EdgeRange =>
  r.from === r.to && i !== r.from ? { ...only(r), to: i } : { ...only(r), from: i, to: i };
const only = ({ from, to, offset }: EdgeRange) => ({ from, to, offset });

/** Oblouk hrany pro SVG: obrys jde proti směru hodin, obrázek má osu y dolů. */
function pathOf(e: OutlineEdge, at: (p: { x: number; y: number }) => string, k: number): string {
  if (!e.bulge) return `M${at(e.a)}L${at(e.b)}`;
  const chord = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y);
  const r = ((chord * (1 + e.bulge ** 2)) / (4 * Math.abs(e.bulge))) * k;
  return `M${at(e.a)}A${r} ${r} 0 ${Math.abs(e.bulge) > 1 ? 1 : 0} ${e.bulge > 0 ? 0 : 1} ${at(e.b)}`;
}

function Picture({ b, r, on }: { b: Board; r: EdgeRange; on: (r: EdgeRange) => void }) {
  const edges = boardOutlineEdges(b);
  const xs = edges.map((e) => e.a.x);
  const ys = edges.map((e) => e.a.y);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [dx, dy] = [Math.max(...xs) - x0 || 1, Math.max(...ys) - y0 || 1];
  const k = Math.min((W - 2 * PAD) / dx, (H - 2 * PAD) / dy);
  const at = (p: { x: number; y: number }) =>
    `${(W / 2 + (p.x - x0 - dx / 2) * k).toFixed(1)} ${(H / 2 - (p.y - y0 - dy / 2) * k).toFixed(1)}`;
  return (
    <svg class="cm-hrany" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Hrany desky shora, dole čelo">
      {edges.map((e) => (
        <g
          key={e.index}
          class={inRange(e.index, r, edges.length) ? 'on' : ''}
          data-testid={`cm-edge-${e.index}`}
          onClick={() => on(next(r, e.index))}
        >
          <title>{`${e.name} ${Math.round(e.length)} mm`}</title>
          <path class="hit" d={pathOf(e, at, k)} />
          <path class="cara" d={pathOf(e, at, k)} />
        </g>
      ))}
    </svg>
  );
}

/** Obrázek desky s vybraným úsekem, odsazení a začátek a konec uvnitř krajních hran. */
export function EdgeRangePick(p: {
  b: Board;
  r: EdgeRange & Pick<PartPathFollow, 'fromAt' | 'toAt'>;
  of: string;
  on: (r: EdgeRange) => void;
}) {
  const { b, r, of, on } = p;
  const edges = boardOutlineEdges(b);
  const [first, last] = [edges[r.from]?.length ?? 0, edges[r.to]?.length ?? 0];
  const start = Math.round(r.fromLength ?? (r.fromAt ?? 0) * first);
  const end = Math.round(last - (r.toLength ?? (r.toAt ?? 1) * last));
  const set = (offset: number, a: number, z: number) =>
    on({
      ...{ from: r.from, to: r.to, offset },
      ...(a > 0 && { fromLength: a }),
      ...(z > 0 && { toLength: Math.max(0, last - z) }),
    });
  return (
    <>
      <Picture b={b} r={r} on={on} />
      <div class="cp-row3">
        <Num
          label="Odsazení"
          testid="cm-bent-offset"
          of={of}
          value={r.offset}
          on={(v) => set(v, start, end)}
        />
        <Num
          label="Začít za rohem"
          testid="cm-bent-start"
          of={of}
          value={start}
          on={(v) => set(r.offset, v, end)}
        />
        <Num
          label="Skončit před"
          testid="cm-bent-end"
          of={of}
          value={end}
          on={(v) => set(r.offset, start, v)}
        />
      </div>
      <Note>Klikněte na první a pak na poslední hranu. Dole v obrázku je čelo.</Note>
    </>
  );
}
