// Náhled značky v editoru (STAV-predmety P2 4): soustava předmětu ve skutečné velikosti, čelo dole, obálka
// kusu čárkovaně, pod ní tence modře průmět 3D geometrie typu (podklad P3 1), tvary podle role (obrys silněji, zakrytá čárkovaně), výplně, vybraný tvar zvýrazněný
// a rozkreslený tvar s bodem pod myší. Klik / dvojklik předá body stavu okna.
import { flatten, snapSymbolPoint, type Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import {
  currentSymbol,
  finishSymbolDraft,
  setHover,
  symbolClick,
  type SymbolEditorState,
} from './symbol-editor-state.ts';

const PICK_PX = 8;
const WIDTH: Readonly<Record<string, number>> = { outline: 2, inner: 1, hidden: 1 };

const path = (pts: readonly Vec2[], closed: boolean) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ') + (closed ? ' Z' : '');

function Shapes({ s, st }: { s: Session; st: SymbolEditorState }) {
  const flat = flatten(currentSymbol(s, st)?.shapes ?? []);
  return (
    <>
      {flat.map((f, i) =>
        f.kind === 'fill' ? (
          <path key={i} class={`fill${i === st.selected ? ' sel' : ''}`} d={path(f.points, true)} />
        ) : (
          <path
            key={i}
            class={`line ${f.role}${i === st.selected ? ' sel' : ''}`}
            stroke-width={WIDTH[f.role]}
            d={path(f.points, f.closed)}
          />
        ),
      )}
    </>
  );
}

export function SymbolCanvas({ s, st }: { s: Session; st: SymbolEditorState }) {
  const sym = currentSymbol(s, st);
  if (!sym) return null;
  const m = Math.max(sym.width, sym.depth) * 0.15;
  const vb = { x: -m, y: -m, w: sym.width + 2 * m, h: sym.depth + 2 * m };
  /** Bod myši v soustavě značky a tolerance (mm) odpovídající několika pixelům. */
  const at = (e: MouseEvent) => {
    const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const k = Math.max(vb.w / r.width, vb.h / r.height);
    const ox = vb.x - (r.width * k - vb.w) / 2;
    const oy = vb.y - (r.height * k - vb.h) / 2;
    return { p: { x: ox + (e.clientX - r.left) * k, y: oy + (e.clientY - r.top) * k }, tol: PICK_PX * k };
  };
  const hover = st.hover && st.tool !== 'select' ? [st.hover] : [];
  const draft = [...st.draft, ...hover];
  return (
    <svg
      class="item-symbol-canvas"
      data-testid="item-symbol-canvas"
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      onClick={(e) => {
        const { p, tol } = at(e);
        symbolClick(s, p, tol);
      }}
      onDblClick={() => finishSymbolDraft(s)}
      onMouseMove={(e) => {
        const { p, tol } = at(e);
        setHover(s, st.tool === 'select' ? null : snapSymbolPoint(p, sym.shapes, tol, sym.guides));
      }}
      onMouseLeave={() => setHover(s, null)}
    >
      <rect class="envelope" x={0} y={0} width={sym.width} height={sym.depth} />
      <g class="underlay" data-testid="item-symbol-underlay">
        {sym.guides.map((g, i) => (
          <path key={i} d={path(g, true)} />
        ))}
      </g>
      <Shapes s={s} st={st} />
      {draft.length > 0 && <path class="draft" d={path(draft, false)} />}
      {draft.map((p, i) => (
        <circle key={`d${i}`} class="draft-point" cx={p.x} cy={p.y} r={vb.w / 150} />
      ))}
    </svg>
  );
}
