// Mapa okna Přidat podklady (maketa PK1): snímek z projektu nebo z Ukázat mapu, parcely, stavba a výřez. Rámeček se
// táhne, roh ho zvětší; nic přitom neodchází. Mapa stojí, hýbe se jen rámeček.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JtskPoint } from '@bim-light/core';
import { Button } from '../kit/Button.tsx';
import type { BackdropAdder } from './add.ts';
import { NorthArrow } from './SiteWindowView.tsx';

type Pt = readonly [number, number];
type Grab = 'move' | 'corner';
interface Drag {
  readonly from: Pt;
  readonly center: JtskPoint;
  readonly grab: Grab;
  /** Rámeček se hne až po 4 px. */
  moving: boolean;
}
/** Výřez C.1 s okrajem se do mapy vejde celý (m). */
const SHOWN = [803, 610] as const;

const path = (pts: readonly Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}z`;

function useSize() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Pt>([596, 596]);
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

function useDrag(a: BackdropAdder, k: number, frame: () => Pt) {
  const drag = useRef<Drag | null>(null);
  const down = (e: PointerEvent) => {
    const grab = (e.target as Element).getAttribute('data-drag') as Grab | null;
    if (!grab || !a.center || e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { from: [e.clientX, e.clientY], center: a.center, grab, moving: false };
    e.preventDefault();
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.from[0], e.clientY - d.from[1]];
    d.moving ||= Math.hypot(dx, dy) >= 4;
    if (!d.moving) return;
    if (d.grab === 'move') return a.moveTo([d.center[0] + dx / k, d.center[1] - dy / k]);
    // Roh: výřez se zvětší kolem svého středu.
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const [cx, cy] = frame();
    a.resize((2 * Math.abs(e.clientX - r.left - cx)) / k, (2 * Math.abs(e.clientY - r.top - cy)) / k);
  };
  const up = () => void (drag.current = null);
  return { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
}

function Frame({ a, at, k, size }: { a: BackdropAdder; at: Pt; k: number; size: Pt }) {
  const [w, h] = [a.size.width * k, a.size.depth * k];
  const [x, y] = [at[0] - w / 2, at[1] - h / 2];
  const corners: Pt[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; // prettier-ignore
  // Štítek nad rámečkem; u velkého výřezu uvnitř, ať nevyleze z mapy.
  const tag = h > 120 ? Math.max(y, 0) + 8 : y - 28;
  return (
    <g>
      <path
        class="tw-shade"
        fill-rule="evenodd"
        d={`M0 0H${size[0]}V${size[1]}H0zM${x} ${y}v${h}h${w}v${-h}z`}
      />
      <rect class="tw-frame-halo" x={x} y={y} width={w} height={h} />
      <rect class="tw-frame" x={x} y={y} width={w} height={h} data-drag="move" data-testid="add-frame" />
      {corners.map(([cx, cy], i) => (
        <rect
          key={i}
          class={`tw-corner c${i}`}
          x={cx - 5}
          y={cy - 5}
          width="10"
          height="10"
          data-drag="corner"
          data-testid={`add-corner-${i}`}
        />
      ))}
      <rect class="tw-tag" x={at[0] - 74} y={tag} width="148" height="22" rx="5" />
      <text class="tw-tag-text" x={at[0]} y={tag + 15}>
        {a.sheet.mark} · {a.size.width} × {a.size.depth} m
      </text>
    </g>
  );
}

function Empty({ a }: { a: BackdropAdder }) {
  return (
    <div class="tw-map-empty">
      {a.center ? (
        <div>
          <p>V projektu zatím není snímek okolí. Výřez {a.sheet.mark} bude kolem stavby.</p>
          <Button testid="add-show-map" disabled={!!a.busy} onClick={() => void a.showMap()}>
            {a.busy === 'map' ? 'Stahuji mapu…' : 'Ukázat mapu'}
          </Button>
        </div>
      ) : (
        <p>Projekt nemá polohu. Napiš adresu nebo parcelu a stiskni Enter, pak se tady ukáže mapa.</p>
      )}
    </div>
  );
}

export function AddMap({ a }: { a: BackdropAdder }) {
  const { box, size } = useSize();
  const [width, height] = size;
  const k = Math.min(width / SHOWN[0], height / SHOWN[1]);
  // Mapa stojí na místě, kde se okno otevřelo nebo kam vedlo hledání.
  const home = useRef<{ key: JtskPoint | null; at: JtskPoint } | null>(null);
  if (a.center && (!home.current || home.current.key !== a.place))
    home.current = { key: a.place, at: a.center };
  const mid = home.current?.at ?? ([0, 0] as const);
  const px = ([e, n]: JtskPoint): Pt => [(e - mid[0]) * k + width / 2, height / 2 - (n - mid[1]) * k];
  const at = px(a.center ?? mid);
  const handlers = useDrag(a, k, () => at);
  const parcels = a.want.parcels ? a.knownParcels : [];
  const lines = parcels.flatMap((p) => p.rings.map((r) => path(r.map(px)))).join('');
  if (!a.center || (!a.pictures.length && !lines))
    return (
      <div class="tw-map" ref={box} data-testid="add-map">
        <Empty a={a} />
      </div>
    );
  return (
    <div class="tw-map" ref={box} data-testid="add-map">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} {...handlers}>
        {a.pictures.map((p, i) => {
          const [x, y] = px([p.box.x0, p.box.y1]);
          const [w, h] = [(p.box.x1 - p.box.x0) * k, (p.box.y1 - p.box.y0) * k];
          return <image key={i} href={p.data} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />;
        })}
        <path class="tw-parcel-halo" d={lines} />
        <path class="tw-parcel" d={lines} />
        <path class="sp-house" d={a.subject.map((r) => path(r.map(px))).join('')} />
        <Frame a={a} at={at} k={k} size={size} />
        <NorthArrow x={width - 30} y={46} />
      </svg>
      {!a.overview && (
        <div class="sp-map-more">
          <Button testid="add-show-map" disabled={!!a.busy} onClick={() => void a.showMap()}>
            {a.busy === 'map' ? 'Stahuji mapu…' : 'Ukázat mapu'}
          </Button>
        </div>
      )}
      <div class="tw-credit">Mapa: © ČÚZK, CC BY 4.0</div>
    </div>
  );
}
