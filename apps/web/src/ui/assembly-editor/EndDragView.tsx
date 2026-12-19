// Náhled tahu konce společného dílu podle schválené makety A5d (stav s3): duch původního konce, dočasná kóta
// odsazení („+120“), čtvereček přichycení s popiskem („hrana A05.1“) a okénko u kurzoru s poli Odsazení / Délka
// (pole, do kterého se píše, je modré; Tab přepne).
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { EndDragState } from './shared-end-drag.ts';

const sgn = (n: number) => (n > 0 ? `+${n}` : String(n));
const num = (n: number) => n.toLocaleString('cs-CZ').replace(/\u00a0/g, ' ');

export function EndDragView({ st, at, y }: { st: EndDragState; at: Place; y: number }) {
  const r = st.last;
  const X = (x: number) => at.x + x * at.k;
  const Y = at.y - y * at.k;
  const snap = st.drag.view().snap;
  // Hrana kusu, od které se odsazení měří (odsazení + = přesah ven, maketa s3 „+120“).
  const edge = r ? r.x + (st.end === 'start' ? r.offset : -r.offset) : 0;
  return (
    <g data-testid="asm-drag">
      <line x1={X(st.x0)} x2={X(st.x0)} y1={Y - 14} y2={Y + 14} class="d-ghost" />
      {r && !r.error && (
        <>
          <line x1={X(st.x0)} x2={X(r.x)} y1={Y} y2={Y} class="d-prev" data-testid="asm-drag-preview" />
          {r.offset !== 0 && (
            <>
              <line x1={X(edge)} x2={X(r.x)} y1={Y + 22} y2={Y + 22} class="d-tdim" />
              <text x={(X(edge) + X(r.x)) / 2} y={Y + 36} class="d-tdt">
                {sgn(Math.round(r.offset))}
              </text>
            </>
          )}
        </>
      )}
      {snap?.label && r?.snap && (
        <>
          <rect x={X(r.snap.x) - 5} y={Y - 5} width={10} height={10} class="d-snap" />
          <text x={X(r.snap.x) + 9} y={Y + 22} class="d-snapt">
            {snap.label}
          </text>
        </>
      )}
    </g>
  );
}

/** Okénko s čísly u konce dílu (Odsazení / Délka); chyba tahu místo čísel. */
export function Tracker(p: { st: EndDragState; at: Place; y: number; scale: number }) {
  const { st, at } = p;
  const r = st.last;
  const typed = st.drag.view().typed;
  if (!r) return null;
  const left = (at.x + r.x * at.k + 16) * p.scale;
  const top = (at.y - p.y * at.k + 48) * p.scale;
  const field = (k: 'offset' | 'length', label: string, v: string) => (
    <div class={`field${st.field === k ? ' on' : ''}`} data-testid={`asm-tracker-${k}`}>
      {label} <b>{st.field === k && typed !== null ? typed : v}</b>
    </div>
  );
  return (
    <div class="tracker asm-tracker" style={{ left: `${left}px`, top: `${top}px` }} data-testid="asm-tracker">
      {r.error ? (
        <div class="field err">{r.error}</div>
      ) : (
        <>
          {field('offset', 'Odsazení', sgn(r.offset))}
          {field('length', 'Délka', num(r.length))}
        </>
      )}
    </div>
  );
}
