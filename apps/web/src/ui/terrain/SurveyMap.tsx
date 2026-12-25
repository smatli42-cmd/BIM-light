// Mapa zaměření v průvodci (maketa DX4, PR3): letecký snímek, body geodeta, hranice zaměření a dům. Projekt bez polohy
// má dům uprostřed zaměření a jde na mapě přetáhnout; do modelu se tu nic nekreslí.
import { useEffect, useRef, useState } from 'preact/hooks';
import { surveyTin, type Compared, type JtskPoint, type SurveyPoint } from '@bim-light/core';
import { signed } from './survey-answers.ts';
import type { SurveyWork } from './survey-work.ts';

type Pt = readonly [number, number];
/** Víc bodů prohlížeč v obrázku neutáhne: zbytek se jen nevykreslí. */
const MOST = 3000;

export function useBox() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Pt>([600, 400]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { box, size };
}

const path = (pts: readonly Pt[]) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

const diffClass = (d: number) => (Math.abs(d) <= 0.3 ? 'ok' : d > 0 ? 'up' : 'down');

function Dots(p: { w: SurveyWork; px: (p: JtskPoint) => Pt; compared: Compared | null | undefined }) {
  const { w, px, compared } = p;
  const every = Math.ceil(w.points.length / MOST);
  if (compared) {
    const far = new Set(compared.outliers);
    return (
      <g>
        {compared.diffs.flatMap(({ index, d }, i) => {
          const q = w.points[index] as SurveyPoint;
          const big = far.has(index);
          if (i % every && !big) return [];
          const [x, y] = px([q.e, q.n]);
          return [
            <circle key={index} class={`tw-diff ${diffClass(d)}`} cx={x} cy={y} r={big ? 8 : 5} />,
            ...(big ? [<text key={`t${index}`} class="tw-diff-text" x={x} y={y - 14}>{signed(d)}</text>] : []),
          ];
        })}
      </g>
    );
  }
  const draw = w.drawing;
  const add = (q: SurveyPoint) => {
    if (!draw) return;
    const first = draw[0];
    const same = first && first[0] === q.e && first[1] === q.n;
    if (same && draw.length > 2) w.setEdge({ ring: draw, drawing: null });
    else if (!draw.some((r) => r[0] === q.e && r[1] === q.n)) w.setEdge({ drawing: [...draw, [q.e, q.n]] });
  };
  return (
    <g>
      {w.points.map((q, i) => {
        if (q.state === 'excluded' || (i % every && !q.state)) return null;
        const [x, y] = px([q.e, q.n]);
        return (
          <circle
            key={i}
            class={`tw-dot${q.state ? ' bad' : ''}${draw ? ' pick' : ''}`}
            cx={x}
            cy={y}
            r={draw ? 5 : 3.3}
            data-testid={draw && !q.state ? 'survey-dot' : undefined}
            onClick={() => add(q)}
          />
        );
      })}
    </g>
  );
} // prettier-ignore

/** Obrys zaměření tak, jak z něj terén vznikne. */
function Border({ w, px }: { w: SurveyWork; px: (p: JtskPoint) => Pt }) {
  const draw = w.drawing;
  if (draw) return <path class="tw-border" d={path(draw.map(px))} />;
  const tin = w.terrain && surveyTin(w.terrain);
  if (!tin) return null;
  const at = (i: number) => px(tin.points[i] as unknown as JtskPoint);
  return <path class="tw-border" d={tin.border.map(([a, b]) => path([at(a), at(b)])).join('')} data-testid="survey-border" />;
} // prettier-ignore

export function SurveyMap({ w, compared }: { w: SurveyWork; compared?: Compared | null }) {
  const { box, size } = useBox();
  const [width, height] = size;
  const { extent, photo } = w;
  const drag = useRef<{ x: number; y: number; at: JtskPoint } | null>(null);
  if (!extent) return <div class="tw-map" ref={box} />;
  const [wide, deep] = extent.size;
  const k = 0.82 * Math.min(width / Math.max(wide, 10), height / Math.max(deep, 10));
  const [ce, cn] = extent.center;
  const px = ([e, n]: JtskPoint): Pt => [(e - ce) * k + width / 2, height / 2 - (n - cn) * k];
  const corner = photo && px([photo.box.x0, photo.box.y1]);
  const parcels = [...(w.model.site?.parcels ?? []), ...(w.ready?.parcels ?? [])];
  const lines = parcels.flatMap((p) => p.rings.map((r) => `${path(r.map(px))}z`)).join('');
  const movable = !w.kept && !compared;
  const rings = w.houseRings;
  const mid = w.houseAt && px(w.houseAt);
  return (
    <div class={`tw-map${photo ? '' : ' plain'}`} ref={box} data-testid="survey-map">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        onPointerDown={(e) => {
          if (!movable || !w.houseAt || !(e.target as Element).hasAttribute('data-house')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, at: w.houseAt };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) w.moveHouse([d.at[0] + (e.clientX - d.x) / k, d.at[1] - (e.clientY - d.y) / k]);
        }}
        onPointerUp={() => (drag.current = null)}
      >
        {photo && corner && (
          <image
            href={photo.data}
            x={corner[0]}
            y={corner[1]}
            width={(photo.box.x1 - photo.box.x0) * k}
            height={(photo.box.y1 - photo.box.y0) * k}
            preserveAspectRatio="none"
          />
        )}
        {!compared && <path class="tw-parcel-halo" d={lines} />}
        {!compared && <path class="tw-parcel" d={lines} />}
        {!compared && (rings.length ? (
          <path class={`tw-house${movable ? ' move' : ''}`} data-house d={rings.map((r) => `${path(r.map(px))}z`).join('')} />
        ) : (
          mid && <circle class={`tw-house${movable ? ' move' : ''}`} data-house cx={mid[0]} cy={mid[1]} r="7" />
        ))}
        {!compared && <Border w={w} px={px} />}
        <Dots w={w} px={px} compared={compared} />
        {!compared && (
          <g transform={`translate(${width - 32} 48)`} class="tw-north">
            <circle r="16" />
            <path d="M0-12 7 10 0 5-7 10z" />
            <text y="-21">S</text>
          </g>
        )}
      </svg>
      {photo && <div class="tw-credit">{compared || !lines ? 'Ortofoto' : 'Ortofoto a parcely'}: © ČÚZK, CC BY 4.0</div>}
    </div>
  );
} // prettier-ignore
