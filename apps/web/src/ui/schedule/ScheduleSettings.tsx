// Nastavení výkazu (plán stěn Z8): sloupce, seskupení, po prvcích, filtr stavu a odečet otvorů.
// Každá změna je příkaz schedule.update (jeden krok Zpět, stejně jako přes AI).
import { ConditionsFilter } from './ConditionsFilter.tsx';
import { FurnitureFilter } from './FurnitureFilter.tsx';
import { LookSettings } from './LookSettings.tsx';
import {
  hasOpeningLimit,
  hasStoreyFilter,
  SCHEDULE_SOURCE_DEFS,
  STATUS_LABELS,
  STATUSES,
  type ScheduleDef,
  type Status,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Input } from '../kit/Input.tsx';
import { useRange } from '../kit/use-range.tsx';

type Update = (p: Record<string, unknown>) => void;

function StatusFilter({ def, update }: { def: ScheduleDef; update: Update }) {
  const toggle = (st: Status, on: boolean) =>
    update({
      filter: {
        statuses: on ? [...def.filter.statuses, st] : def.filter.statuses.filter((x) => x !== st),
      },
    });
  return (
    <fieldset>
      <legend>Stav (nic = vše)</legend>
      {STATUSES.map((st) => (
        <label key={st} class="check">
          <input
            type="checkbox"
            data-testid={`schedule-status-${st}`}
            checked={def.filter.statuses.includes(st)}
            onChange={(e) => toggle(st, e.currentTarget.checked)}
          />
          {STATUS_LABELS[st]}
        </label>
      ))}
    </fieldset>
  );
}

/** Výkaz jen pro některá podlaží (legenda na výkresu 1.NP); bez volby celý projekt. */
function StoreyFilter({ s, def, update }: { s: Session; def: ScheduleDef; update: Update }) {
  // Výkaz k pohledu má podlaží pohledu.
  if (!hasStoreyFilter(def.source) || def.filter.viewId) return null;
  const picked = def.filter.storeyIds;
  const toggle = (id: string, on: boolean) =>
    update({ filter: { storeyIds: on ? [...picked, id] : picked.filter((x) => x !== id) } });
  return (
    <fieldset data-testid="schedule-storeys">
      <legend>Podlaží (nic = všechna)</legend>
      {Object.values(s.model.storeys)
        .sort((a, b) => b.elevation - a.elevation)
        .map((st) => (
          <label key={st.id} class="check">
            <input
              type="checkbox"
              data-testid={`schedule-storey-${st.id}`}
              checked={picked.includes(st.id)}
              onChange={(e) => toggle(st.id, e.currentTarget.checked)}
            />
            {st.name}
          </label>
        ))}
    </fieldset>
  );
}

/**
 * Nový sloupec podle pořadí v popisu zdroje, hned za nejbližším předchozím, který výkaz má: vlastní pořadí sloupců
 * (okno Vzhled výkazu) se zapnutím dalšího nerozhází.
 */
export function withField(order: readonly string[], fields: readonly string[], key: string): string[] {
  const before = order.slice(0, order.indexOf(key)).filter((k) => fields.includes(k));
  const at = before.length ? fields.indexOf(before.at(-1) as string) + 1 : 0;
  return [...fields.slice(0, at), key, ...fields.slice(at)];
}

function Columns({ def, update }: { def: ScheduleDef; update: Update }) {
  const source = SCHEDULE_SOURCE_DEFS[def.source];
  const toggle = (key: string, on: boolean) => {
    const next = on
      ? withField(
          source.fields.map((f) => f.key),
          def.fields,
          key,
        )
      : def.fields.filter((k) => k !== key);
    if (next.length) update({ fields: next });
  };
  return (
    <fieldset>
      <legend>Sloupce</legend>
      {source.fields.map((f) => (
        <label key={f.key} class="check">
          <input
            type="checkbox"
            data-testid={`schedule-field-${f.key}`}
            checked={def.fields.includes(f.key)}
            onChange={(e) => toggle(f.key, e.currentTarget.checked)}
          />
          {f.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Legenda typů: jen použité typy; zdroje s plochou po odečtu otvorů: mez odečtu; ostatní nic. */
function SourceRule({ def, update }: { def: ScheduleDef; update: Update }) {
  const range = useRange(0, Infinity, 'm²');
  if (def.source === 'wall-types')
    return (
      <label class="check">
        <input
          type="checkbox"
          checked={def.filter.onlyUsed}
          onChange={(e) => update({ filter: { onlyUsed: e.currentTarget.checked } })}
        />
        Jen použité typy
      </label>
    );
  if (!hasOpeningLimit(def.source)) return null;
  return (
    <label
      onInput={range.clear}
      title="Rozpočtové zvyklosti se liší: menší otvory se z ploch neodečítají (objem vždy)"
    >
      Neodečítat otvory do (m²)
      <NumberInput
        testid="schedule-min-opening"
        value={def.minOpeningArea}
        onSet={(v) => range.fits(v) && update({ minOpeningArea: v })}
      />
      {range.note}
    </label>
  );
}

export function ScheduleSettings({ s, def }: { s: Session; def: ScheduleDef }) {
  const update = (p: Record<string, unknown>) => s.run('schedule.update', { scheduleId: def.id, ...p });
  const texts = SCHEDULE_SOURCE_DEFS[def.source].fields.filter((f) => !f.unit);
  return (
    <div class="schedule-settings" data-testid="schedule-settings">
      <label>
        Název
        <Input
          data-testid="schedule-name"
          key={def.id}
          value={def.name}
          onChange={(e) => update({ name: e.currentTarget.value })}
        />
      </label>
      <LookSettings def={def} update={update} />
      <label>
        Seskupit podle
        <select
          data-testid="schedule-group"
          value={def.groupBy[0] ?? ''}
          onChange={(e) => update({ groupBy: e.currentTarget.value ? [e.currentTarget.value] : [] })}
        >
          <option value="">bez seskupení</option>
          {texts.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <label class="check">
        <input
          type="checkbox"
          data-testid="schedule-itemize"
          checked={def.itemize}
          onChange={(e) => update({ itemize: e.currentTarget.checked })}
        />
        Každý prvek na řádku
      </label>
      <ConditionsFilter key={def.id} s={s} def={def} update={update} />
      <StatusFilter def={def} update={update} />
      {def.source === 'furniture' ? (
        <FurnitureFilter s={s} def={def} update={update} />
      ) : (
        <>
          <StoreyFilter s={s} def={def} update={update} />
          <SourceRule def={def} update={update} />
        </>
      )}
      <Columns def={def} update={update} />
    </div>
  );
}
