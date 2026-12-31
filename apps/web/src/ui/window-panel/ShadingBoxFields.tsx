// Podrobné míry kastlíku stínění (docs/navrh-venkovni-zaluzie.md, tabulka nastavení): prázdné pole = spočítaná nebo
// výchozí hodnota, ta je v poli šedě.
import { type ShadingDetail, type ShadingOptions } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { mm } from '../field-picture/drawing.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Row } from '../field-picture/parts.tsx';
import type { Unit } from '../field-picture/number-step.ts';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { common } from './pieces.ts';
import type { SetShading } from './ShadingSection.tsx';
import type { Shown } from './shading-values.ts';

type SizeKey = 'boxHeight' | 'boxDepth' | 'offset' | 'frontBoard' | 'board' | 'coverDrop' | 'tilt';
interface Size {
  readonly key: SizeKey;
  readonly label: string;
  readonly k: string;
  /** Hodnota, která platí bez zadání. */
  readonly auto: (d: ShadingDetail) => number;
  readonly unit?: Unit;
}

const SIZES: readonly Size[] = [
  { key: 'boxHeight', label: 'Výška kastlíku', k: 'shheight', auto: (d) => d.box.autoHeight },
  {
    key: 'boxDepth',
    label: 'Vnitřní hloubka',
    k: 'shdepth',
    auto: (d) => d.box.depth[1] - d.box.depth[0] - d.box.front,
  },
  { key: 'offset', label: 'Odsazení od obkladu', k: 'shoffset', auto: () => 0 },
  { key: 'frontBoard', label: 'Čelní deska', k: 'shfront', auto: (d) => d.box.front },
  { key: 'board', label: 'Horní a boční deska', k: 'shboard', auto: (d) => d.box.values.board },
  { key: 'coverDrop', label: 'Obklad níž než kastlík', k: 'shdrop', auto: () => 0 },
  { key: 'tilt', label: 'Naklopení lamel', k: 'shkind', auto: (d) => d.box.values.tilt, unit: '°' },
];

export function ShadingBoxFields({ s, x, set }: { s: Session; x: Shown; set: SetShading }) {
  const put = (key: keyof ShadingOptions, v: number | string | null) => set({ [key]: v });
  const material = common(x.settings.map((w) => w?.materialId ?? ''));
  return (
    <>
      {SIZES.map(({ key, label, k, auto, unit }) => {
        const own = common(x.settings.map((w) => w?.[key] ?? -1));
        const base = common(x.details.map(auto));
        return (
          <Row key={key} label={label} k={k}>
            <NumField
              testid={`shading-${key}`}
              {...(unit ? { unit } : {})}
              value={own === -1 ? base : own}
              onSet={(v) => put(key, v)}
              {...(own === null
                ? {}
                : {
                    empty: {
                      text: base === null ? 'různé' : mm(base),
                      on: own === -1,
                      onClear: () => put(key, null),
                    },
                  })}
            />
          </Row>
        );
      })}
      <Row label="Izolace za kastlíkem" k="shmaterial" box>
        <MaterialPicker
          s={s}
          testid="shading-materialId"
          label="izolace za kastlíkem"
          value={material ?? ''}
          empty={material === null ? '— různé —' : 'jako stěna'}
          onPick={(id) => put('materialId', id || null)}
        />
      </Row>
    </>
  );
}
