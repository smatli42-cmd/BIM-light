// Kresba dílů v pohledu na šablonu (schválená maketa): plná plocha, zakrytý díl půdorysu čárkovaně, vybraný modře,
// díl s chybným vzorcem červeně čárkovaně. Prázdná šablona = čárkovaný obrys výchozích měr.
import type { PlanePolygon, TemplateViewShape, Vec2 } from '@bim-light/core';
import type { StageBounds, StageMap } from './stage-place.ts';

const f = (v: number) => Math.round(v * 100) / 100;

const linePath = (m: StageMap, line: readonly Vec2[]) =>
  `M${line.map((p) => `${f(m.x(p.x))} ${f(m.y(p.y))}`).join('L')}`;
const ringPath = (m: StageMap, ring: readonly Vec2[]) => `${linePath(m, ring)}Z`;

const pathOf = (m: StageMap, ps: readonly PlanePolygon[]) =>
  ps.flatMap((p) => [p.outer, ...p.holes].map((r) => ringPath(m, r))).join('');

export function StageShapes(p: {
  shapes: readonly TemplateViewShape[];
  map: StageMap;
  sel: string | null;
  bad: string | null;
}) {
  const cls = (x: TemplateViewShape) =>
    `tpl-p${x.hidden || x.cut ? ' h' : ''}${x.part === p.sel ? ' s' : ''}${x.part === p.bad ? ' e' : ''}`;
  return (
    <>
      {p.shapes.map((x) => (
        <g key={x.solid}>
          <path class={cls(x)} data-part={x.part} fill-rule="evenodd" d={pathOf(p.map, x.polygons)} />
          {x.lines && <path class="tpl-seam" d={x.lines.map((l) => linePath(p.map, l)).join('')} />}
        </g>
      ))}
    </>
  );
}

/** Podlaha pohledu a obrys prázdné šablony. */
export function StageBase(p: {
  map: StageMap;
  bounds: StageBounds;
  w: number;
  floor: boolean;
  empty: boolean;
}) {
  const { map, bounds: b } = p;
  const [x0, x1] = [map.x(b.x0), map.x(b.x1)];
  const [y0, y1] = [map.y(b.y0), map.y(b.y1)];
  return (
    <>
      {p.floor && <path class="tpl-floor" d={`M0 ${f(map.y(0))}H${p.w}`} />}
      {p.empty && (
        <rect class="tpl-env" x={x0} y={Math.min(y0, y1)} width={x1 - x0} height={Math.abs(y1 - y0)} />
      )}
    </>
  );
}
