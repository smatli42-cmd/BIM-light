// Tabulka pozemků v okně Situace (schválená maketa TP1): nahoře mapa, dole výkaz Pozemky, v info boxu vztah vybrané
// parcely, sloupce a vlastník. Údaje počítá jádro (plotRows), sloupce patří výkazu Pozemky.
import {
  cadastreName,
  cadastreViewUrl,
  landText,
  parcelPoint,
  plotRows,
  RELATION_NAMES,
  SCHEDULE_SOURCE_DEFS,
  siteGraphics,
  type Parcel,
  type ParcelRole,
  type PlotRow,
  type ScheduleDef,
  type View,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickedParcel, pickParcel, siteUi } from '../../session/site-ui.ts';
import { Group, Groups, InfoHead, Row } from '../infopanel/parts.tsx';
import { btnClass, Button } from '../kit/Button.tsx';
import { Check, cz } from '../terrain/parts.tsx';
import { ParcelRoleSelect } from './site-plots.tsx';

const SOURCE = SCHEDULE_SOURCE_DEFS.plots;

/** Výkaz Pozemky projektu; tabulka na výkrese je tentýž. */
const plotsSchedule = (s: Session): ScheduleDef | undefined =>
  Object.values(s.model.schedules).find((d) => d.source === 'plots');

/** Ukáže tabulku pozemků pod mapou; výkaz, který v projektu chybí, založí. */
export function openPlotTable(s: Session, v: View) {
  if (!plotsSchedule(s) && !s.run('schedule.create', { source: 'plots', name: 'Pozemky' }).ok) return;
  siteUi(s).tableOf = v.id;
  s.changed();
}

export function closePlotTable(s: Session) {
  siteUi(s).tableOf = null;
  s.changed();
}

const cellOf = (s: Session, r: PlotRow, key: string): string => {
  const p = r.parcel;
  if (key === 'relation') return RELATION_NAMES[r.relation];
  if (key === 'cadastre') return cadastreName(s.model, p.cadastre);
  if (key === 'number') return p.number;
  if (key === 'area') return p.areaM2 === null ? '' : cz(p.areaM2, 0);
  if (key === 'land') return landText(p);
  if (key === 'effect') return r.effect;
  return key === 'owner' ? (p.owner ?? '') : '';
};

const LINE = { subject: 'site.subject', affected: 'site.affected', neighbour: 'site.neighbour' } as const;

/** Tečka barvou pozemku v kresbě; okolí šedě. */
function Dot({ s, v, role }: { s: Session; v: View; role: ParcelRole | 'around' }) {
  const gx = siteGraphics(s.model, v);
  const line = role === 'around' ? null : LINE[role];
  const color = line && (gx.item(`${line}Fill`) ?? gx.item(line))?.stroke?.color;
  return <i class="sp-dot" {...(color && { style: { background: color } })} />;
}

