// Společný seznam vrstev stěny, desky, ploché střechy a střechy (docs/maketa-editor-typu-ostatni.md 1, varianta A):
// řádek = pořadí, materiál, tloušťka; nástroje a podrobnosti jen pod vybranou vrstvou. Stěna vně → uvnitř, ostatní
// shora dolů; data mají pořadí opačné (vrstva 0 uvnitř / dole) a nemění se.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Btn } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { comma, layerViews, totalOf, type LayerView } from '../../layer-picture/index.ts';
import { MaterialSelect, NumBox } from './controls.tsx';
import { runLayer, updateLayer, type LayerCtx } from './ctx.ts';
import { thicknessId } from './fields.ts';
import { dropTarget, newLayer } from './order.ts';

const HEADS = {
  wallType: 'Vrstvy: vně → uvnitř',
  slabType: 'Vrstvy shora dolů',
  roofType: 'Vrstvy shora dolů',
};
const MOVES = {
  wallType: ['Posunout blíž k vnějšímu líci', 'Posunout blíž k vnitřnímu líci'],
  slabType: ['Posunout výš', 'Posunout níž'],
  roofType: ['Posunout výš', 'Posunout níž'],
} as const;

const tagOf = (l: LayerView): string =>
  l.layer.variable === 'slope'
    ? 'spád'
    : l.layer.variable === 'level'
      ? 'vyrovnává'
      : l.layer.function === 'core'
        ? 'jádro'
        : '';

/** Přesun vrstvy; výběr jde s ní. */
function move(c: LayerCtx, from: number, to: number) {
  if (to < 0 || to >= c.layers.length || to === from) return;
  if (runLayer(c, 'moveLayer', { from, to })) c.select(to);
}

function Tools({ c, i }: { c: LayerCtx; i: number }) {
  const n = c.layers.length;
  const [up, down] = MOVES[c.kind];
  const step = (d: 1 | -1, title: string, icon: 'chevron-up' | 'chevron-down', testid: string) => (
    <button
      type="button"
      class="fp-lt-step"
      title={title}
      aria-label={title}
      data-testid={testid}
      disabled={i + d < 0 || i + d >= n}
      onClick={() => move(c, i, i + d)}
    >
      <Icon name={icon} size={16} />
    </button>
  );
  const split = () => {
    if (c.s.run('composition.splitLayer', { compositionId: c.c.id, layerIndex: i }).ok) c.select(i + 1);
  };
  const copy = () => {
    if (c.s.run('composition.copyLayer', { compositionId: c.c.id, layerIndex: i }).ok) c.select(i + 1);
  };
  const remove = () => {
    if (runLayer(c, 'removeLayer', { layerIndex: i })) c.select(Math.min(i, n - 2));
  };
  return (
    <div class="lt-tools">
      {step(1, up, 'chevron-up', 'layer-up')}
      {step(-1, down, 'chevron-down', 'layer-down')}
      <Btn testid="layer-split" title="Dvě vrstvy stejného materiálu s poloviční tloušťkou" onClick={split}>
        <Icon name="split" size={14} />
        Rozdělit
      </Btn>
      <Btn testid="layer-copy" title="Stejná vrstva vedle" onClick={copy}>
        <Icon name="copy" size={14} />
        Kopie
      </Btn>
      <Btn
        testid="layer-remove"
        kind="danger"
        title={n === 1 ? 'Skladba musí mít aspoň jednu vrstvu' : undefined}
        onClick={remove}
      >
        <Icon name="trash" size={14} />
        Smazat
      </Btn>
    </div>
  );
}

interface Drag {
  readonly from: number;
  /** Mezera ve výpisu, kam vrstva spadne (0 = nad první). */
  readonly slot: number | null;
}

