// Atyp stupně v info boxu (etapa K3, navrh-schodiste-ai-2 část 3 stair.setStep): vlastní obrys vybraného stupně –
// rozšíření do stran a dopředu se zaoblením předních rohů (nástupní stupeň), nebo uzavřený tvar z 2D kresby
// nad stupněm (dotaz input.shapes, stejný vidí AI), zámek a zrušení. Pole z popisu parametrů (STAIR_STEP_FIELDS).
import { STAIR_STEP_FIELDS, stairGeometry, type Stair } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { SchemaForm } from '../SchemaForm.tsx';
import { Section } from '../infobox/Section.tsx';

interface Shape {
  id: string;
  name: string;
  area?: number;
  steps?: number[];
}

const LABELS = {
  left: 'Vlevo (mm)',
  right: 'Vpravo (mm)',
  front: 'Dopředu (mm)',
  round: 'Zaoblení rohů (mm)',
};

export function StairStepSection({ s, st }: { s: Session; st: Stair }) {
  const [step, setStep] = useState(1);
  const [ext, setExt] = useState<Record<string, number | undefined>>({});
  // Zadaná pole patří obrysu, který z nich vznikl; po Zpět nebo jiné změně stupně už neplatí.
  const [shape, setShape] = useState<unknown>(undefined);
  const g = stairGeometry(s.model, st);
  if (typeof g === 'string') return null;
  const steps = g.skeleton.steps.filter((x) => x.outline);
  const cur = steps.find((x) => x.number === step) ?? steps[0];
  if (!cur) return null;
  const o = st.steps[String(cur.number)];
  const q = s.editor.query('input.shapes', { stairId: st.id, closedOnly: true });
  const shapes = (q.ok ? (q.data as Shape[]) : []).sort(
    (a, b) => Number(b.steps?.includes(cur.number)) - Number(a.steps?.includes(cur.number)),
  );
  const typed = o === shape ? ext : {};
  const set = (args: Record<string, unknown>) =>
    s.run('stair.setStep', { stairId: st.id, step: cur.number, ...args });
  const apply = (k: string, v: unknown) => {
    const next = { ...typed, [k]: typeof v === 'number' ? v : undefined };
    const { round, ...e } = next;
    const r = set({
      extend: Object.fromEntries(Object.entries(e).filter(([, x]) => x !== undefined)),
      round: round ?? 0,
    });
    if (!r.ok) return;
    setExt(next);
    setShape(s.model.stairs?.[st.id]?.steps[String(cur.number)]);
  };
  return (
    <Section
      title="Atyp stupně"
      testid="stair-step"
      info="Vlastní obrys stupně: rozšíření do stran a dopředu se zaoblením (nástupní stupeň; vždy od vypočteného tvaru – zadej všechna pole znovu), nebo uzavřený tvar nakreslený 2D kresbou nad stupněm. Zámek = obrys zůstane, kde je; bez zámku jde se stupněm při změně dělení. Půdorys, 3D, řez i otvor ve stropě berou obrys stupně."
    >
      <label>
        Stupeň{' '}
        <select
          data-testid="stair-step-number"
          value={String(cur.number)}
          onChange={(e) => {
            setStep(Number(e.currentTarget.value));
            setExt({});
          }}
        >
          {steps.map((x) => (
            <option key={x.number} value={String(x.number)}>
              {x.number}
              {x.custom ? ' (atyp)' : ''}
            </option>
          ))}
        </select>
      </label>
      <SchemaForm fields={STAIR_STEP_FIELDS} labels={LABELS} value={typed} onChange={apply} />
      <label>
        Tvar z 2D kresby{' '}
        <select
          data-testid="stair-step-shape"
          value={o?.shapeId ?? ''}
          onChange={(e) => e.currentTarget.value && set({ shapeId: e.currentTarget.value })}
        >
          <option value="">–</option>
          {shapes.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} {x.area ?? ''} m²{x.steps?.length ? ` · nad stupněm ${x.steps.join(', ')}` : ''}
            </option>
          ))}
        </select>
      </label>
      {o?.outline && (
        <p>
          <label>
            <input
              type="checkbox"
              data-testid="stair-step-lock"
              checked={o.locked !== false}
              onChange={(e) => set({ lock: e.currentTarget.checked })}
            />{' '}
            Zámek (obrys zůstane na místě)
          </label>{' '}
          <button data-testid="stair-step-reset" onClick={() => (setExt({}), set({ outline: null }))}>
            Obrys z kostry
          </button>
        </p>
      )}
    </Section>
  );
}
