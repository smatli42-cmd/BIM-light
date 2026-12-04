// Pole nastavení krovu generovaná z popisu parametrů jádra (FRAME_FIELDS, základ 15): stejná komponenta
// kreslí pole v info boxu střechy i v okně průvodce. Zaškrtnutí „Vytvořit …“ zapíná ostatní pole záložky;
// průřez je výběr typu trámu s ikonami šířka × výška; výška k podlaží má vedle i výšku k projektové nule.
import type { FrameField, Model, RoofFrameSettings } from '@bim-light/core';
import { NumberInput } from '../NumberInput.tsx';
import { STATUS_LABELS } from '../infobox/NewStatus.tsx';

type Value = RoofFrameSettings[keyof RoofFrameSettings];
export type SetField = (key: keyof RoofFrameSettings, v: Value) => void;

const level = (mm: number) => `${mm >= 0 ? '+' : '−'}${(Math.abs(mm) / 1000).toFixed(3).replace('.', ',')}`;

/** Ikona rozměru průřezu (vlastní kresba): obdélník s kótou šířky nebo výšky. */
function SizeIcon({ dir }: { dir: 'w' | 'h' }) {
  return (
    <svg class="size-icon" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="4" y="3" width="8" height="10" fill="none" stroke="currentColor" />
      {dir === 'w' ? (
        <path d="M3 15h10M3 14v2M13 14v2" stroke="currentColor" />
      ) : (
        <path d="M15 2v12M14 2h2M14 14h2" stroke="currentColor" />
      )}
    </svg>
  );
}

function TypeSelect(p: { model: Model; f: FrameField; value: string; off: boolean; set: SetField }) {
  const t = p.model.beamTypes[p.value];
  return (
    <div class="frame-type">
      <label>
        {p.f.label}
        <select
          data-testid={`frame-${p.f.key}`}
          disabled={p.off}
          value={p.value}
          onChange={(e) => p.set(p.f.key, e.currentTarget.value)}
        >
          {Object.values(p.model.beamTypes).map((x) => (
            <option key={x.id} value={x.id}>
              {x.mark} {x.name}
            </option>
          ))}
        </select>
      </label>
      {t && (
        <span class="frame-size muted">
          <SizeIcon dir="w" /> {t.width} <SizeIcon dir="h" /> {t.height}
        </span>
      )}
    </div>
  );
}

interface FieldProps {
  model: Model;
  f: FrameField;
  v: RoofFrameSettings;
  off: boolean;
  elev: number;
  set: SetField;
}

function BoolField({ f, v, off, set }: FieldProps) {
  return (
    <label class={f.create ? 'check frame-create' : 'check'} title={f.disabled}>
      <input
        type="checkbox"
        data-testid={`frame-${f.key}`}
        disabled={!!f.disabled || (!f.create && off)}
        checked={v[f.key] === true}
        onChange={(e) => set(f.key, e.currentTarget.checked)}
      />
      {f.label}
    </label>
  );
}

function EnumField({ f, v, off, set }: FieldProps) {
  const opts = f.key === 'status' ? STATUS_LABELS : (f.options ?? []);
  return (
    <label>
      {f.label}
      <select
        data-testid={`frame-${f.key}`}
        disabled={off}
        value={String(v[f.key])}
        onChange={(e) => set(f.key, e.currentTarget.value)}
      >
        {opts.map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumField({ f, v, off, elev, set }: FieldProps) {
  const num = Number(v[f.key]);
  const testid = `frame-${f.key}`;
  return (
    <>
      <label>
        {f.label} ({f.unit ?? ''})
        <NumberInput testid={testid} value={num} onSet={(x) => !off && set(f.key, x)} />
      </label>
      {f.storeyLevel && (
        <label>
          Výška osy k projektové nule (±0,000)
          <NumberInput
            testid={`${testid}-abs`}
            value={num + elev}
            onSet={(x) => !off && set(f.key, x - elev)}
          />
          <span class="muted">{level(num + elev)}</span>
        </label>
      )}
    </>
  );
}

function Field(p: FieldProps) {
  if (p.f.kind === 'bool') return <BoolField {...p} />;
  if (p.f.kind === 'beamType') return <TypeSelect {...p} value={String(p.v[p.f.key])} />;
  if (p.f.kind === 'enum') return <EnumField {...p} />;
  return <NumField {...p} />;
}

/** Pole jedné záložky (nebo info boxu); `where` vybere, která pole se ukážou. */
export function FrameFields(p: {
  model: Model;
  fields: readonly FrameField[];
  values: RoofFrameSettings;
  elevation: number;
  set: SetField;
}) {
  const create = p.fields.find((f) => f.create);
  const off = !!create && p.values[create.key] !== true;
  return (
    <>
      {p.fields.map((f) => (
        <Field
          key={f.key}
          model={p.model}
          f={f}
          v={p.values}
          off={off && !f.create}
          elev={p.elevation}
          set={p.set}
        />
      ))}
    </>
  );
}
