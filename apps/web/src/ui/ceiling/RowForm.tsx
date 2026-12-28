// Míry řady v podhledu na jednom místě (podhledy P7): obrázek s kótami a pod ním jeho čísla. Změna jednoho čísla dopočítá
// ostatní, kraje zůstanou stejné. Klik na kótu skočí do jejího pole.
import type { ReadRow, RowSpec } from '@bim-light/core';
import { setRow } from '../../session/ceiling-fixture.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../cabinet-menu/parts.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { rowPic, type RowDim } from './row-pic.ts';

const focus = (key: string) => {
  const field = document.querySelector<HTMLInputElement>(`[data-testid="ceiling-row-${key}"]`);
  field?.focus();
  field?.select();
};

const Dim = ({ d }: { d: RowDim }) => (
  <g data-testid={`row-dim-${d.key}`} class="cl-kota" onClick={() => focus(d.key)}>
    <path class="k-c" d={d.path} />
    <text
      class="k-t"
      x={d.at[0]}
      y={d.at[1]}
      text-anchor="middle"
      font-size="13"
      transform={d.upright ? `rotate(-90 ${d.at.join(' ')})` : undefined}
    >
      {d.text}
    </text>
  </g>
);

const Pic = ({ row }: { row: ReadRow }) => {
  const p = rowPic(row);
  return (
    <div class="cl-rez cl-rada">
      <svg class="cl-pic" viewBox={p.viewBox} role="img" aria-label="Rozmístění v podhledu">
        <rect class={row.frame.walls ? 'zed' : 'kraj'} {...p.room} />
        <path class="osa" d={p.axes} />
        {p.points.map(([x, y]) => (
          <circle key={`${x},${y}`} class="kus" cx={x} cy={y} r="5" />
        ))}
        {p.dims.map((d) => (
          <Dim key={d.key} d={d} />
        ))}
      </svg>
    </div>
  );
};

export function RowForm({ s, row }: { s: Session; row: ReadRow }) {
  const { spec, frame } = row;
  const from = frame.walls ? 'Od stěny' : 'Od kraje';
  const field = (key: keyof RowSpec, label: string, unit = 'mm') => (
    <Num
      key={key}
      label={label}
      testid={`ceiling-row-${key}`}
      value={Math.round(spec[key])}
      unit={unit}
      of={row.ids.join()}
      on={(v) => setRow(s, row, { [key]: v })}
    />
  );
  return (
    <>
      <Section title="Rozmístění">
        <Pic row={row} />
      </Section>
      <Section title="V řadě">
        <div class="cp-row3">
          {field('count', 'Kusů', 'ks')}
          {field('edge', from)}
          {spec.count > 1 && field('spacing', 'Rozteč')}
        </div>
      </Section>
      <Section title="Řady">
        <div class="cp-row3">
          {field('rows', 'Počet', '')}
          {field('side', from)}
          {spec.rows > 1 && field('rowSpacing', 'Mezi řadami')}
        </div>
      </Section>
    </>
  );
}
