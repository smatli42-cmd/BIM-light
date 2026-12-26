// Půdorys pracovní desky v panelu: číslované rohy k zaoblení a spoje. Klik na roh ho vybere; přední hrana je dole.
import {
  assemblyAxis,
  toLocal,
  worktopCornerPoints,
  worktopGeometry,
  type FurnitureAssembly,
  type Model,
  type Vec2,
  type Worktop,
} from '@bim-light/core';
import '../../../styles/cabinet-menu-top.css';

const [W, H, PAD] = [300, 150, 20];

/** Body desky v obrázku: osa x po čele řady, dozadu nahoru. */
function fit(m: Model, a: FurnitureAssembly, w: Worktop) {
  const axis = assemblyAxis(m, a);
  const g = worktopGeometry(m, w);
  if (!axis || !g) return null;
  const rings = g.pieces.flatMap((p) => p.outline.map((o) => o.outer.map((q) => toLocal(axis, q))));
  const pts = rings.flat();
  const range = (k: 'x' | 'y') =>
    [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))] as const;
  const [[x0, x1], [y0, y1]] = [range('x'), range('y')];
  const k = Math.min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD) / (y1 - y0));
  const to = (p: Vec2) => ({
    x: W / 2 + (p.x - (x0 + x1) / 2) * k,
    y: H / 2 - (p.y - (y0 + y1) / 2) * k,
  });
  return { rings: rings.map((r) => r.map(to)), at: (p: Vec2) => to(toLocal(axis, p)) };
}

const path = (r: readonly Vec2[]) => r.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

export function CornerMap(p: {
  m: Model;
  a: FurnitureAssembly;
  w: Worktop;
  pick?: number;
  on?: (i: number) => void;
}) {
  const f = fit(p.m, p.a, p.w);
  if (!f) return null;
  return (
    <svg class="cm-deska" viewBox={`0 0 ${W} ${H}`} data-testid="top-map">
      {f.rings.map((r, i) => (
        <polygon key={i} class="kus" points={path(r)} />
      ))}
      {p.on &&
        worktopCornerPoints(p.m, p.w).map((c, i) => {
          const q = f.at(c.at);
          return (
            <g
              key={i}
              class={`roh${p.pick === i ? ' on' : ''}${c.radius ? ' obly' : ''}`}
              data-testid={`top-corner-${i + 1}`}
              onClick={() => p.on?.(i)}
            >
              <circle cx={q.x} cy={q.y} r={11} />
              <text x={q.x} y={q.y}>
                {i + 1}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
