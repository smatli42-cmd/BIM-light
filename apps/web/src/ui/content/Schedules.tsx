// Obsah → Projekt → Výkazy (koncepce rozhraní, část 4 „výpisy“; plán stěn Z8): seznam výkazů projektu,
// klik otevře výkaz v okně, ve kterém se pracuje (záložka okna), „+ Nový výkaz“ vytvoří výkaz ze zvoleného zdroje.
import { SCHEDULE_SOURCE_DEFS, SCHEDULE_SOURCES, type ScheduleSource } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { activeTabOf, openSchedule } from '../../session/section-windows.ts';

/** Názvy výkazů, které mají zavedené jméno. */
const NAMES: Partial<Record<ScheduleSource, string>> = {
  windows: 'Výpis oken',
  doors: 'Výpis dveří',
  'roof-windows': 'Výpis střešních oken',
  furniture: 'Výpis nábytku',
  footings: 'Výkaz základů',
  'site-limits': 'Ochrany a omezení v místě',
};

/** Založí výkaz ze zdroje a otevře ho. */
export function newSchedule(s: Session, source: ScheduleSource) {
  const r = s.run('schedule.create', { name: NAMES[source] ?? 'Nový výkaz', source });
  if (r.ok && r.created[0]) openSchedule(s, r.created[0]);
}

export function Schedules({ s }: { s: Session }) {
  const [source, setSource] = useState<ScheduleSource>('walls');
  return (
    <>
      <div class="content-group">Výkazy</div>
      <ul class="content-list" data-testid="content-schedules">
        {Object.values(s.model.schedules).map((d) => (
          <li key={d.id}>
            <button
              data-testid={`open-schedule-${d.name}`}
              class={activeTabOf(s, 'schedule') === d.id ? 'active' : ''}
              onClick={() => openSchedule(s, d.id)}
            >
              <Icon name="table" size={16} />
              <span>{d.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div class="content-row">
        <select
          data-testid="schedule-source"
          value={source}
          onChange={(e) => setSource(e.currentTarget.value as ScheduleSource)}
        >
          {SCHEDULE_SOURCES.map((k) => (
            <option key={k} value={k}>
              {SCHEDULE_SOURCE_DEFS[k].label}
            </option>
          ))}
        </select>
        <button data-testid="schedule-new" onClick={() => newSchedule(s, source)}>
          + Nový výkaz
        </button>
      </div>
    </>
  );
}
