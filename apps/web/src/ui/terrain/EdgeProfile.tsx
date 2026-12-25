// Průběh hrany po délce (maketa DX3 dole): výšky vrcholů, plný kroužek = bod geodeta, prázdný = dopočteno, konec bez
// výšky čárkovaně.
import type { EdgeVertex, ResolvedEdge } from '@bim-light/core';
import { vertexText } from './edge-texts.ts';
import { cz } from './parts.tsx';
import { useBox } from './SurveyMap.tsx';

/** Blíž u sebe (px) už popisky nejsou čitelné. */
const APART = 44;

const path = (pts: readonly (readonly [number, number])[]) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

export function EdgeProfile({ r }: { r: ResolvedEdge }) {
  const { box, size } = useBox();
  const [w, h] = size;
  const known = r.vertices.filter((v): v is EdgeVertex & { z: number } => v.z !== null);
  const feet = known.filter((v): v is EdgeVertex & { z: number; low: number } => v.low !== null);
  const zs = [...known.map((v) => v.z), ...feet.map((v) => v.low)];
  const [lo, hi] = [Math.min(...zs) - 0.35, Math.max(...zs) + 0.5];
  const X = (at: number) => 46 + (at / (r.length || 1)) * (w - 92);
  const Y = (z: number) => h - 34 - ((z - lo) / (hi - lo)) * (h - 84);
  const base = h - 28;
  // Popisek zídky má dvě výšky, u kraje se posune dovnitř.
  const half = feet.length ? 50 : 24;
  const shown = new Set<EdgeVertex>();
  let last = -Infinity;
  for (const v of known)
    if (X(v.at) - last >= (feet.length ? 2 * APART : APART)) {
      shown.add(v);
      last = X(v.at);
    }
  // Poslední známá výška je vždy čitelná.
  const [end, before] = [known.at(-1), [...shown].at(-1)];
  if (end && before && end !== before) {
    shown.delete(before);
    shown.add(end);
  }
  const [first, final] = [known[0], known.at(-1)];
  return (
    <div class="tw-section tw-profile" ref={box} data-testid="edge-profile">
      <svg width={w} height={h} role="img" aria-label={`${r.line.name} po délce`}>
        <text class="start" x={46} y={20}>
          {r.line.name} po délce, {cz(r.length, 1)} m
        </text>
        {known.length > 1 && <path class="run" d={path(known.map((v) => [X(v.at), Y(v.z)]))} />}
        {feet.length > 1 && <path class="run" d={path(feet.map((v) => [X(v.at), Y(v.low)]))} />}
        {known.map((v) => (
          <g key={v.at} class={v.from === 'point' ? 'own' : 'made'}>
            <path class="drop" d={`M${X(v.at)} ${Y(v.low ?? v.z)}V${base}`} />
            {v.low !== null && <circle cx={X(v.at)} cy={Y(v.low)} r={5} />}
            <circle cx={X(v.at)} cy={Y(v.z)} r={5} />
            {shown.has(v) && (
              <text x={Math.min(w - half, Math.max(half, X(v.at)))} y={Y(v.z) - 11}>
                {vertexText(v)}
              </text>
            )}
          </g>
        ))}
        {first && first.at > 0 && (
          <>
            <path class="lost" d={`M${X(0)} ${base}H${X(first.at)}`} />
            <text class="lost-text start" x={X(0) - 20} y={h - 38}>bez výšky</text>
          </>
        )}
        {final && final.at < r.length - 1e-6 && (
          <>
            <path class="lost" d={`M${X(final.at)} ${base}H${X(r.length)}`} />
            <text class="lost-text end" x={X(r.length) + 20} y={h - 38}>bez výšky</text>
          </>
        )}
        {!known.length && <text class="lost-text" x={w / 2} y={h / 2}>bez výšky</text>}
      </svg>
    </div>
  );
} // prettier-ignore
