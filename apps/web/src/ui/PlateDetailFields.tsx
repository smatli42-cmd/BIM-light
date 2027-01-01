// Zeď pod pozednicí po vrstvách (docs/navrh-podkrovi-detaily.md 1): kam dojde nosná vrstva, vrstvy vně a zda se místo
// kolem pozednice vyplní. Zápis jedním příkazem wall.setPlateDetail pro všechny vybrané zdi s pozednicí.
import { platesOver, type Wall } from '@bim-light/core';
import type { Session } from '../session/session.ts';

/** Společná hodnota vybraných zdí; '' = liší se. */
function common<T extends string>(walls: readonly Wall[], of: (w: Wall) => T): T | '' {
  const first = walls[0] && of(walls[0]);
  return first && walls.every((w) => of(w) === first) ? first : '';
}

function Choice<T extends string>(props: {
  label: string;
  testid: string;
  value: T | '';
  options: readonly (readonly [T, string])[];
  onPick: (v: T) => void;
}) {
  return (
    <label>
      {props.label}
      <select
        data-testid={props.testid}
        value={props.value}
        onChange={(e) => e.currentTarget.value && props.onPick(e.currentTarget.value as T)}
      >
        {props.value === '' && <option value="">(různé)</option>}
        {props.options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PlateDetailFields({ s, walls }: { s: Session; walls: Wall[] }) {
  const own = walls.filter((w) => platesOver(s.model, w).core.length);
  if (!own.length) return null;
  const set = (p: Record<string, unknown>) =>
    s.run('wall.setPlateDetail', { wallIds: own.map((w) => w.id), ...p });
  const core = common(own, (w) => (w.plateDetail?.core === 'slope' ? 'slope' : 'flat'));
  return (
    <div data-testid="wall-plate">
      <Choice
        label="Nosná vrstva u pozednice"
        testid="wall-plate-core"
        value={core}
        options={[
          ['flat', 'rovně pod pozednicí'],
          ['slope', 'ke sklonu'],
        ]}
        onPick={(v) => set({ core: v })}
      />
      {core !== 'slope' && (
        <>
          <Choice
            label="Vrstvy vně nosné"
            testid="wall-plate-outer"
            value={common(own, (w) => (w.plateDetail?.outer === 'rafters' ? 'rafters' : 'sheathing'))}
            options={[
              ['sheathing', 'pod bednění'],
              ['rafters', 'pod krokve'],
            ]}
            onPick={(v) => set({ outer: v })}
          />
          <Choice
            label="Místo kolem pozednice"
            testid="wall-plate-fill"
            value={common(own, (w) => (w.plateDetail?.fill === false ? 'empty' : 'fill'))}
            options={[
              ['fill', 'vyplnit izolací'],
              ['empty', 'bez výplně'],
            ]}
            onPick={(v) => set({ fill: v === 'fill' })}
          />
        </>
      )}
    </div>
  );
}
