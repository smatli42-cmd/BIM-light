// Náhled předmětu s kusem desky (uživatel 2026-12-22): pohled zepředu, deska v řezu středem otvoru. V nástroji Předmět
// před vložením a u typu; předmět bez osazení obrázek nemá. Počítá jádro (seatedPicture), nic se neukládá.
import {
  seatedPicture,
  solidKernelVersion,
  type ItemParams,
  type ItemTemplate,
  type Seating,
} from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import { CounterShape, withCounter } from '../template-editor/CounterShape.tsx';
import { stageMap } from '../template-editor/stage-place.ts';

/** Velikost obrázku: velký nad volbou, malý v dlaždici. */
const SIZES = { big: [240, 84], tile: [84, 46] } as const;
const f = (v: number) => Math.round(v * 100) / 100;

export function SeatedPreview(p: {
  t: ItemTemplate;
  params: ItemParams;
  value: Seating | undefined;
  testid?: string;
  /** Malý obrázek v dlaždici volby. */
  tile?: boolean;
}) {
  const { t, value } = p;
  const [W, H] = SIZES[p.tile ? 'tile' : 'big'];
  const pic = useMemo(
    () => seatedPicture(t, value ? { seating: value } : {}, p.params),
    [t, value?.kind, value?.above, JSON.stringify(p.params), solidKernelVersion()],
  );
  if (!pic) return null;
  const pts = pic.parts.flatMap((x) => x.polygons.flatMap((q) => q.outer));
  const box = {
    ...{ x0: Math.min(...pts.map((q) => q.x)), x1: Math.max(...pts.map((q) => q.x)) },
    ...{ y0: Math.min(...pts.map((q) => q.y)), y1: Math.max(...pts.map((q) => q.y)) },
  };
  const bounds = withCounter(box, pic.counter, 'front');
  const map = stageMap(bounds, 'front', W, H, false, { z: 1, dx: 0, dy: 0 });
  const ring = (r: readonly { x: number; y: number }[]) =>
    `M${r.map((q) => `${f(map.x(q.x))} ${f(map.y(q.y))}`).join('L')}Z`;
  return (
    <svg
      class={p.tile ? 'seat-pic' : 'seat-preview'}
      viewBox={`0 0 ${W} ${H}`}
      data-testid={p.testid}
      aria-hidden="true"
    >
      <CounterShape counter={pic.counter} view="front" map={map}>
        {pic.parts.map((x, i) => (
          <path
            key={i}
            class="seat-item"
            fill-rule="evenodd"
            d={x.polygons.flatMap((q) => [q.outer, ...q.holes].map(ring)).join('')}
          />
        ))}
      </CounterShape>
    </svg>
  );
}
