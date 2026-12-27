// Nástroj Výřez v editoru sestavy: hostitel společné služby výběru bodu (interaction/plane-pick.ts). U kurzoru je obrys
// výřezu přichycený k hranám desky, osám skříněk a jiným výřezům (Alt volně); klik vezme totéž místo.
import type { FurnitureAssembly, Vec2 } from '@bim-light/core';
import { useMemo, useRef, useState } from 'preact/hooks';
import { PlanePick } from '../../interaction/plane-pick.ts';
import { cutoutSpot } from '../../session/assembly-cutout.ts';
import { asmToolOf } from '../../session/assembly-tool.ts';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { SNAP_PX, usePickEvents } from './assembly-dim-hover.ts';
import type { AssemblyViewKind } from './assembly-pics.tsx';

/** Dosah přichycení v mm plochy; s Alt žádný. */
export const snapReach = (at: Place | null, free: boolean) => (free || !at ? 0 : SNAP_PX / at.k);

/** Místo pod kurzorem s nástrojem Výřez; null = nástroj neběží, řez, nebo myš mimo plochu. */
export function useCutoutPick(
  s: Session,
  a: FurnitureAssembly,
  kind: AssemblyViewKind,
  el: HTMLElement | null,
  toMm: (e: MouseEvent) => Vec2 | null,
  at: Place | null,
) {
  const [, tick] = useState(0);
  const cur = useRef({ toMm, at });
  cur.current = { toMm, at };
  const conv = useRef((e: MouseEvent) => cur.current.toMm(e));
  const free = useRef(false);
  const on = asmToolOf(a.id)?.kind === 'cutout' && kind !== 'section';
  const pick = useMemo(
    () =>
      on
        ? new PlanePick({
            // Bod zůstává nepřichycený: přichycuje se celý obrys výřezu, ne kurzor.
            snap: (p, alt) => ((free.current = alt), { at: p, label: null }),
          })
        : null,
    [on, kind, a.id],
  );
  usePickEvents(pick, el, conv, tick);
  const p = pick?.view()?.at;
  return p ? cutoutSpot(s, a.id, kind, p, snapReach(at, free.current)) : null;
}

/** Náhled výřezu a popisek přichycení; mimo desku se obrys neukáže. */
export function CutoutGhost({ spot, at }: { spot: ReturnType<typeof useCutoutPick>; at: Place }) {
  if (!spot?.ring) return null;
  const [x, y] = [at.x + spot.at.x * at.k, at.y - spot.at.y * at.k];
  return (
    <g data-testid="asm-cutout-ghost">
      <polygon
        class="d-box"
        points={spot.ring.map((q) => `${at.x + q.x * at.k},${at.y - q.y * at.k}`).join(' ')}
      />
      <rect x={x - 5} y={y - 5} width={10} height={10} class="d-snap" />
      {spot.label && (
        <text x={x + 9} y={y + 20} class="d-snapt" data-testid="asm-cutout-snap">
          {spot.label}
        </text>
      )}
    </g>
  );
}
