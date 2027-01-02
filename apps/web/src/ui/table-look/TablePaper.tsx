// Tabulka na papíře: klik vybere část a sloupec, hrany sloupců a řádků se táhnou, dvojklik na hranu sloupce ho
// přizpůsobí textu. Kresba je táž jako na výkrese, nad ní leží jen výběr a úchyty (souřadnice v mm papíru).
import type { SchedulePreview, TablePart, TablePlaces } from '@bim-light/core';
import { useRef } from 'preact/hooks';
import { dragSize, dragTip, edgeAt, partAt, selectedPath, type Edge } from './places.ts';
import { PaperCanvas } from './PaperCanvas.tsx';
import { partName, pickPart, type Look, type LookChange } from './use-look.ts';

/** Nejmenší šířka papíru a okraj kolem tabulky (mm). */
const PAPER_W = 200;
const MARGIN = 10;
const MIN_PX = 3;
const DOUBLE_MS = 380;

/** Výřez papíru kolem tabulky i s názvem. */
export function paperBox(v: SchedulePreview): SchedulePreview['box'] {
  const left = Math.min(0, v.box.x);
  const right = Math.max(v.box.x + v.box.w, v.places?.width ?? 0);
  const h = v.box.h + 2 * MARGIN;
  return { x: left - MARGIN, y: v.box.y - MARGIN, w: Math.max(PAPER_W, right - left + 2 * MARGIN), h };
}

interface Drag {
  readonly edge: Edge;
  readonly x: number;
  readonly y: number;
  /** mm papíru na px v okamžiku uchopení. */
  readonly mm: number;
  value?: number;
}

const changeOf = (e: Edge, v: number): LookChange =>
  e.kind === 'col' ? { columns: { [e.key]: { width: v } } } : { heights: { [e.key]: v } };

/** Tah hrany: půl milimetru na krok, sloupec se přichytí na nejdelší slovo (Alt = ne), zapíše se až puštěním; Esc nebo přerušení ho zruší. */
function useEdgeDrag(l: Look, box: SchedulePreview['box']) {
  const drag = useRef<Drag | null>(null);
  const tap = useRef({ key: '', at: 0 });
  const mmOf = (el: Element) => box.w / el.getBoundingClientRect().width;
  const start = (e: PointerEvent, edge: Edge) => {
    const el = e.currentTarget as Element;
    const again = tap.current.key === edge.key && e.timeStamp - tap.current.at < DOUBLE_MS;
    tap.current = { key: again ? '' : edge.key, at: e.timeStamp };
    if (edge.kind === 'col') {
      if (again) return l.set({ columns: { [edge.key]: { width: null } } });
      l.choose({ col: edge.key });
    }
    el.setPointerCapture(e.pointerId);
    drag.current = { edge, x: e.clientX, y: e.clientY, mm: mmOf(el) };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const px = d.edge.kind === 'col' ? e.clientX - d.x : e.clientY - d.y;
    if (d.value === undefined && Math.abs(px) < MIN_PX) return;
    const v = dragSize(d.edge, px * d.mm, d.mm, e.altKey);
    if (v === d.value) return;
    d.value = v;
    l.show(changeOf(d.edge, v), dragTip(d.edge, v));
  };
  const end = (write: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.value === undefined) return;
    if (write) l.set(changeOf(d.edge, d.value));
    else l.show(null);
  };
  return { drag, start, move, end };
}

/** Bod události v mm papíru. */
function pointOf(e: PointerEvent, box: SchedulePreview['box']) {
  const r = (e.currentTarget as Element).getBoundingClientRect();
  const k = box.w / r.width;
  return { x: box.x + (e.clientX - r.left) * k, y: box.y + box.h - (e.clientY - r.top) * k, mm: k };
}

/** Modré trojúhelníky nad hranami sloupců: je vidět, kde se táhne. */
const Marks = ({ places }: { places: TablePlaces }) => (
  <>
    {places.columns.map((c) => (
      <path
        key={c.key}
        class="tl-mark"
        data-testid={`table-look-edge-${c.key}`}
        d={`M${c.x1 - 1.4} -1.2h2.8l-1.4 1.9z`}
      />
    ))}
  </>
);

function Overlay({ l, view, box }: { l: Look; view: SchedulePreview; box: SchedulePreview['box'] }) {
  const { drag, start, move, end } = useEdgeDrag(l, box);
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const p = pointOf(e, box);
    const edge = edgeAt(view, p);
    if (edge) return start(e, edge);
    const hit = partAt(view, p);
    if (hit) pickPart(l, hit.part, hit.col);
  };
  const over = (e: PointerEvent) => {
    if (drag.current) return move(e);
    const p = pointOf(e, box);
    const edge = edgeAt(view, p);
    const el = e.currentTarget as SVGElement;
    el.dataset['over'] = edge?.kind ?? (partAt(view, p) ? 'part' : '');
  };
  return (
    <svg
      class="tl-overlay"
      data-testid="table-look-table"
      viewBox={`${box.x} ${-(box.y + box.h)} ${box.w} ${box.h}`}
      role="img"
      aria-label={`${l.def.name}, šířka ${(view.places?.width ?? view.box.w).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} mm`}
      onPointerDown={down}
      onPointerMove={over}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
    >
      <path class="tl-picked" d={selectedPath(view, l.pick.part)} />
      {view.places && <Marks places={view.places} />}
    </svg>
  );
}

const HELP =
  'Klikni na část tabulky a uprav ji nahoře. Hrany sloupců a řádků táhni myší, dvojklik na hranu sloupce ho přizpůsobí textu.';
const HELP_PLAIN = 'Karty a legendy berou ze stylu písmo a barvu řádků, obrys, čáry a název.';

const tip = (l: Look, brush: TablePart | null) =>
  l.trial?.tip ??
  (brush ? `Klikni na část, která má vypadat jako ${partName(brush)}.` : l.view?.places ? HELP : HELP_PLAIN);

export function TablePaper({ l }: { l: Look }) {
  const view = l.view;
  if (!view) return null;
  const box = paperBox(view);
  return (
    <div class="tl-work">
      <div class="tl-paper" data-testid="table-look-paper" style={{ '--tl-paper-w': box.w }}>
        <PaperCanvas drawing={view.drawing} pens={l.m.display.penTable} box={box} />
        <Overlay l={l} view={view} box={box} />
      </div>
      <p class="tl-tip" aria-live="polite" data-testid="table-look-tip">
        {tip(l, l.pick.brush)}
      </p>
    </div>
  );
}
