// Míry ostrůvku s LED na jednom místě: řez a půdorys s kótami a pod nimi šest polí. Stejný blok má předloha nového podhledu
// i hotový ostrůvek. Klik na kótu v obrázku skočí do jejího pole.
import type { IslandSizes } from '@bim-light/core';
import { Num } from '../cabinet-panel/fields.tsx';
import { Section } from '../cabinet-menu/parts.tsx';
import { islandPlan, islandSection, type PicDim } from './island-pic.ts';

const FIELDS: readonly (readonly [keyof IslandSizes, string])[] = [
  ['width', 'Šířka'],
  ['depth', 'Hloubka'],
  ['radius', 'Poloměr rohu'],
  ['body', 'Výška tělesa'],
  ['gap', 'Mezera nad'],
  ['inset', 'Zapuštění'],
];

const focus = (key: keyof IslandSizes) => {
  const field = document.querySelector<HTMLInputElement>(`[data-testid="ceiling-island-${key}"]`);
  field?.focus();
  field?.select();
};

/** Kóta s číslem; číslo je tlačítko do svého pole. */
function Dim({ d }: { d: PicDim }) {
  const [x, y] = d.at;
  return (
    <g data-testid={`island-dim-${d.key}`} class="cl-kota" onClick={() => focus(d.key)}>
      <path class="k-c" d={d.path} />
      <text
        class="k-t"
        x={x}
        y={y}
        text-anchor={d.anchor ?? 'middle'}
        font-size="13"
        transform={d.upright ? `rotate(-90 ${x} ${y})` : undefined}
      >
        {d.text}
      </text>
    </g>
  );
}

function SectionPic({ z }: { z: IslandSizes }) {
  const p = islandSection(z);
  return (
    <svg
      class="cl-pic"
      viewBox={p.viewBox}
      role="img"
      aria-label="Řez ostrůvkem"
      data-testid="island-section"
    >
      {p.light.map((d) => (
        <path key={d} class="r-svit" d={d} />
      ))}
      <path class="r-beton" d={p.slab} />
      <path class="r-lic" d={p.soffit} />
      <path class="r-deska" d={p.boards} />
      <path class="r-led" d={p.led} />
      {p.dims.map((d) => (
        <Dim key={d.key} d={d} />
      ))}
    </svg>
  );
}

function PlanPic({ z }: { z: IslandSizes }) {
  const p = islandPlan(z);
  return (
    <svg class="cl-pic pud" viewBox={p.viewBox} role="img" aria-label="Půdorys ostrůvku">
      <rect class="r-deska" {...p.body} />
      <rect class="p-led" {...p.led} />
      <rect class="p-krcek" {...p.neck} />
      {p.dims.map((d) => (
        <Dim key={d.key} d={d} />
      ))}
    </svg>
  );
}

export const IslandForm = (p: { z: IslandSizes; of: string; on: (z: Partial<IslandSizes>) => void }) => (
  <Section title="Míry ostrůvku">
    <div class="cl-rez ostr" data-testid="ceiling-island">
      <SectionPic z={p.z} />
      <PlanPic z={p.z} />
    </div>
    <div class="cp-row3 cl-ostr">
      {FIELDS.map(([key, label]) => (
        <Num
          key={key}
          label={label}
          testid={`ceiling-island-${key}`}
          value={Math.round(p.z[key])}
          of={p.of}
          on={(v) => p.on({ [key]: v })}
        />
      ))}
    </div>
  </Section>
);
