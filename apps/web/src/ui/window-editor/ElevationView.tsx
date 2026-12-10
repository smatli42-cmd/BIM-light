// Pohled na okno v editoru (Ardit Editor okna): obrysy z jádra (windowElevation), kóty šířky a výšky
// a dílů, značky otvírání; zvenku zrcadlově a značky čárkovaně (otvírání dovnitř). Klik do pole: Výběr
// pole vybere, Sloupek / Příčka ho v místě kliknutí rozdělí (příkaz windowType.splitPanel).
import { windowElevation, type GridPath, type GridRect, type Vec2, type WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { WindowEditorState } from '../../session/window-state.ts';
import { Dividers } from './Dividers.tsx';

const PAD = 520;
const same = (a: GridPath | null, b: GridPath) =>
  !!a && a.length === b.length && a.every((v, i) => v === b[i]);

function Dim({ a, b, off, vertical }: { a: number; b: number; off: number; vertical?: boolean }) {
  const t = 60;
  const text = String(Math.round(b - a));
  if (vertical)
    return (
      <g class="we-dim">
        <line x1={off} y1={-a} x2={off} y2={-b} />
        <line x1={off - t} y1={-a + t} x2={off + t} y2={-a - t} />
        <line x1={off - t} y1={-b + t} x2={off + t} y2={-b - t} />
        <text x={off - 50} y={-(a + b) / 2} transform={`rotate(-90 ${off - 50} ${-(a + b) / 2})`}>
          {text}
        </text>
      </g>
    );
  return (
    <g class="we-dim">
      <line x1={a} y1={off} x2={b} y2={off} />
      <line x1={a - t} y1={off + t} x2={a + t} y2={off - t} />
      <line x1={b - t} y1={off + t} x2={b + t} y2={off - t} />
      <text x={(a + b) / 2} y={off - 40}>
        {text}
      </text>
    </g>
  );
}

const pts = (p: readonly Vec2[], fx: (x: number) => number) => p.map((q) => `${fx(q.x)},${-q.y}`).join(' ');

interface PanelClick {
  readonly e: MouseEvent;
  readonly path: GridPath;
  readonly rect: GridRect;
  readonly fx: (x: number) => number;
}

/** Klik do pole: Sloupek / Štulp / Příčka ho v místě kliknutí rozdělí, Výběr ho vybere. */
function onPanelClick(s: Session, t: WindowType, st: WindowEditorState, c: PanelClick) {
  const svg = (c.e.currentTarget as SVGGraphicsElement).ownerSVGElement;
  const m = svg?.getScreenCTM();
  if (!svg || !m) return;
  const p = new DOMPoint(c.e.clientX, c.e.clientY).matrixTransform(m.inverse());
  const x = c.fx(p.x);
  const z = -p.y;
  const split = (dir: 'cols' | 'rows', at: number, bar?: number) =>
    s.run('windowType.splitPanel', {
      typeId: t.id,
      path: c.path,
      dir,
      at: Math.round(at),
      ...(bar !== undefined ? { bar } : {}),
    });
  if (st.tool === 'cols') split('cols', x - c.rect.x0);
  else if (st.tool === 'stulp') split('cols', x - c.rect.x0, 0);
  else if (st.tool === 'rows') split('rows', c.rect.z1 - z);
  else st.path = c.path;
  s.changed();
}

export function ElevationView({ s, t, st }: { s: Session; t: WindowType; st: WindowEditorState }) {
  const el = windowElevation(t);
  const W = el.width;
  const H = el.height;
  const outside = st.side === 'outside';
  const fx = (x: number) => (outside ? W - x : x);
  const click = (e: MouseEvent, path: GridPath, rect: GridRect) =>
    onPanelClick(s, t, st, { e, path, rect, fx });
  // Kóty dílů: osy sloupků i štulpů (hranice sloupcových dělení).
  const cols = el.splits
    .filter((sp) => sp.dir === 'cols')
    .flatMap((sp) => sp.bounds.slice(1, -1).map((b) => sp.rect.x0 + b));
  const xs = [0, ...cols.map(fx), W].sort((a, b) => a - b);
  return (
    <svg
      class="we-elevation"
      data-testid="window-elevation"
      viewBox={`${-PAD} ${-H - PAD / 2} ${W + 1.5 * PAD} ${H + 1.5 * PAD}`}
      preserveAspectRatio="xMidYMid meet"
    >
      {el.panels.map((p) => (
        <polygon
          key={p.path.join('.')}
          data-testid={`window-panel-${p.path.join('.') || 'root'}`}
          class={same(st.path, p.path) ? 'we-panel selected' : 'we-panel'}
          points={pts(p.polygon, fx)}
          onClick={(e) => click(e, p.path, p.rect)}
        />
      ))}
      {el.lines.map((l, i) => {
        const cls = `we-line we-${l.role === 'otvírání' ? 'symbol' : l.role === 'otvor' ? 'opening' : 'body'}${outside && l.role === 'otvírání' ? ' dashed' : ''}`;
        return l.closed ? (
          <polygon key={i} class={cls} points={pts(l.points, fx)} />
        ) : (
          <polyline key={i} class={cls} points={pts(l.points, fx)} />
        );
      })}
      {st.tool === 'select' && <Dividers s={s} t={t} splits={el.splits} fx={fx} />}
      <Dim a={0} b={W} off={180} />
      {xs.length > 2 && xs.slice(1).map((x, i) => <Dim key={i} a={xs[i] as number} b={x} off={360} />)}
      <Dim a={0} b={H} off={-200} vertical />
    </svg>
  );
}
