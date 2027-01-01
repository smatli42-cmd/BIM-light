// Ovládání pohledu (katalog pohledů, úroveň 1): nový pohled, měřítko, šrafy, rovina řezu, skupina anotací.
// Vše přes příkazy. Rozmístění v okně: koncepce rozhraní, část 2 (A, E, G).
import { orderedStyles, styleOfView } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { ScaleSelect } from './ScaleSelect.tsx';
import type { Session } from '../session/session.ts';
import { openInActive } from '../session/windows.ts';
import { Input } from './kit/Input.tsx';
import { slovo } from '../session/sada-okna.ts';

type ViewKind = 'plan' | 'foundation' | 'ceiling';

/** Druh nového pohledu: půdorys podlaží, půdorys základů pod ním, nebo pohled na strop. */
function KindSelect(p: { value: ViewKind; onPick: (v: ViewKind) => void }) {
  return (
    <label>
      Druh
      <select
        data-testid="new-view-kind"
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value as ViewKind)}
      >
        <option value="plan">Půdorys</option>
        <option value="foundation">Půdorys základů</option>
        <option value="ceiling">Pohled na strop</option>
      </select>
    </label>
  );
}

export function NewView({ s, onDone }: { s: Session; onDone: () => void }) {
  const storeys = Object.values(s.model.storeys);
  const styles = orderedStyles(s.model.display);
  const [storeyId, setStorey] = useState(s.storeyId);
  const [styleId, setStyle] = useState(s.view.styleId);
  const [scale, setScale] = useState(s.model.display.styles[s.view.styleId]?.defaultScale ?? 100);
  const [kind, setKind] = useState<ViewKind>('plan');
  const create = () => {
    const r = s.run('view.create', { storeyId, styleId, scale, ...(kind !== 'plan' && { kind }) });
    if (r.ok && r.created[0]) openInActive(s, r.created[0]);
    onDone();
  };
  return (
    <span class="new-view" data-testid="new-view">
      <KindSelect value={kind} onPick={setKind} />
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
    <label
      class="muted"
      title={slovo(
        'Násobí rozteče a velikosti všech šraf stylu (0,5–3)',
        'Násobí rozteče a velikosti všech šraf sady (0,5–3)',
      )}
    >
      {label}
      <Input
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
      <Input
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