function LayerLine(p: {
  c: LayerCtx;
  l: LayerView;
  drag: Drag | null;
  onDrag: (d: Drag | null) => void;
  onDrop: () => void;
}) {
  const { c, l, drag } = p;
  const on = c.selected === l.index;
  const tag = tagOf(l);
  const slotAt = (e: DragEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return l.no - 1 + (e.clientY > b.top + b.height / 2 ? 1 : 0);
  };
  const mark = drag?.slot === l.no - 1 ? ' drop-above' : drag?.slot === l.no ? ' drop-below' : '';
  return (
    <div
      class={`fp-row lt-row${on ? ' on' : ''}${mark}`}
      data-k={l.k}
      data-v="sc"
      data-testid={`layer-row-${l.no}`}
      onDragOver={(e) => {
        if (!drag) return;
        e.preventDefault();
        const slot = slotAt(e);
        if (slot !== drag.slot) p.onDrag({ ...drag, slot });
      }}
      onDrop={(e) => (e.preventDefault(), p.onDrop())}
    >
      <button
        type="button"
        class="fp-lt-no"
        draggable
        aria-pressed={on}
        title="Klik = podrobnosti, táhnout = změnit pořadí"
        data-testid={`layer-no-${l.no}`}
        onClick={() => c.select(on ? null : l.index)}
        onDragStart={(e) => {
          e.dataTransfer?.setData('text/plain', l.name);
          p.onDrag({ from: l.index, slot: null });
        }}
        onDragEnd={() => p.onDrag(null)}
      >
        {l.no}
      </button>
      <MaterialSelect
        s={c.s}
        testid={`layer-material-${l.no}`}
        label={`materiál vrstvy ${l.no}`}
        value={l.layer.materialId}
        {...(tag ? { tag } : {})}
        onPick={(materialId) => (updateLayer(c, l.index, { materialId }), c.select(l.index))}
      />
      <NumBox c={c} id={thicknessId(l.index)} />
    </div>
  );
}

/** Pata seznamu: přidání vrstvy (pod vybranou, jinak nahoru) a součet. */
function End({ c, extra }: { c: LayerCtx; extra: ComponentChildren }) {
  const add = () => {
    const { index, layer } = newLayer(c.layers, c.selected);
    if (runLayer(c, 'addLayer', { index, layer })) c.select(index);
  };
  const from = c.kind === 'slabType' && c.layers.some((l) => l.variable) ? 'od ' : '';
  return (
    <div class="lt-end">
      <Btn testid="layer-add" title="Přidá vrstvu pod vybranou" onClick={add}>
        <Icon name="tpl-plus" size={15} />
        Přidat vrstvu
      </Btn>
      {extra}
      <span class="lt-total" data-testid="layer-total" data-k="tot" data-v="sc">
        celkem{' '}
        <b>
          {from}
          {comma(totalOf(c.layers))} mm
        </b>
      </span>
    </div>
  );
}

export function LayerList(p: {
  c: LayerCtx;
  /** Pole pod vybranou vrstvou. */
  detail: (index: number) => ComponentChildren;
  extra?: ComponentChildren;
}) {
  const { c } = p;
  const [drag, setDrag] = useState<Drag | null>(null);
  const drop = () => {
    const to = drag && drag.slot !== null ? dropTarget(drag.from, drag.slot, c.layers.length) : null;
    if (drag && to !== null) move(c, drag.from, to);
    setDrag(null);
  };
  return (
    <>
      <div class="lt-list" data-testid="layer-list">
        <div class="lt-head">
          <span />
          <span>{HEADS[c.kind]}</span>
          <span>tloušťka</span>
        </div>
        {layerViews(c.m, c.layers, c.kind === 'slabType').map((l) => (
          <div key={l.no} class="lt-item">
            <LayerLine c={c} l={l} drag={drag} onDrag={setDrag} onDrop={drop} />
            {c.selected === l.index && (
              <div class="lt-detail" data-testid="layer-detail">
                <Tools c={c} i={l.index} />
                {p.detail(l.index)}
              </div>
            )}
          </div>
        ))}
      </div>
      <End c={c} extra={p.extra} />
    </>
  );
}
