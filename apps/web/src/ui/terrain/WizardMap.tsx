// Mapa průvodce (maketa PR1): letecký snímek, parcely, rámeček okolí a dům. Tažení rámečku posune střed, tažení
// rohu vybere jinou velikost; nic přitom neodchází. Mapa se vystředí na rámeček až po puštění.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JtskPoint } from '@bim-light/core';
import { SIZES } from './wizard-data.ts';
import type { TerrainWizard } from './wizard.ts';

type Pt = readonly [number, number];
interface Drag {
  readonly from: Pt;
  readonly center: JtskPoint;
  /** Střed mapy při tažení stojí. */
  readonly view: JtskPoint;
  readonly corner: boolean;
  /** Rámeček se hne až po 4 px, klik polohu nezmění. */
  moving: boolean;
}

const path = (pts: readonly Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}z`;

function useSize() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Pt>([600, 600]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setSize([el.clientWidth, el.clientHeight]);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { box, size };
}

function North({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 48)`} class="tw-north">
      <circle r="16" />
      <path d="M0-12 7 10 0 5-7 10z" />
      <text y="-21">S</text>
    </g>
  );
}

function Frame(p: { at: Pt; side: number; metres: number; w: number; h: number; move: boolean }) {
  const [x, y] = p.at;
  const r = p.side;
  const top = Math.max(y, 0);
  const corners: Pt[] = [[0, 0], [r, 0], [r, r], [0, r]]; // prettier-ignore
  return (
    <g>
      <path class="tw-shade" fill-rule="evenodd" d={`M0 0H${p.w}V${p.h}H0zM${x} ${y}v${r}h${r}v${-r}z`} />
      <rect class="tw-frame-halo" x={x} y={y} width={r} height={r} />
      <rect
        class="tw-frame"
        x={x}
        y={y}
        width={r}
        height={r}
        data-testid="terrain-frame"
        data-drag={p.move ? 'move' : undefined}
      />
      {corners.map(([a, b], i) => (
        <rect
          key={i}
          class={`tw-corner c${i}`}
          x={x + a - 5}
          y={y + b - 5}
          width="10"
          height="10"
          data-drag={p.move ? 'corner' : undefined}
        />
      ))}
      <rect class="tw-tag" x={x + r / 2 - 46} y={top + 7} width="92" height="22" rx="5" />
      <text class="tw-tag-text" x={x + r / 2} y={top + 22}>
        {p.metres} × {p.metres} m
      </text>
    </g>
  );
}

/** Tažení rámečku nebo rohu; vrací střed mapy, který při tažení stojí. */
function useDrag(w: TerrainWizard, k: number) {
  const drag = useRef<Drag | null>(null);
  const [, redraw] = useState(0);
  const down = (e: PointerEvent) => {
    const kind = (e.target as Element).getAttribute('data-drag');
    if (!kind || !w.center || e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = {
      from: [e.clientX, e.clientY],
      center: w.center,
      view: w.center,
      corner: kind === 'corner',
      moving: false,
    };
    e.preventDefault();
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [px, py] = [e.clientX - d.from[0], e.clientY - d.from[1]];
    d.moving ||= Math.hypot(px, py) >= 4;
    if (!d.moving) return;
    const [dx, dy] = [px / k, py / k];
    if (!d.corner) return w.moveTo([d.center[0] + dx, d.center[1] - dy]);
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const half = Math.max(
      Math.abs(e.clientX - r.left - r.width / 2),
      Math.abs(e.clientY - r.top - r.height / 2),
    );
    const side = (2 * half) / k;
    const near = [...SIZES].sort((a, b) => Math.abs(a - side) - Math.abs(b - side))[0];
    if (near && near !== w.size) w.setSize(near);
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    redraw((n) => n + 1);
  };
  return {
    drag,
    handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up },
  };
}

export function WizardMap({ w, still }: { w: TerrainWizard; still: boolean }) {
  const { box, size } = useSize();
  const [width, height] = size;
  const zoom = useRef(200);
  // Měřítko se mění až po puštění rohu, jinak by rámeček utíkal pod myší.
  const { drag, handlers } = useDrag(w, (0.69 * Math.min(width, height)) / zoom.current);
  if (!drag.current) zoom.current = w.size;
  const k = (0.69 * Math.min(width, height)) / zoom.current;
  const { center, area } = w;
  const view = drag.current?.view ?? center;
  const px = ([e, n]: JtskPoint): Pt =>
    view ? [(e - view[0]) * k + width / 2, height / 2 - (n - view[1]) * k] : [0, 0];
  const photo = w.want.photo ? area?.photo : undefined;
  const parcels = w.want.parcels ? (area?.parcels ?? []) : [];
  const lines = parcels.flatMap((p) => p.rings.map((r) => path(r.map(px)))).join('');
  const corner = center && px([center[0] - w.size / 2, center[1] + w.size / 2]);
  return (
    <div class="tw-map" ref={box} data-testid="terrain-map">
      {center && area ? (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} {...handlers}>
          {photo && (
            <MapPhoto
              href={photo.data}
              at={px([photo.box.x0, photo.box.y1])}
              side={(photo.box.x1 - photo.box.x0) * k}
            />
          )}
          <path class="tw-parcel-halo" d={lines} />
          <path class="tw-parcel" d={lines} />
          {corner && (
            <Frame
              at={corner}
              side={w.size * k}
              metres={w.size}
              w={width}
              h={height}
              move={!still && !w.busy}
            />
          )}
          <House w={w} px={px} />
          <North x={width - 32} />
        </svg>
      ) : (
        <p class="tw-map-empty">
          {center
            ? 'Projekt už má polohu, rámeček bude kolem domu. Mapa se ukáže po stažení.'
            : 'Napiš adresu nebo parcelu a stiskni Enter. Pak se tady ukáže mapa.'}
        </p>
      )}
      {area && (photo || lines) && <div class="tw-credit">Ortofoto a parcely: © ČÚZK, CC BY 4.0</div>}
    </div>
  );
}

const MapPhoto = (p: { href: string; at: Pt; side: number }) => (
  <image href={p.href} x={p.at[0]} y={p.at[1]} width={p.side} height={p.side} preserveAspectRatio="none" />
);

/** Obrys domu; bez stěn značka středu. */
function House({ w, px }: { w: TerrainWizard; px: (p: JtskPoint) => Pt }) {
  const rings = w.houseRings;
  if (rings.length) return <path class="tw-house" d={rings.map((r) => path(r.map(px))).join('')} />;
  const [x, y] = px(w.center as JtskPoint);
  return <circle class="tw-house" cx={x} cy={y} r="6" />;
}
