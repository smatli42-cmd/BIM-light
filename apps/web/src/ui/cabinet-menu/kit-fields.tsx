// Nastavit u lavice, recepčního pultu a kusu z volných dílců (maketa-menu-nabytku 5, etapa 4): míry a volby, jak je zná
// uživatel – výška sedu, opěrák, skříňka, zvýšená deska. Vše je příkaz cabinet.setKit.
import { kitState, type BenchState, type BenchStorage, type CounterState } from '@bim-light/core';
import { Check, Num } from '../cabinet-panel/fields.tsx';
import type { MenuCtx } from './ctx.ts';
import { Grid, Section, Tile } from './parts.tsx';

type Field = readonly [key: string, label: string, value: number];

function Fields({ x, items }: { x: MenuCtx; items: readonly Field[] }) {
  const { s, c } = x;
  return (
    <div class="cp-row3">
      {items.map(([key, label, value]) => (
        <Num
          key={key}
          label={label}
          testid={`cm-kit-${key}`}
          of={c.id}
          value={Math.round(value)}
          on={(v) => s.run('cabinet.setKit', { cabinetId: c.id, [key]: v })}
        />
      ))}
    </div>
  );
}

const STORAGE: readonly (readonly [BenchStorage, string, string])[] = [
  ['open', 'Otevřená', 'otevrena'],
  ['drawers', 'Zásuvky', 'zasuvky'],
  ['doors', 'Dvířka', 'dvPar'],
];

function Bench({ x, k }: { x: MenuCtx; k: BenchState }) {
  const { s, c } = x;
  const set = (p: Record<string, unknown>) => s.run('cabinet.setKit', { cabinetId: c.id, ...p });
  return (
    <>
      <Section title="Rozměry">
        <Fields
          x={x}
          items={[
            ['width', 'Šířka', k.width],
            ['depth', 'Hloubka', k.depth],
            ['seatHeight', 'Výška sedu', k.seatHeight],
          ]}
        />
      </Section>
      <Section title="Opěrák">
        <Check
          label="S opěrákem"
          testid="cm-kit-backrest"
          on={k.backrest}
          set={(backrest) => set({ backrest })}
        />
        {k.backHeight !== null && <Fields x={x} items={[['height', 'Výška', k.backHeight]]} />}
      </Section>
      <Section title="Skříňka pod sedákem">
        <Grid>
          {STORAGE.map(([v, name, pic]) => (
            <Tile
              key={v}
              testid={`cm-kit-storage-${v}`}
              name={name}
              pic={pic}
              on={k.storage === v}
              run={() => set({ storage: v })}
            />
          ))}
        </Grid>
      </Section>
    </>
  );
}

const Counter = ({ x, k }: { x: MenuCtx; k: CounterState }) => (
  <>
    <Section title="Rozměry">
      <Fields
        x={x}
        items={[
          ['width', 'Šířka', k.width],
          ['depth', 'Hloubka', k.depth],
          ['workHeight', 'Pracovní výška', k.workHeight],
        ]}
      />
    </Section>
    <Section title="Zvýšená deska pro návštěvy">
      <Fields
        x={x}
        items={[
          ['ledgeHeight', 'Výška', k.ledgeHeight],
          ['ledgeDepth', 'Hloubka', k.ledgeDepth],
        ]}
      />
    </Section>
  </>
);

/** Míry a volby sestaveného kusu; null = běžná skříň nebo stůl. */
export function KitFields({ x }: { x: MenuCtx }) {
  const k = kitState(x.s.model, x.c);
  if (!k) return null;
  if (k.kind === 'bench') return <Bench x={x} k={k} />;
  if (k.kind === 'counter') return <Counter x={x} k={k} />;
  return (
    <Section title="Rozměry">
      <Fields
        x={x}
        items={[
          ['width', 'Šířka', k.width],
          ['depth', 'Hloubka', k.depth],
          ['height', 'Výška', k.height],
        ]}
      />
    </Section>
  );
}
