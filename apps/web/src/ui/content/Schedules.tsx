// Obsah → Projekt → Výkazy (koncepce rozhraní, část 4 „výpisy“; plán stěn Z8): seznam výkazů projektu,
// klik otevře výkaz v okně, ve kterém se pracuje (záložka okna), „+ Nový výkaz“ vytvoří výkaz ze zvoleného zdroje.
import { SCHEDULE_SOURCE_DEFS, SCHEDULE_SOURCES, type ScheduleSource } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { activeTabOf, openSchedule } from '../../session/section-windows.ts';

/** Výkazy střech (STAV-strechy P3) jen se zapnutým přepínačem `strechy-p3`. */
const ROOF_P3: ReadonlySet<ScheduleSource> = new Set(['roof-planes', 'roof-lines']);

export function Schedules({ s }: { s: Session }) {
  const [source, setSource] = useState<ScheduleSource>('walls');
  const create = () => {
    const name = source === 'furniture' ? 'Výpis nábytku' : 'Nový výkaz';
    const r = s.run('schedule.create', { name, source });
    if (r.ok && r.created[0]) openSchedule(s, r.created[0]);
  };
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
          {SCHEDULE_SOURCES.filter((k) => !ROOF_P3.has(k) || flag('strechy-p3')).map((k) => (
            <option key={k} value={k}>
              {SCHEDULE_SOURCE_DEFS[k].label}
            </option>
          ))}
        </select>
        <button data-testid="schedule-new" onClick={create}>
          + Nový výkaz
        </button>
      </div>
    </>
  );
}
