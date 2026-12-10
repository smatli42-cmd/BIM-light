// Typ střechy v okně Editor typů (vzor záložky Desky): název, značka, skladba (jen „pro střechu“,
// upozornění na sdílení) a vrstvy shora dolů (v datech odspodu) – materiál, tloušťka, funkce, ↑ ↓ ×,
// „+ vrstva navrch“. Vše přes příkazy roofType.* a composition.* (základ 6), stejně jako AI.
import { roofTypeThickness, roofTypeUsers, type RoofType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LayerRow } from './LayerRow.tsx';
import { RoofTypeActions } from './RoofTypes.tsx';
import { RoofOverhangSection } from './RoofOverhangFields.tsx';

function Composition({ s, type }: { s: Session; type: RoofType }) {
  const c = s.model.compositions[type.compositionId];
  if (!c) return null;
  const users = roofTypeUsers(s.model, c.id);
  const options = Object.values(s.model.compositions).filter((x) => x.use.roof || x.id === c.id);
  return (
    <div class="te-composition" data-testid="composition">
      <label>
        Značka
        <input
          data-testid="roof-type-mark"
          key={type.mark}
          defaultValue={type.mark}
          onChange={(e) => s.run('roofType.update', { typeId: type.id, mark: e.currentTarget.value })}
        />
      </label>
      <label>
        Skladba
        <select
          data-testid="composition-select"
          value={c.id}
          onChange={(e) =>
            s.run('roofType.update', { typeId: type.id, compositionId: e.currentTarget.value })
          }
        >
          {options.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Název skladby
        <input
          data-testid="composition-name"
          key={c.name}
          defaultValue={c.name}
          onChange={(e) => s.run('composition.rename', { compositionId: c.id, name: e.currentTarget.value })}
        />
      </label>
      {users.length > 1 && (
        <p class="muted" data-testid="composition-shared">
          Sdílí {users.length} typy: {users.map((t) => t.name).join(', ')} – změna vrstev platí pro všechny.
        </p>
      )}
    </div>
  );
}

function LayerHead() {
  return (
    <>
      <p class="muted">
        Vrstvy shora dolů (od krytiny k podhledu; nosná = krokve, její spodní líc = ref. rovina):
      </p>
      <div class="type-layer-head muted">
        <span />
        <span>Materiál</span>
        <span>mm</span>
        <span>Funkce</span>
        <span />
      </div>
    </>
  );
}

export function RoofTypeEditor(props: {
  s: Session;
  type: RoofType;
  selected: number | null;
  onSelect: (layer: number | null) => void;
}) {
  const { s, type } = props;
  const layers = s.model.compositions[type.compositionId]?.layers ?? [];
  const order = layers.map((l, i) => ({ l, i })).reverse();
  const top = layers[layers.length - 1]?.materialId ?? '';
  const add = () =>
    s.run('roofType.addLayer', {
      typeId: type.id,
      layer: { materialId: top, thickness: 10, function: 'finish' },
    });
  return (
    <div class="type-editor" data-testid="type-editor">
      <label class="type-name">
        <input
          data-testid="type-name"
          key={type.name}
          defaultValue={type.name}
          onChange={(e) => s.run('roofType.update', { typeId: type.id, name: e.currentTarget.value })}
        />
        <span data-testid="type-total">{roofTypeThickness(s.model, type.id)} mm</span>
      </label>
      <Composition s={s} type={type} />
      <RoofOverhangSection s={s} type={type} />
      <LayerHead />
      {order.map(({ l, i }) => (
        <LayerRow
          key={i}
          s={s}
          kind="roofType"
          typeId={type.id}
          layer={l}
          i={i}
          count={layers.length}
          layers={layers}
          selected={props.selected === i}
          onSelect={props.onSelect}
        />
      ))}
      <button data-testid="layer-add" onClick={add}>
        + vrstva navrch
      </button>
      <RoofTypeActions s={s} type={type} />
    </div>
  );
}
