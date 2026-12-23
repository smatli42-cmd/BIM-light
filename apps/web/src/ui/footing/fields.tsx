// Společná pole základů (maketa N1–N3): typ, osa pasu, číslo se znaménkem jako ve výkresu, horní líc a základová
// spára. Úrovně se píší od ±0,000, příkazy je berou od podlahy podlaží.
import {
  footingTypeOptions,
  parseNumber,
  type FootingAxis,
  type FootingTop,
  type FootingTopAt,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import '../../styles/footing.css';

/** 1 000, −1 300 (mm) – mezera po tisících a typografické minus. */
export const mm = (v: number): string => Math.round(v).toLocaleString('cs-CZ').replace('-', '−');
export const dec = (v: number): string => v.toFixed(2).replace('.', ',').replace('-', '−');

/** Horní líc před založením: pod deskou ZD1 (−150 a vrstva 150), než ho spočítá skutečná deska. */
export const EXPECTED_TOP = -300;

const signed = (v: number) => String(Math.round(v)).replace('-', '−');

/** Pole s textem nebo číslem: zapíše Enter nebo opuštění pole; prázdné = `onSet(null)`, nečíslo se vrátí. */
export function MmField(p: {
  label: string;
  testid: string;
  value: number | string;
  title?: string;
  onSet: (v: number | null) => void;
}) {
  const text = typeof p.value === 'number' ? signed(p.value) : p.value;
  const commit = (el: HTMLInputElement) => {
    const typed = el.value.trim();
    if (typed === text) return;
    const v = parseNumber(typed.replace('−', '-'));
    if (typed && !Number.isFinite(v)) return void (el.value = text);
    p.onSet(typed ? v : null);
  };
  return (
    <label>
      {p.label}
      <input
        key={text}
        data-testid={p.testid}
        title={p.title}
        defaultValue={text}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => commit(e.currentTarget)}
      />
    </label>
  );
}

/** Řádek „popisek – hodnota“ jen ke čtení. */
export function Info(p: { label: string; value: string; testid?: string }) {
  return (
    <div class="ib-row">
      <span class="muted">{p.label}</span>
      <strong data-testid={p.testid}>{p.value}</strong>
    </div>
  );
}

/** Výběr typu základu: typy projektu a knihovny („Z1 – Pas 600 s bedněním“, v tabulce jen značka). */
export function TypeField(p: {
  s: Session;
  value: string;
  testid: string;
  /** Jen značka, bez popisku (sloupec okna Založit pod stěnami). */
  short?: boolean;
  disabled?: boolean;
  onPick: (ref: string) => void;
}) {
  const select = (
    <select
      data-testid={p.testid}
      value={p.value}
      disabled={p.disabled}
      aria-label="Typ"
      onChange={(e) => e.currentTarget.value && p.onPick(e.currentTarget.value)}
    >
      {!p.value && <option value="">(různé)</option>}
      {footingTypeOptions(p.s.model).map((t) => (
        <option key={t.ref} value={t.ref} title={t.name}>
          {p.short ? t.mark : `${t.mark} – ${t.name}`}
        </option>
      ))}
    </select>
  );
  return p.short ? (
    select
  ) : (
    <label>
      Typ
      {select}
    </label>
  );
}

const AXES: readonly [FootingAxis, IconName, string][] = [
  ['outer', 'footing-axis-out', 'Osa u vnějšího líce'],
  ['center', 'footing-axis-mid', 'Osa na střed nosné vrstvy'],
  ['inner', 'footing-axis-in', 'Osa u vnitřního líce'],
];

export function AxisButtons(p: { value: FootingAxis; onPick: (v: FootingAxis) => void }) {
  return (
    <div class="ib-buttons" data-testid="footing-axis">
      {AXES.map(([v, icon, label]) => (
        <IconButton
          key={v}
          icon={icon}
          label={label}
          testid={`footing-axis-${v}`}
          pressed={p.value === v}
          onClick={() => p.onPick(v)}
        />
      ))}
    </div>
  );
}

const TOPS: readonly [FootingTopAt, string][] = [
  ['slab', 'Spodek základové desky'],
  ['host', 'Spodek stěny'],
  ['level', 'Vlastní'],
];

/** Horní líc a u vlastní úrovně její výška; `current` = skutečný horní líc nad ±0,000. */
export function TopFields(p: {
  value: FootingTop;
  floor: number;
  current: number;
  testid: string;
  onSet: (v: FootingTop) => void;
}) {
  const { at, offset } = p.value;
  return (
    <>
      <label>
        Horní líc
        <select
          data-testid={`${p.testid}-top`}
          value={at}
          onChange={(e) => {
            const next = e.currentTarget.value as FootingTopAt;
            p.onSet({ at: next, offset: next === 'level' ? Math.round(p.current - p.floor) : 0 });
          }}
        >
          {TOPS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {at === 'level' && (
        <MmField
          label="Horní líc od ±0,000 (mm)"
          testid={`${p.testid}-top-level`}
          value={p.floor + offset}
          onSet={(v) => v !== null && p.onSet({ at, offset: v - p.floor })}
        />
      )}
    </>
  );
}

/** Základová spára; `bottom` je od podlahy podlaží, pole ukazuje výšku od ±0,000. */
export function BottomField(p: {
  bottom: number;
  floor: number;
  testid: string;
  onSet: (v: number) => void;
}) {
  return (
    <MmField
      label="Základová spára od ±0,000 (mm)"
      testid={`${p.testid}-bottom`}
      value={p.floor + p.bottom}
      onSet={(v) => v !== null && p.onSet(v - p.floor)}
    />
  );
}
