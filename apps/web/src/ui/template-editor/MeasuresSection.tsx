// Sekce Míry (schválená maketa A1, A2): řádek = název, jméno ve vzorcích a zkoušená hodnota (mění jen kresbu),
// pod ním rozsah. Klik na jméno řádek rozbalí: název, jméno, výchozí hodnota, meze, krok a jednotka – ty mění
// šablonu příkazem itemTemplate.setParam.
import { MEASURE_UNITS, useText, type CustomTemplate, type ParamDef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateEvaluation, templateUi, tryMeasure } from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { Labeled, NumberInput, Pick, Row, TextInput } from './inputs.tsx';
import { paramText, rangeText } from './texts.ts';

interface One {
  readonly s: Session;
  readonly t: CustomTemplate;
  readonly p: ParamDef;
}

const UNIT_NAME = { mm: 'mm – délka', ks: 'ks – počet', '°': '° – úhel', 'ano/ne': 'ano / ne' } as const;

/** Zkoušená hodnota míry: číslo, ano / ne nebo volba. */
function TrialValue({ s, t, p }: One) {
  const v = templateEvaluation(s, t).values[p.key] ?? p.default;
  const testid = `tpl-try-${p.key}`;
  const on = (x: number | string) => tryMeasure(s, t, p.key, x);
  if (p.unit === 'ano/ne')
    return (
      <label class="tpl-chk">
        <input
          type="checkbox"
          data-testid={testid}
          checked={!!v}
          onChange={(e) => on(e.currentTarget.checked ? 1 : 0)}
        />
        {v ? 'ano' : 'ne'}
      </label>
    );
  if (p.options)
    return (
      <Pick value={String(v)} testid={testid} label={p.label} items={p.options.map((o) => [o, o])} on={on} />
    );
  return (
    <NumberInput
      value={Number(v)}
      testid={testid}
      label={`${p.label} – zkoušená hodnota`}
      unit={p.unit}
      on={(x) => x !== null && on(x)}
    />
  );
}

function DefaultValue(x: One & { set: (patch: Record<string, unknown>) => void }) {
  const { p, set } = x;
  if (p.unit === 'ano/ne')
    return (
      <Pick
        value={String(p.default)}
        testid="tpl-m-default"
        label="Výchozí"
        items={[
          ['1', 'ano'],
          ['0', 'ne'],
        ]}
        on={(v) => set({ default: Number(v) })}
      />
    );
  if (p.options)
    return (
      <Pick
        value={String(p.default)}
        testid="tpl-m-default"
        label="Výchozí"
        items={p.options.map((o) => [o, o])}
        on={(v) => set({ default: v })}
      />
    );
  return (
    <NumberInput
      value={Number(p.default)}
      testid="tpl-m-default"
      label="Výchozí"
      unit={p.unit}
      on={(v) => v !== null && set({ default: v })}
    />
  );
}

function Limits({ p, set }: { p: ParamDef; set: (patch: Record<string, unknown>) => void }) {
  if (p.unit === 'ano/ne' || p.options) return null;
  const field = (key: 'step' | 'min' | 'max', label: string) => (
    <Labeled label={label}>
      <NumberInput
        value={p[key] ?? null}
        testid={`tpl-m-${key}`}
        label={label}
        unit={p.unit}
        empty
        on={(v) => set({ [key]: v })}
      />
    </Labeled>
  );
  return (
    <>
      {field('step', 'Krok')}
      {field('min', 'Nejmenší')}
      {field('max', 'Největší')}
    </>
  );
}

type Set = (patch: Record<string, unknown>) => void;

function CardFoot({ s, t, p, set }: One & { set: Set }) {
  const used = useText(t, p.key);
  return (
    <>
      <Row label="Jednotka">
        <Pick
          value={p.unit}
          testid="tpl-m-unit"
          label="Jednotka"
          items={MEASURE_UNITS.map((u) => [u, UNIT_NAME[u]])}
          on={(unit) => set({ unit })}
        />
      </Row>
      <button
        type="button"
        class="btn-link tpl-del"
        data-testid="tpl-m-remove"
        disabled={!!used}
        title={used ? `Používá ji: ${used}` : 'Žádný vzorec ji nepoužívá'}
        onClick={() => s.run('itemTemplate.removeParam', { id: t.id, key: p.key })}
      >
        {used ? `Používá: ${used}` : 'Odebrat míru'}
      </button>
    </>
  );
}

function Card({ s, t, p }: One) {
  const set = (patch: Record<string, unknown>) =>
    s.run('itemTemplate.setParam', { id: t.id, key: p.key, ...patch }).ok;
  const rename = (newKey: string) => {
    if (newKey && set({ newKey })) setTemplateUi(s, t.id, { expanded: newKey });
  };
  return (
    <div class="tpl-mexp" data-testid={`tpl-measure-card-${p.key}`}>
      <button type="button" class="tpl-mhead" onClick={() => setTemplateUi(s, t.id, { expanded: null })}>
        <b>{p.label}</b>
        <i class="tpl-ch">{p.key}</i>
      </button>
      <div class="tpl-g2">
        <Labeled label="Název">
          <TextInput
            value={p.label}
            testid="tpl-m-label"
            label="Název"
            on={(label) => label && set({ label })}
          />
        </Labeled>
        <Labeled label="Ve vzorcích">
          <TextInput value={p.key} testid="tpl-m-key" label="Ve vzorcích" on={rename} />
        </Labeled>
        <Labeled label="Výchozí">
          <DefaultValue s={s} t={t} p={p} set={set} />
        </Labeled>
        <Limits p={p} set={set} />
      </div>
      <CardFoot s={s} t={t} p={p} set={set} />
    </div>
  );
}

function Line({ s, t, p }: One) {
  const range = rangeText(p);
  return (
    <div class="tpl-mrow" data-testid={`tpl-measure-${p.key}`}>
      <button
        type="button"
        class="tpl-mname"
        title={`Upravit míru ${p.label}`}
        data-testid={`tpl-measure-open-${p.key}`}
        onClick={() => setTemplateUi(s, t.id, { expanded: p.key })}
      >
        <span>{p.label}</span>
        <i class="tpl-ch">{p.key}</i>
      </button>
      <TrialValue s={s} t={t} p={p} />
      <small>{`${range ? `${range} · ` : ''}výchozí ${paramText(p, p.default)}`}</small>
    </div>
  );
}

/** Volné jméno nové míry („míra“, „míra_2“). */
function freeKey(t: CustomTemplate): string {
  const used = new Set([...t.params.map((p) => p.key), ...(t.derived ?? []).map((x) => x.key)]);
  let key = 'míra';
  for (let n = 2; used.has(key); n++) key = `míra_${n}`;
  return key;
}

export function MeasuresSection({ s, t }: { s: Session; t: CustomTemplate }) {
  const open = templateUi(t.id).expanded;
  const add = () => {
    const key = freeKey(t);
    if (s.run('itemTemplate.setParam', { id: t.id, key }).ok) setTemplateUi(s, t.id, { expanded: key });
  };
  return (
    <>
      {t.params.map((p) =>
        open === p.key ? <Card key={p.key} s={s} t={t} p={p} /> : <Line key={p.key} s={s} t={t} p={p} />,
      )}
      <button type="button" class="tpl-act" data-testid="tpl-add-measure" onClick={add}>
        <Icon name="tpl-plus" size={16} />
        Přidat míru
      </button>
    </>
  );
}
