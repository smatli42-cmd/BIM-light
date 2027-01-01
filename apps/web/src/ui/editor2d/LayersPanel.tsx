// Panel Hladiny okna Editoru 2D (ED2b, vzor CADcraft / AutoCAD Layer Properties): hladiny = skupiny anotací.
// Řádek: aktuální (●), oko (skrýt v okně), zámek, barva, název (dvojklik přejmenuje), tloušťka a typ čáry.
// Pod seznamem vlastnosti čáry vybrané hladiny (null = podle stylu) – příkazy annotationLayer.*.
import { lineTypeShortName, type Layer } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { draftDefaults } from '../../session/draft-defaults.ts';
import { currentDraftLayer, editorLayerView, toggleEditorLayer } from '../../session/editor2d-layers.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { mm, widthOf } from '../infobox/LineLook.tsx';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';
import { ColorPicker, LineTypePicker, WidthPicker } from '../line-pick/LinePickers.tsx';
import { slovo } from '../../session/sada-okna.ts';

const STYLE = slovo('podle stylu', 'podle sady');

function newName(s: Session): string {
  const names = new Set(Object.values(s.model.display.layers).map((l) => l.name));
  let i = 1;
  while (names.has(`Hladina ${i}`)) i++;
  return `Hladina ${i}`;
}

function NameCell(p: { s: Session; l: Layer }) {
  const [edit, setEdit] = useState(false);
  if (!edit)
    return (
      <span class="ed2-ly-name" title={`${p.l.name}\nDvojklik přejmenuje`} onDblClick={() => setEdit(true)}>
        {p.l.name}
      </span>
    );
  const done = (v: string) => {
    setEdit(false);
    if (v.trim() && v.trim() !== p.l.name) p.s.run('annotationLayer.rename', { layerId: p.l.id, name: v });
  };
  return (
    <input
      class="ed2-ly-name"
      data-testid="editor2d-layer-rename"
      ref={(el) => el?.focus()}
      defaultValue={p.l.name}
      onBlur={(e) => done(e.currentTarget.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        // Zapisuje jen odchod z pole, ať Enter nezapíše dvakrát; Esc vrátí název a zavře.
        if (e.key === 'Escape') e.currentTarget.value = p.l.name;
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
    />
  );
}

function Row(p: { s: Session; l: Layer; cur: boolean; sel: boolean; pick: () => void }) {
  const { s, l } = p;
  const v = editorLayerView(s);
  const hidden = v.hidden.has(l.id);
  const locked = v.locked.has(l.id);
  const setCurrent = () => ((draftDefaults(s).layerId = l.id), s.changed());
  return (
    <li class={`ed2-ly-row${p.sel ? ' sel' : ''}`} data-testid={`editor2d-layer-${l.id}`} onClick={p.pick}>
      <button
        class={`ed2-ly-cur${p.cur ? ' on' : ''}`}
        title="Aktuální hladina – nová kresba se nakreslí na ni"
        aria-pressed={p.cur}
        data-testid={`editor2d-layer-current-${l.id}`}
        onClick={setCurrent}
      >
        {p.cur ? '●' : '○'}
      </button>
      <button
        title={hidden ? 'Zobrazit hladinu v okně' : 'Skrýt hladinu v okně'}
        aria-pressed={!hidden}
        data-testid={`editor2d-layer-eye-${l.id}`}
        onClick={() => toggleEditorLayer(s, 'hidden', l.id)}
      >
        <Icon name="eye" size={16} />
      </button>
      <button
        title={locked ? 'Odemknout hladinu' : 'Zamknout hladinu (kresba nejde vybrat)'}
        aria-pressed={locked}
        data-testid={`editor2d-layer-lock-${l.id}`}
        onClick={() => toggleEditorLayer(s, 'locked', l.id)}
      >
        <Icon name={locked ? 'lock' : 'lock-open'} size={16} />
      </button>
      <span
        class={`pv-color${l.line?.color ? '' : ' none'}`}
        style={l.line?.color ? { background: l.line.color } : undefined}
      />
      <NameCell s={s} l={l} />
      <span class="muted ed2-ly-w">{l.line?.pen !== undefined && mm(widthOf(s, l.line.pen))}</span>
      <span
        class="ed2-ly-t"
        title={`Tloušťka: ${l.line?.pen !== undefined ? mm(widthOf(s, l.line.pen)) : STYLE}\nTyp čáry: ${l.line?.lineType ? lineTypeShortName(l.line.lineType) : STYLE}`}
      >
        <LineTypeSwatch lineType={l.line?.lineType ?? 'solid'} width={40} />
      </span>
    </li>
  );
}

/** Vlastnosti čáry vybrané hladiny (null = podle stylu). */
function LayerLineEdit({ s, l }: { s: Session; l: Layer }) {
  const set = (patch: Record<string, unknown>) =>
    s.run('annotationLayer.setLine', { layerId: l.id, ...patch });
  return (
    <div class="line-props" data-testid="editor2d-layer-line">
      <span class="lp-name">Barva</span>
      <ColorPicker
        value={l.line?.color ?? null}
        testid="editor2d-layer-color"
        nullLabel={STYLE}
        on={(color) => set({ color })}
      />
      <span class="lp-name">Typ čáry</span>
      <LineTypePicker
        value={l.line?.lineType ?? null}
        testid="editor2d-layer-linetype"
        nullLabel={STYLE}
        on={(lineType) => set({ lineType })}
      />
      <span class="lp-name">Tloušťka čáry</span>
      <WidthPicker
        s={s}
        value={l.line?.pen ?? null}
        testid="editor2d-layer-width"
        nullLabel={STYLE}
        on={(pen) => set({ pen })}
      />
    </div>
  );
}

export function LayersPanel({ s }: { s: Session }) {
  const layers = Object.values(s.model.display.layers).filter((l) => l.kind === 'annotation');
  const cur = currentDraftLayer(s);
  const [selId, setSel] = useState<string | null>(null);
  const sel = layers.find((l) => l.id === (selId ?? cur)) ?? null;
  const create = () => {
    const r = s.run('annotationLayer.create', { name: newName(s) });
    const id = r.ok ? r.created?.[0] : undefined;
    if (id) setSel(id);
  };
  return (
    <section class="ed2-side-sec" data-testid="editor2d-layers">
      <h3>
        <Icon name="cad-layers" size={16} /> Hladiny
        <button class="ed2-ly-new" data-testid="editor2d-layer-new" title="Nová hladina" onClick={create}>
          + Nová
        </button>
      </h3>
      <ul class="ed2-ly-list">
        {layers.map((l) => (
          <Row key={l.id} s={s} l={l} cur={l.id === cur} sel={l.id === sel?.id} pick={() => setSel(l.id)} />
        ))}
      </ul>
      {sel && (
        <>
          <p class="muted ed2-ly-hint">
            Vlastnosti hladiny „{sel.name}“ – kresba s „Dle hladiny“ je převezme.
          </p>
          <LayerLineEdit s={s} l={sel} />
        </>
      )}
    </section>
  );
}
