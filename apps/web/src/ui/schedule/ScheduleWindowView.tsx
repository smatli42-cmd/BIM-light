// Výkaz / výpis v pracovním okně (záložka okna, pokyn uživatele 2026-11-27; dříve dialog; plán stěn Z8,
// základ 8): v záhlaví záložky okna a název, pod ním tabulka spočítaná z modelu vlevo, nastavení vpravo (ozubené kolo),
// export CSV a smazání. Tabulka se přepočítá při každé změně modelu (nic se neukládá ručně; mezipaměť jádra).
import {
  FILTERED_NOTE,
  scheduleTable,
  scheduleToCsv,
  SCHEDULE_SOURCE_DEFS,
  type ScheduleDef,
  type ScheduleTable as Table,
} from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import { mayDelete } from '../../session/ask-on-sheets.ts';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';
import { settingsShown, showSettings } from '../../session/schedule-settings.ts';
import { openTableLook } from '../../session/table-look-dialog.ts';
import { flag } from '../../flags.ts';
import { activate } from '../../session/windows.ts';
import { Toasts } from '../Overlays.tsx';
import { Icon, IconButton } from '../icons/Icon.tsx';
import { is3DFocused } from '../../view3d/state.ts';
import { useHistoryKeys } from '../kit/use-history-keys.ts';
import { SchedulePaper } from './SchedulePaper.tsx';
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

/** Text tlačítka: v úzkém okně krátký (schedule.css), celý je v bublině. */
const Label = (p: { full: string; short: string }) => (
  <>
    <span class="full">{p.full}</span>
    <span class="short">{p.short}</span>
  </>
);

function Actions({ s, def, exportCsv }: { s: Session; def: ScheduleDef; exportCsv: () => void }) {
  return (
    <>
      {flag('styly-tabulek') && (
        <button
          data-testid="schedule-look-open"
          title="Písmo, čáry, šířky sloupců a výšky řádků; vzhled jde uložit jako styl pro další výkazy"
          onClick={() => openTableLook(s, def.id)}
        >
          Vzhled…
        </button>
      )}
      {def.source !== 'site-legend' && def.source !== 'ceiling-legend' && (
        <button
          data-testid="schedule-to-sheet"
          title="Umístit na výkresy: založí výkres s výkazem; dlouhý výkaz rozdělí do sloupců a na další listy"
          onClick={() => toSheets(s, def)}
        >
          <Label full="Umístit na výkresy" short="Na výkresy" />
        </button>
      )}
      <button data-testid="schedule-csv" title="Exportovat CSV" onClick={exportCsv}>
        <Label full="Exportovat CSV" short="CSV" />
      </button>
      <button
        data-testid="schedule-delete"
        title="Smazat výkaz"
        onClick={() =>
          mayDelete(s, [{ ...def, kind: 'schedule' }]) && s.run('schedule.delete', { scheduleId: def.id })
        }
      >
        <Label full="Smazat výkaz" short="Smazat" />
      </button>
    </>
  );
}

function Content({ s, def, t, edit }: { s: Session; def: ScheduleDef; t: Table; edit: () => void }) {
  if (!t.rows.length && t.conditions)
    return (
      <p class="muted" data-testid="schedule-no-match">
        {t.notes?.[0]}{' '}
        <button type="button" class="btn-link" data-testid="schedule-edit-filter" onClick={edit}>
          Upravit filtr
        </button>
      </p>
    );
  if (!t.rows.length) return <p class="muted">Výkaz je prázdný – v modelu nejsou prvky podle filtru.</p>;
  if (def.look) return <SchedulePaper s={s} def={def} />;
  if (def.form === 'cards') return <ScheduleCards m={s.model} def={def} t={t} />;
  return <ScheduleTable m={s.model} def={def} t={t} />;
}

/** Název výkazu, poznámka „včetně bouraných“, podmínky filtru (klik otevře nastavení) a druh. */
function Title({ def, t, edit }: { def: ScheduleDef; t: Table; edit: () => void }) {
  const note = t.conditions ? t.nameNote?.replace(new RegExp(`(, )?${FILTERED_NOTE}$`), '') : t.nameNote;
  const kind = SCHEDULE_SOURCE_DEFS[def.source].label;
  return (
    <>
      <span class="window-tab">
        <Icon name="table" size={16} />
        <strong data-testid="schedule-title" title={def.name}>
          {def.name}
        </strong>
      </span>
      {note && (
        <span
          class="muted"
          data-testid="schedule-name-note"
          title="Výkaz počítá i bourané prvky. Co se počítá, zvolíš v nastavení výkazu › Stav"
        >
          {note}
        </span>
      )}
      {t.conditions && (
        <button
          type="button"
          class="btn-link"
          data-testid="schedule-filtered"
          title={`Jen prvky, kde ${t.conditions}`}
          onClick={edit}
        >
          {FILTERED_NOTE}
        </button>
      )}
      <span class="muted schedule-kind" title={kind}>
        {kind}
      </span>
    </>
  );
}

export function ScheduleWindowView(p: { s: Session; index: number; scheduleId: string; cls: string }) {
  const { s } = p;
  useHistoryKeys(s, p.index === s.active);
  const settings = settingsShown(s, p.index, p.scheduleId);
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
  const edit = () => showSettings(s, p.index, def.id, true);
  return (
    <section
      class={p.cls}
      data-testid={active ? 'window' : 'window-passive'}
      onMouseDown={() => activate(s, p.index)}
    >
      <div class="window-head schedule-head">
        <Title def={def} t={table} edit={edit} />
        <span class="spacer" />
        <Actions s={s} def={def} exportCsv={exportCsv} />
        <IconButton
          icon="settings"
          pressed={settings}
          label={settings ? 'Skrýt nastavení výkazu' : 'Nastavení výkazu'}
          testid="schedule-settings-toggle"
          onClick={() => showSettings(s, p.index, def.id, !settings)}
        />
      </div>
      <main class="workspace schedule-window" data-testid="schedule-dialog">
        <div class={`schedule-body${settings ? '' : ' wide'}`}>
          <Content s={s} def={def} t={table} edit={edit} />
          {settings && <ScheduleSettings s={s} def={def} />}
        </div>
        {active && !is3DFocused(s) && <Toasts s={s} />}
      </main>
    </section>
  );
}
