// Vrstva nad obrázkem pohledu, když je otevřená sekce Členění (docs/maketa-editor-typu.md, pravidlo 5): vybrané pole,
// pole a úchopy dělení pod myší, místo rozdělení, vodítka, značka přichycení a psané číslo.
import type { Vec2, WindowType } from '@bim-light/core';
import { mm, path } from '../../../field-picture/drawing.ts';
import { rem, type P2 } from '../../../field-picture/solids.ts';
import { picParts, shownEdge, type PicPanel, type PicSplit } from '../../../window-picture/parts.ts';
import type { Session } from '../../../../session/session.ts';
import type { StageSize } from '../../shell/types.ts';
import type { PlaneDragView } from '../../../../interaction/plane-drag.ts';
import { dirOf } from './divide.ts';
import { stageMap, type StageMap } from './stage-map.ts';
import type { GridEdit } from './state.ts';
import { panelText } from '../summary.ts';
import { useStage } from './use-stage.ts';

type Stage = ReturnType<typeof useStage>;

const id = (p: readonly number[]) => p.join('.') || 'root';
const outline = (pts: readonly P2[], m: StageMap) => `${path(pts.map(([x, z]) => m.to(x, z)))}Z`;

/** Čára dělení v poli a velikosti obou nových dílů. */
function Ghost({
  t,
  q,
  at,
  g,
  m,
}: {
  t: WindowType;
  q: PicPanel;
  at: { x: number; y: number };
  g: GridEdit;
  m: StageMap;
}) {
  if (g.tool === 'select') return null;
  const dir = dirOf(g.tool);
  const { x0, x1, z0, z1 } = q.rect;
  const cols = dir === 'cols';
  const v = cols ? at.x : at.y;
  const [a, b] = cols ? [m.to(v, z0), m.to(v, z1)] : [m.to(x0, v), m.to(x1, v)];
  const ends = cols ? [x0, x1] : [z0, z1];
  return (
    <g class="tg-ghost" data-testid="grid-ghost">
      <path d={path([a, b])} />
      {ends.map((e) => {
        const c = (v + e) / 2;
        const [x, y] = cols ? m.to(c, z0 + (z1 - z0) * 0.12) : m.to(x0 + (x1 - x0) * 0.5, c);
        return (
          <text key={e} x={x} y={y} text-anchor="middle" dominant-baseline="central">
            {mm(Math.abs(v - shownEdge(t, dir, e)))}
          </text>
        );
      })}
    </g>
  );
}

function Marks({ v, cursor, m }: { v: PlaneDragView; cursor: Vec2 | null; m: StageMap }) {
  const [cx, cy] = cursor ? m.to(cursor.x, cursor.y) : [0, 0];
  const snap = v.snap && { at: m.to(v.snap.point.x, v.snap.point.y), label: v.snap.label };
  return (
    <g class="tg-marks">
      {v.guides.map(([a, b], i) => (
        <path key={i} class="tg-guide" d={path([m.to(a.x, a.y), m.to(b.x, b.y)])} />
      ))}
      {snap && <rect class="tg-snap" x={snap.at[0] - 4.5} y={snap.at[1] - 4.5} width="9" height="9" />}
      {snap?.label && (
        <text class="tg-label" data-testid="grid-snap" x={snap.at[0] + 9} y={snap.at[1] - 9}>
          {snap.label}
        </text>
      )}
      {v.typed !== null && (
        <text class="tg-label typed" data-testid="grid-typed" x={cx + 12} y={cy + 18}>
          {v.typed.replace('.', ',')} mm ↵
        </text>
      )}
    </g>
  );
}

/** Úchop hranice dílů: široký neviditelný pruh přes celé dělení. */
function Grip(p: { split: PicSplit; index: number; m: StageMap; onGrab: (e: PointerEvent) => void }) {
  const { split: s, index: i, m } = p;
  const { x0, x1, z0, z1 } = s.rect;
  const b = s.bounds[i + 1] ?? 0;
  const cols = s.dir === 'cols';
  const ends = cols ? [m.to(x0 + b, z0), m.to(x0 + b, z1)] : [m.to(x0, z1 - b), m.to(x1, z1 - b)];
  const bar = Math.max(9, (s.bar ?? 0) * m.s);
  return (
    <path
      class={`tg-grip ${s.dir}`}
      style={{ strokeWidth: bar }}
      data-testid={`grid-divider-${id(s.path)}-${i}`}
      d={path(ends)}
      onPointerDown={p.onGrab}
    >
      <title>{cols ? 'Táhni do stran' : 'Táhni nahoru nebo dolů'} – číslo a Enter zadá velikost dílu</title>
    </path>
  );
}

export interface OverlayProps {
  s: Session;
  /** Uložený typ (úchopy, příkazy) a typ s rozepsanými hodnotami (obrys vybraného pole). */
  t: WindowType;
  shown: WindowType;
  g: GridEdit;
  size: StageSize;
  outside: boolean;
}

/** Pole pod myší: klik je vybere, nebo v něm nástroj udělá dělení. */
function Panels({ t, g, m, st }: { t: WindowType; g: GridEdit; m: StageMap; st: Stage }) {
  const does = g.tool === 'select' ? 'klikni pro výběr pole' : 'klikni, kde se pole rozdělí';
  return (
    <>
      {picParts(t).panels.map((q) => (
        <path
          key={id(q.path)}
          class="tg-panel"
          data-testid={`grid-panel-${id(q.path)}`}
          d={outline(q.outline, m)}
          {...st.onPanel(q)}
        >
          <title>
            {panelText(q.panel)} – {does}
          </title>
        </path>
      ))}
    </>
  );
}

function Grips({ t, m, st }: { t: WindowType; m: StageMap; st: Stage }) {
  return (
    <>
      {picParts(t).splits.flatMap((x) =>
        x.sizes
          .slice(1)
          .map((_, i) => (
            <Grip key={`${id(x.path)}-${i}`} split={x} index={i} m={m} onGrab={(e) => st.grab(x, i, e)} />
          )),
      )}
    </>
  );
}

export function GridOverlay({ s, t, shown, g, size, outside }: OverlayProps) {
  const m = stageMap(t, size, outside);
  const st = useStage({ s, t, g, map: m });
  const picked = picParts(shown).panels.find((q) => id(q.path) === id(g.path));
  const select = g.tool === 'select';
  return (
    <svg
      ref={st.svg}
      font-size="11.5"
      class={`tg-overlay ${select ? '' : 'split'}${st.dragging ? ' drag' : ''}`}
      width={rem(size.w)}
      height={rem(size.h)}
      viewBox={`0 0 ${size.w} ${size.h}`}
      data-testid="grid-overlay"
    >
      {picked && (
        <path
          class="tg-picked"
          data-testid="grid-picked"
          data-path={id(g.path)}
          d={outline(picked.outline, m)}
        />
      )}
      <Panels t={t} g={g} m={m} st={st} />
      {select && <Grips t={t} m={m} st={st} />}
      {st.ghost && <Ghost t={t} q={st.ghost.panel} at={st.ghost.at} g={g} m={m} />}
      <Marks v={st.marks} cursor={st.cursor} m={m} />
    </svg>
  );
}
