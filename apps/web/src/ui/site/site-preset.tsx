// Info box pohledu Situace na výkrese (schválené makety C.1, C.2, C.3): Předvolba výkresu, Podklady zapnuté předvolbou,
// Legenda a Uvedení zdroje. Řádky předvolby má i info box okna Situace.
import {
  planOf,
  sheetNumber,
  siteCredit,
  siteLegend,
  SITE_PRESETS,
  siteSheetOf,
  siteSwitches,
  viewBackdrops,
  type LegendRow,
  type SiteSwitch,
  type View,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { ScaleSelect } from '../ScaleSelect.tsx';
import { Check } from '../terrain/parts.tsx';
import '../../styles/terrain.css';
import '../../styles/site.css';

export function PresetRow({ s, v }: { s: Session; v: View }) {
  const { preset } = planOf(v);
  return (
    <Row label="Předvolba">
      <select
        data-testid="site-preset"
        title="Zapne podklady, měřítko a výřez podle výkresu; nic nestahuje"
        value={preset ?? ''}
        onChange={(e) =>
          e.currentTarget.value &&
          s.run('situace.applyPreset', { viewId: v.id, preset: e.currentTarget.value })
        }
      >
        {!preset && <option value="">žádná</option>}
        {SITE_PRESETS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>
    </Row>
  );
}

export function UpRow({ s, v }: { s: Session; v: View }) {
  return (
    <Row label="Nahoře">
      <select
        data-testid="site-up"
        value={planOf(v).up ?? 'north'}
        onChange={(e) => s.run('situace.setFrame', { viewId: v.id, up: e.currentTarget.value })}
      >
        <option value="north">sever</option>
        <option value="house">podle domu</option>
      </select>
    </Row>
  );
}

export function ScaleRow({ s, v }: { s: Session; v: View }) {
  return (
    <Row label="Měřítko">
      <ScaleSelect
        value={v.scale}
        testid="site-scale"
        onPick={(scale) => s.run('view.setScale', { viewId: v.id, scale })}
      />
    </Row>
  );
}

const markOf = (v: View) => {
  const { preset } = planOf(v);
  return preset && siteSheetOf(preset).mark;
};

function PresetGroup({ s, v }: { s: Session; v: View }) {
  const mark = markOf(v);
  return (
    <Group
      s={s}
      k="sit-predvolba"
      icon="eye"
      title="Předvolba výkresu"
      sum={`${mark ? `${mark}, ` : ''}1 : ${v.scale}`}
    >
      <PresetRow s={s} v={v} />
      <ScaleRow s={s} v={v} />
      <UpRow s={s} v={v} />
    </Group>
  );
}

function toggle(s: Session, v: View, w: SiteSwitch, visible: boolean) {
  const backdrops = viewBackdrops(s.model, v).map((b) => ({
    id: b.id,
    ...(w.ids.includes(b.id) && { visible }),
  }));
  s.run('situace.setBackdrops', { viewId: v.id, backdrops });
}

function SwitchGroup({ s, v }: { s: Session; v: View }) {
  const list = siteSwitches(s.model, v);
  if (!list.length) return null;
  return (
    <Group s={s} k="sit-zapnute" icon="layers" title="Podklady" sum="zapnuté předvolbou">
      {list.map((w, i) => (
        <Check
          key={w.label}
          on={w.on}
          testid={`site-switch-${i}`}
          disabled={!w.ids.length}
          {...(!w.ids.length && {
            title: 'V projektu zatím není; stáhneš ho v okně Situace: Podklady › Přidat',
          })}
          set={(on) => toggle(s, v, w, on)}
        >
          {w.label}
        </Check>
      ))}
    </Group>
  );
}

/** Vzorek řádku legendy: plocha, nebo čára. */
function Swatch({ r }: { r: LegendRow }) {
  const [fill, line] = [r.fill, r.stroke?.color];
  return (
    <svg class="sp-swatch" viewBox="0 0 24 10" aria-hidden="true">
      {fill ? (
        <rect
          x="1"
          y="1"
          width="22"
          height="8"
          fill={fill.color}
          fill-opacity={1 - fill.transparency / 100}
          stroke={line ?? fill.color}
        />
      ) : (
        <path d="M0 5H24" stroke={line} />
      )}
    </svg>
  );
}

function LegendGroup({ s, v }: { s: Session; v: View }) {
  const rows = siteLegend(s.model, v);
  return (
    <Group s={s} k="sit-legenda" icon="contents" title="Legenda" sum="podle toho, co je vidět">
      <div class="sp-legend" data-testid="site-legend">
        {rows.map((r) => (
          <span key={r.key}>
            <Swatch r={r} />
            {r.label}
          </span>
        ))}
        {!rows.length && <p class="tw-hint">Žádný podklad ani pozemek není vidět.</p>}
      </div>
    </Group>
  );
}

function CreditGroup({ s, v }: { s: Session; v: View }) {
  return (
    <Group s={s} k="sit-zdroj" icon="info" title="Uvedení zdroje" sum="nejde skrýt">
      <p class="tw-hint" data-testid="site-credit">
        {siteCredit(s.model, v) ?? 'Žádný zapnutý podklad zdroj nevyžaduje.'}
      </p>
    </Group>
  );
}

/** Podnadpis info boxu: „pohled na výkrese C.2“. */
export function siteSheetSub(s: Session, sheetId: string): string {
  const sh = s.model.sheets[sheetId];
  return `pohled na výkrese ${sh ? sheetNumber(s.model, sh) : ''}`.trim();
}

export function SheetSiteGroups({ s, v }: { s: Session; v: View }) {
  return (
    <>
      <PresetGroup s={s} v={v} />
      <SwitchGroup s={s} v={v} />
      <LegendGroup s={s} v={v} />
      <CreditGroup s={s} v={v} />
    </>
  );
}
