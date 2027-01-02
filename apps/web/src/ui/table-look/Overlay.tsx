// Výběr a úchyty nad tabulkou. Bez výběru je tabulka čistá, trojúhelníky a hrany se ukážou až pod myší; styl, který
// se jen prohlíží, je bez označení vždy.
import type { SchedulePreview, TablePlaces } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { edgePath, edgeAt, partAt, selectedPath, type Edge } from './places.ts';
import { useEdgeDrag } from './use-edge-drag.ts';
import { pickPart, type Look } from './use-look.ts';

/** Bod události v mm papíru. */
function pointOf(e: PointerEvent, box: SchedulePreview['box']) {
  const r = (e.currentTarget as Element).getBoundingClientRect();
  const k = box.w / r.width;
  return { x: box.x + (e.clientX - r.left) * k, y: box.y + box.h - (e.clientY - r.top) * k, mm: k };
}

/** Modré trojúhelníky nad hranami sloupců: je vidět, kde se táhne. */
const Marks = ({ places, edge }: { places: TablePlaces; edge: Edge | null }) => (
  <g data-testid="table-look-marks">
    {edge && <path class="tl-edge" d={edgePath(places, edge)} />}
    {places.columns.map((c) => (
      <path
        key={c.key}
        class="tl-mark"
        data-testid={`table-look-edge-${c.key}`}
        d={`M${c.x1 - 1.4} -1.2h2.8l-1.4 1.9z`}
      />
    ))}
  </g>
);

/** Co je pod myší. */
type Over = { readonly kind: 'none' | 'part' } | Edge;
const NONE: Over = { kind: 'none' };
const PART: Over = { kind: 'part' };
const isEdge = (o: Over): o is Edge => 'key' in o;
const same = (a: Over, b: Over) => a.kind === b.kind && (!isEdge(a) || !isEdge(b) || a.key === b.key);

interface Props {
  readonly l: Look;
  readonly view: SchedulePreview;
  readonly box: SchedulePreview['box'];
}

function useOver({ view, box }: Props) {
  const [over, setOver] = useState<Over>(NONE);
  const look = (e: PointerEvent) => {
    const p = pointOf(e, box);
    const next = edgeAt(view, p) ?? (partAt(view, p) ? PART : NONE);
    if (!same(over, next)) setOver(next);
  };
  return { over, look, leave: () => setOver(NONE) };
}

export function Overlay(props: Props) {
  const { l, view, box } = props;
  const { drag, start, move, end } = useEdgeDrag(l, box);
  const { over, look, leave } = useOver(props);
  const pick = (e: PointerEvent) => {
    const hit = partAt(view, pointOf(e, box));
    if (hit) pickPart(l, hit.part, hit.col);
    else l.clear();
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const edge = edgeAt(view, pointOf(e, box));
    if (edge) start(e, edge);
    else pick(e);
  };
  // Úchop hrany zabírá velkou část nízkého řádku: klik bez tahu proto vybere to, co je pod ním.
  const up = (e: PointerEvent) => {
    if (end(true)?.kind === 'row') pick(e);
  };
  const trying = !!l.trial?.styleName;
  const marks = !trying && (l.pick.part || over.kind !== 'none');
  return (
    <svg
      class="tl-overlay"
      data-testid="table-look-table"
      data-over={over.kind}
      viewBox={`${box.x} ${-(box.y + box.h)} ${box.w} ${box.h}`}
      role="img"
      aria-label={`${l.def.name}, šířka ${(view.places?.width ?? view.box.w).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} mm`}
      onPointerDown={down}
      onPointerMove={(e) => (drag.current ? move(e) : look(e))}
      onPointerLeave={() => !drag.current && leave()}
      onPointerUp={up}
      onPointerCancel={() => void end(false)}
    >
      {l.pick.part && !trying && (
        <path class="tl-picked" data-testid="table-look-picked" d={selectedPath(view, l.pick.part)} />
      )}
      {view.places && marks && <Marks places={view.places} edge={isEdge(over) ? over : null} />}
    </svg>
  );
}
