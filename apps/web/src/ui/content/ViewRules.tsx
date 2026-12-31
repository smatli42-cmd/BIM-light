// Pravidla jen pro tento pohled (návrh šablon a pohledů 3.1, patro 3 před kombinací stylu): zaškrtnout pravidla
// projektu a jednoduché nové pravidlo „vrstva → barva čar“ (úplný editor pravidel je NZ8). Zamčený pohled je ukáže
// jen ke čtení.
import type { Id, View } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { oneStep } from '../../session/history.ts';

function NewRule({ s, v }: { s: Session; v: View }) {
  const layers = Object.values(s.model.display.layers).filter((l) => l.kind === 'category');
  const [layerId, setLayer] = useState(layers[0]?.id ?? '');
  const [color, setColor] = useState('#c62828');
  const add = () => {
    const layer = s.model.display.layers[layerId];
    if (!layer) return;
    oneStep(s, 'Pravidlo pohledu', () => {
      const r = s.run('rule.create', {
        name: `${layer.name} ${color}`,
        conditions: [{ property: 'category', op: 'in', value: [...layer.categories] }],
        effect: { lineColor: color },
      });
      const id = r.ok ? r.created[0] : undefined;
      if (id) s.run('view.setRules', { viewId: v.id, ruleIds: [id, ...(v.local.ruleIds ?? [])] });
    });
  };
  return (
    <div class="view-rule-new">
      <select data-testid="view-rule-layer" value={layerId} onChange={(e) => setLayer(e.currentTarget.value)}>
        {layers.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
      <input
        type="color"
        data-testid="view-rule-color"
        value={color}
        onInput={(e) => setColor(e.currentTarget.value)}
      />
      <button data-testid="view-rule-add" onClick={add}>
        + Pravidlo jen zde
      </button>
    </div>
  );
}

/** Pravidlo předvolby fáze smazat nejde (rule.delete ho odmítne). */
const inPhase = (s: Session, id: Id) =>
  Object.values(s.model.display.overrideCombinations).some((c) => c.phase && c.ruleIds.includes(id));

export function ViewRules({ s, v }: { s: Session; v: View }) {
  const rules = Object.values(s.model.display.rules);
  const on = v.local.ruleIds ?? [];
  const set = (id: Id, checked: boolean) =>
    s.run('view.setRules', { viewId: v.id, ruleIds: checked ? [...on, id] : on.filter((r) => r !== id) });
  return (
    <details class="view-rules" data-testid="view-rules" open={on.length > 0}>
      <summary>Pravidla pohledu{on.length ? ` (${on.length})` : ''}</summary>
      <fieldset disabled={v.locked === true}>
        {rules.map((r) => (
          <label key={r.id} class="check view-rule">
            <input
              type="checkbox"
              data-testid={`view-rule-${r.name}`}
              checked={on.includes(r.id)}
              onChange={(e) => set(r.id, e.currentTarget.checked)}
            />
            {r.name}
            {!inPhase(s, r.id) && (
              <button
                title="Smazat pravidlo z projektu (i z ostatních pohledů)"
                data-testid={`view-rule-delete-${r.name}`}
                onClick={(e) => {
                  e.preventDefault();
                  s.run('rule.delete', { ruleId: r.id });
                }}
              >
                ✕
              </button>
            )}
          </label>
        ))}
        <NewRule s={s} v={v} />
      </fieldset>
    </details>
  );
}
