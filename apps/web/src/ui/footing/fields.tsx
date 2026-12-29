// Společná pole základů (maketa N1–N3): typ, osa pasu, číslo se znaménkem jako ve výkresu, horní líc a základová
// spára. Úrovně se píší od ±0,000, příkazy je berou od podlahy podlaží.
import {
  footingTypeOptions,
  type FootingAxis,
  type FootingSolved,
  type FootingShape,
  type FootingTop,
  type FootingTopAt,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { Input } from '../kit/Input.tsx';
import '../../styles/footing.css';
import { shownNumber, typedNumber, type NumberRule } from '../kit/typed-number.ts';
import { common, MIXED, MixedOption } from '../kit/mixed.tsx';

/** Čím se liší horní líc vybraných základů. */
export const mixedTop = (list: readonly FootingSolved[]) => ({
  at: common(list, (f) => f.values.top.at) === undefined,
  level: common(list, (f) => f.floor + f.values.top.offset) === undefined,
});

/** 1 000, −1 300 (mm) – mezera po tisících a typografické minus. */
export const mm = (v: number): string => Math.round(v).toLocaleString('cs-CZ').replace('-', '−');
export const dec = (v: number): string => v.toFixed(2).replace('.', ',').replace('-', '−');

/** Horní líc před založením: pod deskou ZD1 (−150 a vrstva 150), než ho spočítá skutečná deska. */
export const EXPECTED_TOP = -300;

export type Update = (p: Record<string, unknown>) => void;

/** Společná hodnota vybraných základů, '' = různé. */
export const sameValue = <T,>(xs: readonly T[]): T | '' => {
  const first = xs[0];
  return first !== undefined && xs.every((x) => x === first) ? first : '';
};

const signed = (v: number) => shownNumber(v).replace('-', '−');

/** Pole s textem nebo číslem: zapíše Enter nebo opuštění pole; prázdné = `onSet(null)`, nečíslo se vrátí. */
export function MmField(p: {
  label: string;
  testid: string;
  value: number | string;
  title?: string;
  onSet: (v: number | null) => void;
  rule?: NumberRule;
}) {
  const text = typeof p.value === 'number' ? signed(p.value) : p.value;
  const commit = (typed: string) => {
    if (typed === text) return;
    const v = typed ? typedNumber(typed, p.rule) : null;
    if (v === null || Number.isFinite(v)) p.onSet(v);
  };
  return (
    <label>
      {p.label}
      <Input
        data-testid={p.testid}
        title={p.title}
        value={text}
        mixed={p.value === ''}
        onChange={(e) => commit(e.currentTarget.value.trim())}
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
  shape?: FootingShape;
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
      {footingTypeOptions(p.s.model, p.shape).map((t) => (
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

/**
 * Horní líc a u vlastní úrovně její výška; `current` = skutečný horní líc nad ±0,000, `host` = jméno volby
 * u hostitele, `beside` = výška vedle volby (patka, maketa N4).
 */
export function TopFields(p: {
  /** Kde horní líc je a jeho výška; `mixed` = vybrané základy se liší. */
  value: FootingTop;
  mixed?: { readonly at: boolean; readonly level: boolean } | undefined;
  floor: number;
  current: number;
  testid: string;
  host?: string;
  beside?: boolean;
  onSet: (v: FootingTop) => void;
}) {
  const { at, offset } = p.value;
  const fields = (
    <>
      <label>
        Horní líc
        <select
          data-testid={`${p.testid}-top`}
          value={p.mixed?.at ? MIXED : at}
          onChange={(e) => {
            const next = e.currentTarget.value as FootingTopAt;
            p.onSet({ at: next, offset: next === 'level' ? Math.round(p.current - p.floor) : 0 });
          }}
        >
          <MixedOption on={!!p.mixed?.at} />
          {TOPS.map(([v, label]) => (
            <option key={v} value={v}>
              {v === 'host' && p.host ? p.host : label}
            </option>
          ))}
        </select>
      </label>
      {at === 'level' && !p.mixed?.at && (
        <MmField
          label={p.beside ? 'Od ±0,000' : 'Horní líc od ±0,000 (mm)'}
          testid={`${p.testid}-top-level`}
          value={p.mixed?.level ? '' : p.floor + offset}
          onSet={(v) => v !== null && p.onSet({ at, offset: v - p.floor })}
        />
      )}
    </>
  );
  return p.beside && at === 'level' ? <div class="ft-two">{fields}</div> : fields;
}

/** Základová spára; `bottom` je od podlahy podlaží, pole ukazuje výšku od ±0,000. */
export function BottomField(p: {
  bottom: number;
  /** Vybrané základy mají různou spáru. */
  mixed?: boolean;
  floor: number;
  testid: string;
  label?: string;
  onSet: (v: number) => void;
}) {
  return (
    <MmField
      label={p.label ?? 'Základová spára od ±0,000 (mm)'}
      testid={`${p.testid}-bottom`}
      value={p.mixed ? '' : p.floor + p.bottom}
      onSet={(v) => v !== null && p.onSet(v - p.floor)}
    />
  );
}
