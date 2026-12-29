// Tabulka výkazu (plán stěn Z8): jen zobrazí, co spočítalo jádro (computeSchedule); nic nepočítá samo.
import {
  formatCell,
  type Model,
  type ScheduleDef,
  type ScheduleTable as Table,
  type ScheduleTableRow,
} from '@bim-light/core';
import { Fragment } from 'preact';
import { SchedulePicture } from './SchedulePicture.tsx';

/** Buňky řádku; obrázek je hned za prvním sloupcem jako na výkrese. */
function Cells({ m, def, t, r }: { m: Model; def: ScheduleDef; t: Table; r: ScheduleTableRow }) {
  return (
    <>
      {t.columns.map((c, i) => {
        const v = r.cells[c.key];
        const label = i === 0 && v === undefined ? (r.label ?? '') : formatCell(c, v);
        const num = typeof v === 'number' || c.right ? 'num' : '';
        const bold = c.bold ? 'strong' : '';
        return (
          <Fragment key={c.key}>
            <td class={[num, bold, t.picture && c.wrapMm ? 'long' : ''].filter(Boolean).join(' ')}>
              {label}
            </td>
            {i === 0 && t.picture && (
              <td class="pic">
                <SchedulePicture m={m} def={def} id={r.pictureOf} label={`${t.picture} ${label}`} />
              </td>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

export function ScheduleTable({ m, def, t }: { m: Model; def: ScheduleDef; t: Table }) {
  return (
    <div class="schedule-scroll">
      <table class="schedule-table" data-testid="schedule-table">
        <thead>
          <tr>
            {t.columns.map((c, i) => (
              <Fragment key={c.key}>
                <th class={c.unit || c.right ? 'num' : ''}>
                  {c.label}
                  {c.unit && <span class="unit"> [{c.unit}]</span>}
                </th>
                {i === 0 && t.picture && <th data-testid="schedule-picture-head">{t.picture}</th>}
              </Fragment>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r, i) =>
            r.kind === 'group' ? (
              <tr key={i} class="group">
                <td colSpan={t.columns.length + (t.picture ? 1 : 0)}>{r.label}</td>
              </tr>
            ) : (
              <tr key={i} class={r.kind} data-testid={`schedule-row-${r.kind}`}>
                <Cells m={m} def={def} t={t} r={r} />
              </tr>
            ),
          )}
        </tbody>
      </table>
      {t.notes?.map((n) => (
        <p key={n} class="muted" data-testid="schedule-note">
          {n}
        </p>
      ))}
    </div>
  );
}