export function PlotTable({ s, v }: { s: Session; v: View }) {
  const keys = (plotsSchedule(s)?.fields ?? SOURCE.defaultFields ?? []).filter((k) => k !== 'order');
  const rows = plotRows(s.model);
  const picked = pickedParcel(s)?.id;
  const label = (k: string) => SOURCE.fields.find((f) => f.key === k);
  if (!rows.length)
    return (
      <p class="sp-table-empty" data-testid="plot-table-empty">
        Tabulka je prázdná. Klikni v mapě na pozemek stavby a zvol Vztah: řešený.
      </p>
    );
  return (
    <div class="sp-table" data-testid="plot-table">
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k} class={k === 'area' ? 'num' : ''}>
                {label(k)?.label}
                {label(k)?.unit && ` ${label(k)?.unit}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.parcel.id}
              class={r.parcel.id === picked ? 'on' : ''}
              data-testid="plot-row"
              onClick={() => pickParcel(s, r.parcel.id)}
            >
              {keys.map((k) => (
                <td key={k} class={k === 'area' ? 'num' : ''}>
                  {k === 'relation' && <Dot s={s} v={v} role={r.relation} />}
                  {k === 'number' ? <b>{r.parcel.number}</b> : cellOf(s, r, k)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const EFFECTS = ['sjezd, přípojky', 'sjezd', 'přípojky', 'zábor při stavbě', 'požárně nebezpečný prostor'];

/** Textové pole údaje parcely; zapíše se po Enteru nebo opuštění. */
function ParcelText(p: {
  s: Session;
  parcel: Parcel;
  field: 'effect' | 'owner';
  hint: string;
  list?: readonly string[];
}) {
  const { s, parcel, field } = p;
  const value = parcel[field] ?? '';
  const id = `sp-${field}-list`;
  return (
    <>
      <input
        type="text"
        key={`${parcel.id}${value}`}
        defaultValue={value}
        placeholder={p.hint}
        maxLength={200}
        data-testid={`parcel-${field}`}
        {...(p.list && { list: id })}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const text = e.currentTarget.value.trim();
          if (text !== value) s.run('site.updateParcel', { parcelId: parcel.id, [field]: text || null });
        }}
      />
      {p.list && (
        <datalist id={id}>
          {p.list.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      )}
    </>
  );
}

function RelationGroup({ s, p, rows }: { s: Session; p: Parcel | null; rows: readonly PlotRow[] }) {
  const others = p && !rows.some((r) => r.parcel.id === p.id) ? [p] : [];
  const auto = rows.find((r) => r.parcel.id === p?.id && !p?.effect)?.effect;
  return (
    <Group s={s} k="sit-vztah" icon="map-pin" title="Vztah ke stavbě" sum="klik na parcelu, pak volba">
      <Row label="Vybraná">
        <select
          data-testid="plot-picked"
          value={p?.id ?? ''}
          onChange={(e) => pickParcel(s, e.currentTarget.value || null)}
        >
          {!p && <option value="">žádná</option>}
          {[...others, ...rows.map((r) => r.parcel)].map((x) => (
            <option key={x.id} value={x.id}>
              {x.number}
            </option>
          ))}
        </select>
      </Row>
      {p && (
        <>
          <Row label="Vztah">
            <ParcelRoleSelect s={s} p={p} />
          </Row>
          <Row label="Čím">
            <ParcelText s={s} parcel={p} field="effect" hint={auto || 'čím je dotčená'} list={EFFECTS} />
          </Row>
        </>
      )}
    </Group>
  );
}

const COLUMNS: readonly (readonly [string, string])[] = [
  ['area', 'Výměra z katastru'],
  ['land', 'Druh a způsob využití'],
  ['effect', 'Čím je dotčená'],
  ['owner', 'Vlastník (dopíšeš ručně)'],
];

function ColumnGroup({ s, def }: { s: Session; def: ScheduleDef }) {
  const order = SOURCE.fields.map((f) => f.key);
  const set = (key: string, on: boolean) => {
    const fields = on ? [...def.fields, key] : def.fields.filter((k) => k !== key);
    s.run('schedule.update', {
      scheduleId: def.id,
      fields: [...fields].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    });
  };
  return (
    <Group s={s} k="sit-sloupce" icon="grid" title="Sloupce" sum={`výkaz ${def.name}`}>
      {COLUMNS.map(([key, label]) => (
        <Check
          key={key}
          on={def.fields.includes(key)}
          testid={`plot-column-${key}`}
          set={(on) => set(key, on)}
        >
          {label}
        </Check>
      ))}
    </Group>
  );
}

function OwnerGroup({ s, p }: { s: Session; p: Parcel | null }) {
  const at = p && parcelPoint(p);
  return (
    <Group s={s} k="sit-vlastnik" icon="tpl-link" title="Vlastník" sum="program jména nestahuje">
      {p && (
        <Row label="Jméno">
          <ParcelText s={s} parcel={p} field="owner" hint="dopiš ručně" />
        </Row>
      )}
      {at ? (
        <a
          class={btnClass('normal')}
          href={cadastreViewUrl(at)}
          target="_blank"
          rel="noreferrer noopener"
          title={`Otevře stránku ČÚZK s parcelou ${p.number} v nové záložce prohlížeče`}
          data-testid="parcel-cadastre-page"
        >
          Otevřít v nahlížení do katastru
        </a>
      ) : (
        <p class="tw-hint">Klikni na parcelu, pak ji jde otevřít v nahlížení do katastru.</p>
      )}
    </Group>
  );
}

/** Info box tabulky pozemků. */
export function PlotTableInfo({ s }: { s: Session }) {
  const p = pickedParcel(s);
  const rows = plotRows(s.model);
  const code = (rows[0]?.parcel ?? s.model.site?.parcels[0])?.cadastre;
  const def = plotsSchedule(s);
  const name = code === undefined ? '' : cadastreName(s.model, code);
  const sub = name === String(code) ? `k. ú. ${code}` : `${name}, k. ú. ${code}`;
  return (
    <>
      <InfoHead icon="map-pin" title="Pozemky" sub={code === undefined ? 'bez parcel' : sub}>
        <Button testid="plot-table-close" onClick={() => closePlotTable(s)}>
          ← Situace
        </Button>
      </InfoHead>
      <Groups>
        <RelationGroup s={s} p={p} rows={rows} />
        {def && <ColumnGroup s={s} def={def} />}
        <OwnerGroup s={s} p={p} />
      </Groups>
    </>
  );
}
