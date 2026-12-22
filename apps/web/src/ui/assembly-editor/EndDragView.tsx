// Náhled tahu konce společného dílu podle schválené makety A5d (stav s3): duch původního konce, dočasná kóta
// odsazení („+120“), čtvereček přichycení s popiskem („hrana A05.1“) a okénko u kurzoru s poli Odsazení / Délka
// (pole, do kterého se píše, je modré; Tab přepne).
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { EndDragState } from './shared-end-drag.ts';

const sgn = (n: number) => (n > 0 ? `+${n}` : String(n));
const num = (n: number) => n.toLocaleString('cs-CZ').replace(/\u00a0/g, ' ');

/** Bod plochy na ose tahu v poloze `u`, odsunutý o `off` px napříč (dolů, na kolmém rameni doprava). */
const onAxis = (st: EndDragState, at: Place) => {
  const [X, Y] = [(x: number) => at.x + x * at.k, (y: number) => at.y - y * at.k];
  return (u: number, off = 0) =>
    st.dir === 'x' ? { x: X(u), y: Y(st.across) + off } : { x: X(st.across) + off, y: Y(u) };
};

type P = { x: number; y: number };
const seg = (a: P, b: P) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });

export function EndDragView({ st, at }: { st: EndDragState; at: Place }) {
  const r = st.last;
  const pt = onAxis(st, at);
  const snap = st.drag.view().snap;
  // Hrana řady, od které se odsazení měří (odsazení + = přesah ven, maketa s3 „+120“).
  const edge = r ? r.base : 0;
  const text = r && pt((edge + r.x) / 2, 36);
  const mark = r?.snap && pt(r.snap.x);
  return (
    <g data-testid="asm-drag">
      <line {...seg(pt(st.x0, -14), pt(st.x0, 14))} class="d-ghost" />
      {r && !r.error && (
        <>
          <line {...seg(pt(st.x0), pt(r.x))} class="d-prev" data-testid="asm-drag-preview" />
          {r.offset !== 0 && text && (
            <>
              <line {...seg(pt(edge, 22), pt(r.x, 22))} class="d-tdim" />
              <text x={text.x} y={text.y} class="d-tdt">
                {sgn(Math.round(r.offset))}
              </text>
            </>
          )}
        </>
      )}
      {snap?.label && mark && (
        <>
          <rect x={mark.x - 5} y={mark.y - 5} width={10} height={10} class="d-snap" />
          <text x={mark.x + 9} y={mark.y + 22} class="d-snapt">
            {snap.label}
          </text>
        </>
      )}
    </g>
  );
}

/** Okénko s čísly u konce dílu (Odsazení / Délka); chyba tahu místo čísel. */
export function Tracker(p: { st: EndDragState; at: Place; scale: number }) {
  const { st, at } = p;
  const r = st.last;
  const typed = st.drag.view().typed;
  if (!r) return null;
  const q = onAxis(st, at)(r.x);
  const left = (q.x + 16) * p.scale;
  const top = (q.y + 48) * p.scale;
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
