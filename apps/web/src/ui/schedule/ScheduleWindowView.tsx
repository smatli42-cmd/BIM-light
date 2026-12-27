// Výkaz / výpis v pracovním okně (záložka okna, pokyn uživatele 2026-11-27; dříve dialog; plán stěn Z8,
// základ 8): v záhlaví záložky okna a název, pod ním tabulka spočítaná z modelu vlevo, nastavení vpravo,
// export CSV a smazání. Tabulka se přepočítá při každé změně modelu (nic se neukládá ručně; mezipaměť jádra).
import {
  scheduleTable,
  scheduleToCsv,
  SCHEDULE_SOURCE_DEFS,
  type ScheduleDef,
  type ScheduleTable as Table,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { browserPlatform } from '../../platform/browser.ts';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';
import { activate } from '../../session/windows.ts';
import { Icon, IconButton } from '../icons/Icon.tsx';
import { useHistoryKeys } from '../kit/use-history-keys.ts';
import { ScheduleSettings } from './ScheduleSettings.tsx';
import { ScheduleCards } from './ScheduleCards.tsx';
import { ScheduleTable } from './ScheduleTable.tsx';

const fileName = (name: string) => `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'vykaz'}.csv`;

/** Výkaz na nové výkresy (jeden krok Zpět) a otevřít první z nich. */
function toSheets(s: Session, def: ScheduleDef) {
  const r = s.run('sheet.placeSchedule', { scheduleId: def.id });
  if (!r.ok) return;
  const sheets = r.created.filter((id) => s.model.sheets[id]);
  if (sheets[0]) openSheet(s, sheets[0]);
  s.toast(
    sheets.length > 1 ? `${def.name}: nové výkresy (${sheets.length})` : `${def.name}: nový výkres`,
    'ok',
  );
}

function Actions({ s, def, exportCsv }: { s: Session; def: ScheduleDef; exportCsv: () => void }) {
  return (
    <>
      {def.source !== 'site-legend' && def.source !== 'ceiling-legend' && (
        <button
          data-testid="schedule-to-sheet"
          title="Založí výkres s výkazem; dlouhý výkaz rozdělí do sloupců a na další listy"
          onClick={() => toSheets(s, def)}
        >
          Umístit na výkresy
        </button>
      )}
      <button data-testid="schedule-csv" onClick={exportCsv}>
        Exportovat CSV
      </button>
      <button data-testid="schedule-delete" onClick={() => s.run('schedule.delete', { scheduleId: def.id })}>
        Smazat výkaz
      </button>
    </>
  );
}

function Content({ s, def, t }: { s: Session; def: ScheduleDef; t: Table }) {
  if (!t.rows.length) return <p class="muted">Výkaz je prázdný – v modelu nejsou prvky podle filtru.</p>;
  if (def.form === 'cards') return <ScheduleCards m={s.model} def={def} t={t} />;
  return <ScheduleTable m={s.model} def={def} t={t} />;
}

export function ScheduleWindowView(p: { s: Session; index: number; scheduleId: string; cls: string }) {
  const { s } = p;
  useHistoryKeys(s, p.index === s.active);
  const [settings, setSettings] = useState(true);
  const def = s.model.schedules[p.scheduleId];
  // Tabulka jednou pro model a výkaz (revize 65-1), ne při každém překreslení okna.
  const table = scheduleTable(s.model, p.scheduleId);
  if (!def || !table) return null;
  const exportCsv = () => {
    const name = fileName(def.name);
    // BOM, aby Excel poznal UTF-8 (čeština).
    void browserPlatform
      .writeTextAtomic(name, '﻿' + scheduleToCsv(table))
      .then(() => s.toast(`Exportováno: ${name}`, 'ok'));
  };
  const active = p.index === s.active;
  return (
    <section
      class={p.cls}
      data-testid={active ? 'window' : 'window-passive'}
      onMouseDown={() => activate(s, p.index)}
    >
      <div class="window-head">
        <span class="window-tab">
          <Icon name="table" size={16} />
          <strong data-testid="schedule-title">{def.name}</strong>
        </span>
        <span class="muted">{SCHEDULE_SOURCE_DEFS[def.source].label}</span>
        <span class="spacer" />
        <Actions s={s} def={def} exportCsv={exportCsv} />
        <IconButton
          icon="settings"
          pressed={settings}
          label={settings ? 'Skrýt nastavení výkazu' : 'Nastavení výkazu'}
          testid="schedule-settings-toggle"
          onClick={() => setSettings(!settings)}
        />
      </div>
      <main class="workspace schedule-window" data-testid="schedule-dialog">
        <div class={`schedule-body${settings ? '' : ' wide'}`}>
          <Content s={s} def={def} t={table} />
          {settings && <ScheduleSettings s={s} def={def} />}
        </div>
      </main>
    </section>
  );
}
