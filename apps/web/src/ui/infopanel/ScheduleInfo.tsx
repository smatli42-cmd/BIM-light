// Info box výkazu (revize rozhraní R5, maketa var. A): okno výkazu je aktivní → hlavička výkazu a skupiny
// Sloupce a Filtr se souhrnem. Sloupce a filtr se nastavují dál v okně výkazu (u tabulky, kde je výsledek
// vidět); info box říká, co výkaz ukazuje (Rozhodl Code R5).
import {
  conditionsText,
  hasConditions,
  NO_DIMS,
  pictureSettings,
  scheduleBaseStyle,
  SCHEDULE_SOURCE_DEFS,
  STATUS_LABELS,
  STATUSES,
  type ScheduleDef,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openScheduleSettings } from '../../session/section-windows.ts';
import { openTableLook } from '../../session/table-look-dialog.ts';
import { flag } from '../../flags.ts';
import { Button } from '../kit/Button.tsx';
import { Group, Groups, InfoHead } from './parts.tsx';

/** 1 sloupec, 2–4 sloupce, 0 / 5+ sloupců. */
export function columnsSummary(n: number): string {
  if (n === 1) return '1 sloupec';
  return n >= 2 && n <= 4 ? `${n} sloupce` : `${n} sloupců`;
}

/** „celá budova“, nebo vybraná podlaží; stav prvků, když je omezený. */
export function filterSummary(s: Session, d: ScheduleDef): string {
  const f = d.filter;
  const storeys = f.storeyIds.map((id) => s.model.storeys[id]?.name).filter(Boolean);
  const where = storeys.length ? storeys.join(', ') : 'celá budova';
  const states = STATUSES.filter((st) => f.statuses.includes(st)).map((st) => STATUS_LABELS[st]);
  const conditions = conditionsText(SCHEDULE_SOURCE_DEFS[d.source], d);
  return [
    where,
    ...(states.length ? [`jen ${states.join(', ')}`] : []),
    ...(conditions ? [conditions] : []),
  ].join(', ');
}

/** Otevře nastavení výkazu s podmínkami; legendy podle pohledu podmínky nemají. */
export const EditFilter = ({ s, d }: { s: Session; d: ScheduleDef }) =>
  hasConditions(d.source) ? (
    <Button testid="schedule-filter-edit" onClick={() => openScheduleSettings(s, d.id)}>
      Upravit filtr
    </Button>
  ) : null;

/** „tabulka, obrázek 1:50 s kótami“, „karty bez obrázku“. */
export function lookSummary(d: ScheduleDef): string {
  const form = d.form === 'cards' ? 'karty' : 'tabulka';
  const p = pictureSettings(SCHEDULE_SOURCE_DEFS[d.source], d);
  if (!p?.on) return `${form} bez obrázku`;
  return `${form}, obrázek 1:${p.scale}${p.dims === NO_DIMS ? '' : ' s kótami'}`;
}

/** „Technický“, „Technický, upravený“. */
const styleSummary = (s: Session, d: ScheduleDef) =>
  scheduleBaseStyle(s.model, d).name + (d.look?.over ? ', upravený' : '');

export function ScheduleInfo({ s, d }: { s: Session; d: ScheduleDef }) {
  return (
    <>
      <InfoHead icon="table" title={d.name} sub="výkaz" />
      <Groups>
        {SCHEDULE_SOURCE_DEFS[d.source].picture && (
          <Group s={s} k="vz" icon="table" title="Vzhled" sum={lookSummary(d)}>
            <p class="ib5-cap">
              Tabulka nebo karty, obrázek prvku, jeho měřítko a kóty – nastavuje se v okně výkazu.
            </p>
          </Group>
        )}
        {flag('styly-tabulek') && (
          <Group s={s} k="st" icon="brush" title="Styl tabulky" sum={styleSummary(s, d)}>
            <p class="ib5-cap">Písmo, čáry, šířky sloupců a výšky řádků.</p>
            <Button testid="schedule-look-info" onClick={() => openTableLook(s, d.id)}>
              Upravit vzhled…
            </Button>
          </Group>
        )}
        <Group s={s} k="sl" icon="contents" title="Sloupce" sum={columnsSummary(d.fields.length)}>
          <p class="ib5-cap">
            Které údaje výkaz ukáže a v jakém pořadí – nastavuje se v okně výkazu vedle tabulky.
          </p>
        </Group>
        <Group s={s} k="fi" icon="search" title="Filtr" sum={filterSummary(s, d)}>
          <p class="ib5-cap">
            Podlaží, stav a podmínky na vlastnosti – nastavuje se v okně výkazu vedle tabulky.
          </p>
          <EditFilter s={s} d={d} />
        </Group>
      </Groups>
    </>
  );
}
