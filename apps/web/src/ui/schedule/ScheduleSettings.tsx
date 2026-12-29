// Nastavení výkazu (plán stěn Z8): sloupce, seskupení, po prvcích, filtr stavu a odečet otvorů.
// Každá změna je příkaz schedule.update (jeden krok Zpět, stejně jako přes AI).
import { FurnitureFilter } from './FurnitureFilter.tsx';
import { LookSettings } from './LookSettings.tsx';
import {
  SCHEDULE_SOURCE_DEFS,
  STATUS_LABELS,
  STATUSES,
  type ScheduleDef,
  type Status,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { columnShown, listHidden } from '../../session/fixture-list.ts';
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

function Columns({ def, update }: { def: ScheduleDef; update: Update }) {
  const source = SCHEDULE_SOURCE_DEFS[def.source];
  const toggle = (key: string, on: boolean) => {
    const next = on ? [...def.fields, key] : def.fields.filter((k) => k !== key);
    // Pořadí sloupců podle popisu zdroje, ať nový sloupec nepřibude na náhodném místě.
    if (next.length) update({ fields: source.fields.map((f) => f.key).filter((k) => next.includes(k)) });
  };
  return (
    <fieldset>
      <legend>Sloupce</legend>
      {source.fields
        .filter((f) => columnShown(def.source, f.key, def.fields.includes(f.key)))
        .map((f) => (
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

/** Legenda: jen použité typy; okna a dveře nic (plochy nepočítají); ostatní zdroje: mez odečtu otvorů. */
function SourceRule({ def, update }: { def: ScheduleDef; update: Update }) {
  const range = useRange(0, Infinity, 'm²');
  if (SCHEDULE_SOURCE_DEFS[def.source].picture && !listHidden(def.source)) return null;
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
  const update: Update = (p) => s.run('schedule.update', { scheduleId: def.id, ...p });
  const texts = SCHEDULE_SOURCE_DEFS[def.source].fields.filter(
    (f) => !f.unit && columnShown(def.source, f.key, def.groupBy.includes(f.key)),
  );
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
      <StatusFilter def={def} update={update} />
      {def.source === 'furniture' ? (
        <FurnitureFilter s={s} def={def} update={update} />
      ) : (
        <SourceRule def={def} update={update} />
      )}
      <Columns def={def} update={update} />
    </div>
  );
}
