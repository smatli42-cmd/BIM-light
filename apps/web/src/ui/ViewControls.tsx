// Ovládání pohledu (katalog pohledů, úroveň 1): nový pohled, měřítko, šrafy, rovina řezu, skupina anotací.
// Vše přes příkazy. Rozmístění v okně: koncepce rozhraní, část 2 (A, E, G).
import { activeAnnotationLayer, orderedStyles, styleOfView } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { ScaleSelect } from './ScaleSelect.tsx';
import type { Session } from '../session/session.ts';
import { openInActive } from '../session/windows.ts';

export function NewView({ s, onDone }: { s: Session; onDone: () => void }) {
  const storeys = Object.values(s.model.storeys);
  const styles = orderedStyles(s.model.display);
  const [storeyId, setStorey] = useState(s.storeyId);
  const [styleId, setStyle] = useState(s.view.styleId);
  const [scale, setScale] = useState(s.model.display.styles[s.view.styleId]?.defaultScale ?? 100);
  const create = () => {
    const r = s.run('view.create', { storeyId, styleId, scale });
    if (r.ok && r.created[0]) openInActive(s, r.created[0]);
    onDone();
  };
  return (
    <span class="new-view" data-testid="new-view">
      <label>
        Podlaží
        <select
          data-testid="new-view-storey"
          value={storeyId}
          onChange={(e) => setStorey(e.currentTarget.value)}
        >
          {storeys.map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Styl
        <select
          data-testid="new-view-style"
          value={styleId}
          onChange={(e) => {
            setStyle(e.currentTarget.value);
            setScale(s.model.display.styles[e.currentTarget.value]?.defaultScale ?? scale);
          }}
        >
          {styles.map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Měřítko
        <ScaleSelect value={scale} onPick={setScale} testid="new-view-scale" />
      </label>
      <button data-testid="new-view-create" onClick={create}>
        Vytvořit
      </button>
      <button onClick={onDone}>Zrušit</button>
    </span>
  );
}

export { ScaleSelect };

/** Měřítko šraf stylu (0,5–3): mění velikost všech šraf najednou, platí pro celý styl. */
export function HatchScale({ s, label = 'Šrafy ×' }: { s: Session; label?: string }) {
  const style = styleOfView(s.model.display, s.view);
  return (
    <label class="muted" title="Násobí rozteče a velikosti všech šraf stylu (0,5–3)">
      {label}
      <input
        data-testid="hatch-scale"
        type="number"
        min={0.5}
        max={3}
        step={0.1}
        value={style.hatchScale}
        style={{ width: '4.5em' }}
        onChange={(e) => {
          const v = Number(e.currentTarget.value);
          if (v >= 0.5 && v <= 3) s.run('style.setHatchScale', { styleId: style.id, hatchScale: v });
        }}
      />
    </label>
  );
}

/** Rovina řezu pohledu nad podlažím (plán stěn Z4): otvor, který ji protíná, stěnu přeruší. */
export function CutPlane({ s, label = 'Řez' }: { s: Session; label?: string }) {
  return (
    <label class="muted" title="Výška roviny řezu půdorysu nad podlažím (mm)">
      {label}
      <input
        data-testid="cut-plane"
        type="number"
        min={0}
        step={100}
        value={s.view.cutPlane}
        style={{ width: '5.5em' }}
        onChange={(e) => {
          const v = Number(e.currentTarget.value);
          if (v >= 0) s.run('view.setCutPlane', { viewId: s.view.id, height: v });
        }}
      />
    </label>
  );
}

/** Skupina anotací, do které jdou nové kóty (základ 28). */
export function AnnotationGroup({ s }: { s: Session }) {
  const v = s.view;
  const groups = Object.values(s.model.display.layers).filter((l) => l.kind === 'annotation');
  return (
    <label class="muted" title="Skupina anotací pro nové kóty">
      Kóty do
      <select
        data-testid="annotation-group"
        value={activeAnnotationLayer(s.model, v)}
        onChange={(e) =>
          s.run('view.setActiveAnnotationLayer', { viewId: v.id, layerId: e.currentTarget.value })
        }
      >
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </label>
  );
}
